# FIT-CRM Backend

Начальная серверная основа для будущей SaaS-версии FIT-CRM.

Backend подключён к frontend для авторизации, клиентов, расписания тренировок, программ тренировок, журнала тренировок и замеров прогресса. Уведомления, настройки и backup пока продолжают работать через `localStorage`.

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

## Production / Deploy preparation

Для локальной разработки backend можно запускать на SQLite: `DATABASE_URL="file:./dev.db"`. Отдельная установка PostgreSQL для локального старта не нужна.

Для production рекомендуется PostgreSQL. В этом случае `DATABASE_URL` должен быть production connection string, а `datasource provider` в Prisma при переходе на production-схему можно заменить на `postgresql`.

Обязательные production-переменные:

```env
NODE_ENV=production
PORT=4000
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
JWT_SECRET="long-random-production-secret"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="https://dianastudiofit.online,https://www.dianastudiofit.online"
```

`JWT_SECRET` в production должен быть длинным и секретным. Значение `dev-secret-change-later` разрешено только для локальной разработки.

`CORS_ORIGIN` в production должен указывать домен frontend, а не `*`. Можно указать несколько доменов через запятую. Запросы без `Origin`, например health check хостинга, разрешаются.

Локальный запуск:

```bash
npm run dev
```

Production-запуск:

```bash
npm run prisma:generate
npm run prisma:deploy
npm start
```

`npm run prisma:migrate` использует `prisma migrate dev` и нужен для локальной разработки. `npm run prisma:deploy` применяет уже созданные миграции в production.

`npm start` запускает сервер через `node src/server.js` без `nodemon`. Endpoint `GET /health` подходит для health check на хостинге.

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

## Workout logs endpoints

Все endpoints требуют JWT и работают только с записями журнала текущего пользователя.

```http
GET /clients/:clientId/workout-logs
POST /clients/:clientId/workout-logs
GET /workout-logs/:id
PATCH /workout-logs/:id
DELETE /workout-logs/:id
```

Пример создания записи журнала:

```json
{
  "date": "2026-06-15",
  "dayId": 101,
  "dayName": "День A",
  "comment": "Хорошая тренировка",
  "exercises": [
    {
      "programExerciseId": 1001,
      "name": "Жим ногами",
      "actualSets": "4",
      "actualReps": "12, 12, 10, 8",
      "actualWeight": "80",
      "comment": ""
    }
  ]
}
```

## Training program endpoints

Все endpoints требуют JWT и работают только с программами текущего пользователя.

```http
GET /clients/:clientId/program
POST /clients/:clientId/program/days
PATCH /program-days/:id
DELETE /program-days/:id
POST /program-days/:dayId/exercises
PATCH /program-exercises/:id
DELETE /program-exercises/:id
```

Пример создания тренировочного дня:

```json
{
  "name": "День A",
  "legacyId": 1779004676067
}
```

Пример создания упражнения:

```json
{
  "name": "Присед",
  "sets": 4,
  "notes": "Контроль техники",
  "legacyId": 1779004676001
}
```

## Ownership

Scheduled workouts также связаны с `userId`; backend проверяет, что `clientId` принадлежит текущему пользователю.
Progress measurements также связаны с `userId`; backend проверяет, что `clientId` принадлежит текущему пользователю.
Workout logs также связаны с `userId`; backend проверяет, что `clientId` и запись журнала принадлежат текущему пользователю.
Training programs также связаны с `userId`; backend проверяет, что клиент, день и упражнение принадлежат текущему пользователю.

- Каждый клиент связан с `userId`.
- `GET /clients` возвращает только клиентов текущего пользователя.
- `GET /clients/:id`, `PATCH /clients/:id`, `DELETE /clients/:id` ищут клиента по `id` и `userId`.
- Получить или изменить чужого клиента нельзя.

## Реализовано на первом этапе

- Express app.
- `GET /health`.
- Prisma schema для `User`, `Client`, `ScheduledWorkout`, `ProgressMeasurement`, `WorkoutLog`, `TrainingDay`, `ProgramExercise`.
- JWT auth middleware.
- `POST /auth/register`.
- `POST /auth/login`.
- `GET /auth/me`.
- CRUD clients с ownership через `userId`.
- CRUD scheduled workouts с ownership через `userId`.
- CRUD progress measurements с ownership через `userId`.
- CRUD workout logs с ownership через `userId`.
- CRUD training programs с ownership через `userId`.

## Что пока не подключено

- Полная frontend-интеграция данных.
- Backup API.
