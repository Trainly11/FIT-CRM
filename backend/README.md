# FIT-CRM Backend

Начальная серверная основа для будущей SaaS-версии FIT-CRM.

Backend подключён к frontend для авторизации, клиентов, расписания тренировок и замеров прогресса. Остальные MVP-данные пока продолжают работать через `localStorage`.

## Стек

- Node.js
- Express
- Prisma
- SQLite для локальной разработки
- PostgreSQL для будущего production
- JWT
- bcrypt

## Быстрый локальный запуск

Для локальной разработки отдельная установка PostgreSQL не требуется. Prisma использует SQLite-файл `backend/prisma/dev.db`.

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

После запуска сервер доступен на `http://localhost:4000`.

`npm install` запускает небольшой `postinstall`-скрипт, который создаёт пустой `prisma/dev.db`, если файла ещё нет. Это нужно для стабильной локальной работы Prisma/SQLite на Windows. Сам файл базы игнорируется Git.

## Настройка окружения

Создайте `.env` на основе `.env.example`:

```bash
copy .env.example .env
```

Минимальные переменные для локальной разработки:

```env
NODE_ENV=development
PORT=4000
DATABASE_URL="file:./dev.db"
JWT_SECRET="dev-secret-change-later"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="*"
```

## Prisma

Сгенерировать Prisma Client:

```bash
npx prisma generate
```

Создать локальную SQLite-базу и применить миграцию:

```bash
npx prisma migrate dev --name init
```

Локальная база создаётся в `backend/prisma/dev.db` и не должна попадать в Git.

## Production database

В production планируется PostgreSQL. Для перехода нужно будет:

1. поменять `datasource provider` в `prisma/schema.prisma` на `postgresql`;
2. заменить `DATABASE_URL` на PostgreSQL connection string;
3. создать production-миграции;
4. проверить date-only поля и индексы под PostgreSQL.

API и структура сервисов при этом должны остаться прежними.

## Health check

```http
GET /health
```

Ответ:

```json
{
  "status": "ok",
  "service": "fit-crm-backend"
}
```

## Auth endpoints

### POST `/auth/register`

Request:

```json
{
  "email": "trainer@example.com",
  "password": "password123",
  "name": "Иван"
}
```

### POST `/auth/login`

Request:

```json
{
  "email": "trainer@example.com",
  "password": "password123"
}
```

### GET `/auth/me`

Требует заголовок:

```http
Authorization: Bearer <token>
```

## Clients endpoints

Все endpoints требуют JWT.

```http
GET /clients
GET /clients/:id
POST /clients
PATCH /clients/:id
DELETE /clients/:id
```

Пример создания клиента:

```json
{
  "name": "Анна Смирнова",
  "phone": "+7 900 111-22-33",
  "goal": "weight loss",
  "notes": "Короткие интенсивные тренировки",
  "subscriptionTitle": "Персональный",
  "trainingsTotal": 12,
  "trainingsLeft": 8,
  "subscriptionEnd": "2026-06-15"
}
```

## Scheduled workouts endpoints

Все endpoints требуют JWT и работают только с записями текущего пользователя.

```http
GET /scheduled-workouts
GET /scheduled-workouts/:id
POST /scheduled-workouts
PATCH /scheduled-workouts/:id
DELETE /scheduled-workouts/:id
```

Пример создания тренировки в расписании:

```json
{
  "clientId": 1,
  "clientName": "Анна Смирнова",
  "trainingDayId": 101,
  "trainingDayName": "День A",
  "date": "2026-06-15",
  "time": "18:30",
  "notes": "Силовая тренировка"
}
```

## Progress endpoints

Все endpoints требуют JWT и работают только с замерами текущего пользователя.

```http
GET /clients/:clientId/progress
POST /clients/:clientId/progress
PATCH /progress/:id
DELETE /progress/:id
```

Пример создания замера:

```json
{
  "date": "2026-06-15",
  "weight": 72.5,
  "chest": 96,
  "waist": 74,
  "hips": 98,
  "arm": 31,
  "thigh": 55,
  "bodyFat": 18.5,
  "notes": "Контрольный замер"
}
```

## Ownership

Scheduled workouts также связаны с `userId`; backend проверяет, что `clientId` принадлежит текущему пользователю.
Progress measurements также связаны с `userId`; backend проверяет, что `clientId` принадлежит текущему пользователю.

- Каждый клиент связан с `userId`.
- `GET /clients` возвращает только клиентов текущего пользователя.
- `GET /clients/:id`, `PATCH /clients/:id`, `DELETE /clients/:id` ищут клиента по `id` и `userId`.
- Получить или изменить чужого клиента нельзя.

## Реализовано на первом этапе

- Express app.
- `GET /health`.
- Prisma schema для `User`, `Client`, `ScheduledWorkout`, `ProgressMeasurement`.
- JWT auth middleware.
- `POST /auth/register`.
- `POST /auth/login`.
- `GET /auth/me`.
- CRUD clients с ownership через `userId`.
- CRUD scheduled workouts с ownership через `userId`.
- CRUD progress measurements с ownership через `userId`.

## Что пока не подключено

- Полная frontend-интеграция данных.
- Workout logs API.
- Training program API.
- Backup API.
