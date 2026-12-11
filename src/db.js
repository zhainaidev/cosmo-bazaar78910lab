import mongoose from 'mongoose';
import mysql from 'mysql2/promise';
import { Sequelize, DataTypes as T } from 'sequelize';

// MongoDB (Mongoose): пользователи
export const User = mongoose.model('User', new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
  email: { type: String, required: true, unique: true, lowercase: true,
           match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Некорректный email'] },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' }
}, { timestamps: true }));

// Нативный драйвер MongoDB: журнал действий
export const log = (action, userId) =>
  mongoose.connection.collection('logs').insertOne({ action, userId, at: new Date() });

// MySQL через Sequelize: товары и связи
export const sql = new Sequelize(process.env.MYSQL_URL, { logging: false });

export const Category = sql.define('category', {
  name: { type: T.STRING, allowNull: false, unique: true } });
export const Artifact = sql.define('artifact', {
  name: { type: T.STRING, allowNull: false, validate: { len: [3, 60] } },
  price: { type: T.INTEGER, allowNull: false, validate: { isInt: true, min: 1 } },
  stock: { type: T.INTEGER, allowNull: false, validate: { isInt: true, min: 0 } },
  rarity: { type: T.ENUM('common', 'rare', 'legendary'), defaultValue: 'common',
            validate: { isIn: [['common', 'rare', 'legendary']] } } });
export const Passport = sql.define('passport', { serial: { type: T.UUID, defaultValue: T.UUIDV4 } });
export const Tag = sql.define('tag', { name: { type: T.STRING, unique: true } });
export const Wallet = sql.define('wallet', {
  userId: { type: T.STRING, primaryKey: true },
  credits: { type: T.INTEGER, defaultValue: 1000, validate: { min: 0 } } });
export const Order = sql.define('order', {
  userId: { type: T.STRING, allowNull: false }, total: T.INTEGER });

Category.hasMany(Artifact); Artifact.belongsTo(Category);                          // 1:N
Artifact.hasOne(Passport, { onDelete: 'CASCADE' }); Passport.belongsTo(Artifact);  // 1:1
Artifact.belongsToMany(Tag, { through: 'artifact_tags' });                         // N:M
Tag.belongsToMany(Artifact, { through: 'artifact_tags' });
Artifact.hasMany(Order); Order.belongsTo(Artifact);

// mysql2: пул подключений и сырой SQL
export let pool;
export async function connect() {
  await mongoose.connect(process.env.MONGO_URL);
  await User.init();
  await sql.sync();
  pool = mysql.createPool(process.env.MYSQL_URL);
}
