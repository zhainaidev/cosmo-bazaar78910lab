import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { User, log, sql, Category, Artifact, Passport, Tag, Wallet, Order, pool, connect } from './db.js';
import { AppError, errorHandler } from './errors.js';
import { authenticate, authorize } from './auth.js';

const app = express();
app.use(express.json({ limit: '10kb' }), express.static('public'));
app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState !== 1) throw new AppError(503, 'База данных недоступна');
  next();
});
const limiter = rateLimit({ windowMs: 60_000, limit: 10,
  handler: (req, res, next) => next(new AppError(429, 'Слишком много попыток, подожди минуту')) });
const admin = [authenticate, authorize('admin')];
const withAll = [Category, Passport, Tag];

app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body ?? {};   // role от клиента игнорируем!
  if (![name, email, password].every(v => typeof v === 'string' && v))
    throw new AppError(400, 'Нужны name, email, password');
  if (password.length < 8) throw new AppError(400, 'Пароль минимум 8 символов');
  if (await User.exists({ email: email.toLowerCase() })) throw new AppError(409, 'Email уже занят');
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
  await log('register', user.id);
  res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

app.post('/api/login', limiter, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string')
    throw new AppError(400, 'Нужны email и password');
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password)))
    throw new AppError(401, 'Неверный email или пароль');
  await log('login', user.id);
  res.json({ token: jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' }) });
});

app.get('/api/profile', authenticate, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new AppError(404, 'Пользователь не найден');
  const [wallet] = await Wallet.findOrCreate({ where: { userId: user.id } });
  const orders = await Order.findAll({ where: { userId: user.id }, include: Artifact });
  res.json({ name: user.name, email: user.email, role: user.role, credits: wallet.credits, orders });
});

app.get('/api/artifacts', async (req, res) => res.json(await Artifact.findAll({ include: withAll })));

async function find(id) {
  const item = await Artifact.findByPk(id, { include: withAll });
  if (!item) throw new AppError(404, 'Артефакт не найден');
  return item;
}
async function relations(item, { category, tags }) {
  if (typeof category === 'string' && category) {
    const [c] = await Category.findOrCreate({ where: { name: category } });
    await item.setCategory(c);
  }
  if (Array.isArray(tags))
    await item.setTags(await Promise.all(tags.map(async name =>
      (await Tag.findOrCreate({ where: { name: String(name) } }))[0])));
}
const fields = ['name', 'price', 'stock', 'rarity'];

app.post('/api/artifacts', admin, async (req, res) => {
  const item = await Artifact.create(req.body ?? {}, { fields });
  await item.createPassport();
  await relations(item, req.body);
  await log('create', req.user.id);
  res.status(201).json(await find(item.id));
});
app.put('/api/artifacts/:id', admin, async (req, res) => {
  const item = await find(req.params.id);
  await item.update(req.body ?? {}, { fields });
  await relations(item, req.body ?? {});
  res.json(await find(item.id));
});
app.delete('/api/artifacts/:id', admin, async (req, res) => {
  const item = await find(req.params.id);
  await item.destroy();
  await log('delete', req.user.id);
  res.status(204).end();
});

// Покупка: транзакция + блокировка строк
app.post('/api/artifacts/:id/buy', authenticate, async (req, res) => {
  await Wallet.findOrCreate({ where: { userId: req.user.id } });
  const result = await sql.transaction(async transaction => {
    const opts = { transaction, lock: transaction.LOCK.UPDATE };
    const item = await Artifact.findByPk(req.params.id, opts);
    if (!item) throw new AppError(404, 'Артефакт не найден');
    if (item.stock < 1) throw new AppError(409, 'Товар закончился');
    const wallet = await Wallet.findByPk(req.user.id, opts);
    if (wallet.credits < item.price) throw new AppError(422, 'Недостаточно кредитов');
    await item.decrement('stock', { transaction });
    await wallet.decrement('credits', { by: item.price, transaction });
    await Order.create({ userId: req.user.id, artifactId: item.id, total: item.price }, { transaction });
    return { bought: item.name, creditsLeft: wallet.credits - item.price };
  });
  await log('buy', req.user.id);
  res.status(201).json(result);
});

// Контейнер-сюрприз: случайный артефакт за 150 кредитов
app.post('/api/container', authenticate, async (req, res) => {
  await Wallet.findOrCreate({ where: { userId: req.user.id } });
  const result = await sql.transaction(async transaction => {
    const opts = { transaction, lock: transaction.LOCK.UPDATE };
    const wallet = await Wallet.findByPk(req.user.id, opts);
    if (wallet.credits < 150) throw new AppError(422, 'Недостаточно кредитов');
    const items = (await Artifact.findAll(opts)).filter(a => a.stock > 0);
    if (!items.length) throw new AppError(409, 'Склад пуст');
    const weight = { common: 70, rare: 25, legendary: 5 };
    let roll = Math.random() * items.reduce((sum, a) => sum + weight[a.rarity], 0);
    const item = items.find(a => (roll -= weight[a.rarity]) < 0) ?? items[0];
    await item.decrement('stock', { transaction });
    await wallet.decrement('credits', { by: 150, transaction });
    await Order.create({ userId: req.user.id, artifactId: item.id, total: 150 }, { transaction });
    return { bought: item.name, rarity: item.rarity };
  });
  await log('container', req.user.id);
  res.status(201).json(result);
});

// Аналитика на чистом SQL (mysql2)
app.get('/api/stats', admin, async (req, res) => {
  const [rows] = await pool.query(`
    SELECT a.name, COUNT(o.id) AS sold, COALESCE(SUM(o.total), 0) AS revenue
    FROM artifacts a LEFT JOIN orders o ON o.artifactId = a.id
    GROUP BY a.id, a.name ORDER BY revenue DESC LIMIT ?`, [5]);
  res.json(rows);
});

app.use((req, res, next) => next(new AppError(404, 'Маршрут не найден')));
app.use(errorHandler);

await connect();

// Стартовая витрина: создаётся один раз
const [shop, fresh] = await Category.findOrCreate({ where: { name: 'Витрина' } });
if (fresh) for (const [name, price, rarity] of [
  ['Пыль кометы', 80, 'common'], ['Марсианский камень', 120, 'common'], ['Обломок спутника', 160, 'common'],
  ['Лунный фонарь', 300, 'rare'], ['Компас Сатурна', 420, 'rare'], ['Осколок сверхновой', 900, 'legendary']]) {
  const item = await Artifact.create({ name, price, rarity, stock: 50, categoryId: shop.id });
  await item.createPassport();
}
app.listen(process.env.PORT, () => console.log(`http://localhost:${process.env.PORT}`));
