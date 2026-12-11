import { execFileSync } from 'node:child_process';
const base = `http://localhost:${process.env.PORT}/api`;
const call = async (method, path, body, token) => {
  const r = await fetch(base + path, { method, body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) } });
  return { status: r.status, data: await r.json().catch(() => null) };
};
let n = 0;
const check = (name, r, ...ok) => {
  const pass = ok.includes(r.status);
  if (!pass) process.exitCode = 1;
  console.log(`${pass ? '✅' : '❌'} ${++n}. ${name}: ${r.status}`);
};
const password = 'password123', mail = p => `${p}${Date.now()}@test.kz`;
const c = { name: 'Customer', email: mail('c'), password };
const a = { name: 'Admin', email: mail('a'), password };
const item = { name: 'Лунный компас', price: 300, stock: 2, rarity: 'rare', category: 'Навигация', tags: ['луна'] };

check('Регистрация', await call('POST', '/register', c), 201);
check('Неверный email', await call('POST', '/register', { ...c, email: 'abc' }), 400);
const login = await call('POST', '/login', c);
check('Логин + JWT', login, 200);
check('Неверный пароль', await call('POST', '/login', { ...c, password: 'wrongpass' }), 401);
check('Профиль без токена', await call('GET', '/profile'), 401);
const ct = login.data.token;
check('Профиль customer', await call('GET', '/profile', null, ct), 200);
check('Customer добавляет товар', await call('POST', '/artifacts', item, ct), 403);
await call('POST', '/register', a);
execFileSync('node', ['--env-file=.env', 'src/make-admin.js', a.email]);
const at = (await call('POST', '/login', a)).data.token;
const made = await call('POST', '/artifacts', item, at);
check('Admin добавляет', made, 201);
const buy = await call('POST', '/artifacts', { ...item, name: 'Звёздная карта' }, at);
await call('POST', `/artifacts/${buy.data.id}/buy`, null, ct);
check('Admin удаляет', await call('DELETE', `/artifacts/${made.data.id}`, null, at), 200, 204);
check('Битый JWT', await call('GET', '/profile', null, 'abc.def.ghi'), 401);
