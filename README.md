# Cosmo Bazaar (лабы №7, 8, 9)
## Запуск
1. Установи Node.js 20+ и Docker Desktop
2. `docker compose up -d --wait`
3. `npm install`
4. `npm run dev`, открой http://localhost:3000
5. Во втором терминале: `npm test`
Админ: зарегистрируйся, затем `npm run admin -- твой@email`, войди заново.

## Postman (Authorization → Bearer Token)
POST /api/register {"name","email","password"}
POST /api/login {"email","password"}
GET /api/profile, GET /api/artifacts, GET /api/stats (admin)
POST /api/artifacts (admin) {"name","price","stock","rarity","category","tags":[]}
PUT, DELETE /api/artifacts/:id (admin)
POST /api/artifacts/:id/buy

## Где что
Лаба 7: src/db.js (MongoDB, Mongoose, mysql2, Sequelize, связи 1:1, 1:N, N:M)
Лаба 8: валидация в src/db.js, ошибки в src/errors.js
Лаба 9: src/auth.js, src/server.js, test.js

Перед запуском: cp .env.example .env
