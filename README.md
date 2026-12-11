# Cosmo Bazaar

Ғарыштық артефактілер нарығы. №7, №8 және №9 зертханалық жұмыстар бір жобаға біріктірілген.

**Технологиялар:** Node.js, Express, MongoDB, Mongoose, MySQL, Sequelize, mysql2, bcrypt, JWT, Docker.

## №7. Дерекқормен байланыстыру
- MongoDB: пайдаланушылар және әрекеттер журналы
- MySQL: тауарлар, әмиян, тапсырыстар
- Байланыстар: 1:1, 1:N, N:M
- Сатып алу транзакция арқылы орындалады

## №8. Валидация және қателерді өңдеу
- Модельдер деңгейінде валидация
- Қателерді бір орталық middleware өңдейді
- Кодтар: 400, 401, 403, 404, 409, 422, 429, 500, 503

## №9. Аутентификация және авторизация
- Парольдер bcrypt арқылы хэштеледі
- Кіру кезінде JWT токені беріледі (1 сағат)
- Рөлдер: customer (әдепкі) және admin

## API
| Әдіс | Маршрут | Қолжетімділік |
|---|---|---|
| POST | /api/register, /api/login | Барлығы |
| GET | /api/artifacts | Барлығы |
| GET | /api/profile | Авторизацияланған |
| POST | /api/artifacts/:id/buy | Авторизацияланған |
| POST | /api/artifacts | Admin |
| PUT, DELETE | /api/artifacts/:id | Admin |
| GET | /api/stats | Admin |
| POST | /api/container | Авторизацияланған |

## Іске қосу
Node.js 20+ және Docker Desktop қажет.

    cp .env.example .env
    docker compose up -d --wait
    npm install
    npm run dev

Мекенжай: http://localhost:3000

Тест (екінші терминалда): `npm test`

Admin тағайындау: `npm run admin -- email@example.com`
