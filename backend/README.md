# FIT-CRM Backend

Начальная серверная основа для будущей SaaS-версии FIT-CRM.

Backend подключён к frontend для авторизации, клиентов, расписания тренировок, программ тренировок, шаблонов программ, журнала тренировок, замеров прогресса, справочника упражнений, read-state уведомлений, пользовательских настроек и резервных копий.

## Стек

- Node.js
- Express
- Prisma
- PostgreSQL для backend database
- JWT
- bcrypt

## Быстрый локальный запуск

Prisma schema сейчас настроена на PostgreSQL, чтобы production deploy на Render/Railway работал без переключения provider. Для локальной разработки также рекомендуется использовать локальный PostgreSQL или облачный test database.

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

После запуска сервер доступен на `http://localhost:4000`.

## Настройка окружения

Создайте `.env` на основе `.env.example`:

```bash
copy .env.example .env
```

Минимальные переменные для локальной разработки:

```env
NODE_ENV=development
PORT=4000
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
JWT_SECRET="dev-secret-change-later"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="*"
```

## Production / Deploy preparation

Backend теперь использует Prisma provider `postgresql`. Render production должен получать PostgreSQL `DATABASE_URL`; SQLite URL вида `file:./dev.db` с текущей schema не подойдёт.

Если для локальной разработки всё же нужен SQLite, потребуется отдельная локальная Prisma schema/ветка конфигурации. Основной deploy-путь проекта — PostgreSQL.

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

## Maintenance scripts

### Удаление тестовых пользователей

Одноразовый скрипт `npm run users:delete-test` удаляет всех пользователей, кроме администратора.

Администратор берётся из env `ADMIN_EMAIL`; если переменная не задана, используется fallback:

```env
ADMIN_EMAIL="mtnvch@mail.ru"
```

Операция необратима: вместе с пользователями удаляются их клиенты, расписание, программы, шаблоны программ, журнал тренировок, замеры, read-state уведомлений, настройки, feedback, custom упражнения и email verification tokens. Сам пользователь-админ и его данные не удаляются.

Скрипт защищён от случайного запуска. Без `CONFIRM_DELETE_TEST_USERS=true` он ничего не удаляет и только выводит инструкцию.

Пример запуска в Render Shell из директории `backend`:

```bash
CONFIRM_DELETE_TEST_USERS=true ADMIN_EMAIL="mtnvch@mail.ru" npm run users:delete-test
```

Перед удалением скрипт выводит email пользователей, которые будут удалены, и количество связанных записей. Если пользователь с `ADMIN_EMAIL` не найден в базе, удаление прерывается.

## Prisma

Сгенерировать Prisma Client:

```bash
npx prisma generate
```

Применить миграцию к локальной PostgreSQL-базе:

```bash
npx prisma migrate dev --name init
```

Для production используйте:

```bash
npx prisma migrate deploy
```

Миграции в `backend/prisma/migrations` подготовлены под PostgreSQL.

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

`packageType` может быть:
- `sessions` — пакет по количеству тренировок, срок необязателен;
- `period` — период сопровождения, `packageEndDate` обязателен, занятия не списываются;
- `sessions_period` — пакет тренировок со сроком действия.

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

## Exercise directory endpoints

Все endpoints требуют JWT.

### GET `/api/exercises`

Возвращает системные упражнения (`isSystem=true`, `userId=null`) и custom упражнения текущего пользователя (`isSystem=false`, `userId=<currentUser.id>`). Custom упражнения других тренеров не попадают в выборку.

Query params:

- `search` — поиск по названию;
- `muscleGroup` — фильтр по мышечной группе;
- `category` — фильтр по типу.

### POST `/api/exercises`

Создаёт custom упражнение текущего пользователя.

Request:

```json
{
  "name": "Тяга резинки к поясу",
  "muscleGroup": "Спина",
  "category": "Силовое",
  "equipment": "Резинка",
  "difficulty": "Новичок"
}
```

Системные упражнения сидируются автоматически при первом запросе `GET /api/exercises`. Повторные запросы не создают дубли по названию. На этом этапе `ProgramExercise` и `WorkoutLog` продолжают хранить названия упражнений как строки, без обязательной связи с `Exercise`.

```http
GET /clients
GET /clients?status=active|archived|all
GET /clients/:id
POST /clients
PATCH /clients/:id
PATCH /clients/:id/archive
PATCH /clients/:id/unarchive
DELETE /clients/:id
```

`GET /clients` по умолчанию возвращает только активных клиентов (`archivedAt = null`). Архивные клиенты доступны через `status=archived`, полный список — через `status=all`. Архивация ставит `archivedAt = now`, восстановление очищает `archivedAt`; связанные программы, журнал, замеры, расписание и заметки не удаляются.

Пример создания клиента:

```json
{
  "name": "Анна Смирнова",
  "phone": "+7 900 111-22-33",
  "goal": "weight loss",
  "notes": "Короткие интенсивные тренировки",
  "packageType": "sessions_period",
  "packageTitle": "Персональный",
  "totalSessions": 12,
  "remainingSessions": 8,
  "packageStartDate": "2026-05-15",
  "packageEndDate": "2026-06-15",
  "packagePrice": 12000,
  "packageNotes": "Пакет + срок"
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

## Program template endpoints

Все endpoints требуют JWT. Шаблоны принадлежат текущему `userId`; получить, изменить, удалить или применить чужой шаблон нельзя.

```http
GET /api/program-templates
GET /api/program-templates/:id
POST /api/program-templates
PATCH /api/program-templates/:id
DELETE /api/program-templates/:id
POST /api/clients/:clientId/programs/from-template
```

`POST /api/clients/:clientId/programs/from-template` принимает:

```json
{
  "templateId": 1
}
```

Backend проверяет ownership клиента и шаблона, затем копирует дни и упражнения шаблона в программу клиента. Существующие дни клиента не удаляются, а связь с шаблоном не сохраняется.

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

## Reminder read-state endpoints

Уведомления генерируются динамически на frontend из клиентов и расписания. Backend хранит только список прочитанных `reminderId` текущего пользователя.

```http
GET /reminders/read
POST /reminders/read
POST /reminders/read-all
DELETE /reminders/read
```

Пример `POST /reminders/read`:

```json
{
  "reminderId": "membership-ending-1"
}
```

Пример `POST /reminders/read-all`:

```json
{
  "reminderIds": ["membership-ending-1", "today-workout-10"]
}
```

## Settings endpoints

Пользовательские настройки хранятся в backend и принадлежат текущему пользователю. Если запись ещё не создана, `GET /settings` возвращает дефолтные настройки и создаёт запись.

```http
GET /settings
PATCH /settings
```

Дефолтные настройки:

```json
{
  "theme": "dark",
  "language": "ru",
  "onboardingCompleted": false
}
```

Пример `PATCH /settings`:

```json
{
  "data": {
    "theme": "dark",
    "language": "ru",
    "onboardingCompleted": true
  }
}
```

## Backup endpoints

Резервные копии работают с backend-данными текущего пользователя. Backup не содержит пароль, email и другие auth credentials.

```http
GET /backup/export
POST /backup/import
```

`GET /backup/export` возвращает JSON:

```json
{
  "metadata": {
    "appName": "FIT-CRM",
    "version": "1.0",
    "exportedAt": "2026-05-18T10:00:00.000Z",
    "source": "backend"
  },
  "data": {
    "clients": [],
    "scheduledWorkouts": [],
      "trainingDays": [],
      "programExercises": [],
      "programTemplates": [],
      "programTemplateDays": [],
      "programTemplateExercises": [],
      "workoutLogs": [],
    "progressMeasurements": [],
    "readReminders": [],
    "settings": {}
  }
}
```

`POST /backup/import` принимает такой JSON, проверяет `metadata.appName === "FIT-CRM"` и в транзакции заменяет данные только текущего `userId`. Данные других пользователей, сам `User`, email и password hash не изменяются.

## Ownership

Scheduled workouts также связаны с `userId`; backend проверяет, что `clientId` принадлежит текущему пользователю.
Progress measurements также связаны с `userId`; backend проверяет, что `clientId` принадлежит текущему пользователю.
Workout logs также связаны с `userId`; backend проверяет, что `clientId` и запись журнала принадлежат текущему пользователю.
Training programs также связаны с `userId`; backend проверяет, что клиент, день и упражнение принадлежат текущему пользователю.
Read reminders также связаны с `userId`; пользователь видит и меняет только свой read-state.
Settings связаны с `userId`; у пользователя может быть только одна запись настроек.
Backup export/import всегда работает в рамках текущего `userId`; импорт не может записать данные в чужой аккаунт.

- Каждый клиент связан с `userId`.
- `GET /clients` возвращает только активных клиентов текущего пользователя; `status=archived` возвращает архив текущего пользователя.
- `GET /clients/:id`, `PATCH /clients/:id`, `PATCH /clients/:id/archive`, `PATCH /clients/:id/unarchive`, `DELETE /clients/:id` ищут клиента по `id` и `userId`.
- Получить или изменить чужого клиента нельзя.

## Реализовано на первом этапе

- Express app.
- `GET /health`.
- Prisma schema для `User`, `Client`, `ScheduledWorkout`, `ProgressMeasurement`, `WorkoutLog`, `TrainingDay`, `ProgramExercise`, `ProgramTemplate`, `ProgramTemplateDay`, `ProgramTemplateExercise`, `ReadReminder`, `UserSettings`.
- JWT auth middleware.
- `POST /auth/register`.
- `POST /auth/login`.
- `GET /auth/me`.
- CRUD clients с ownership через `userId`.
- CRUD scheduled workouts с ownership через `userId`.
- CRUD progress measurements с ownership через `userId`.
- CRUD workout logs с ownership через `userId`.
- CRUD training programs с ownership через `userId`.
- CRUD program templates и копирование шаблона клиенту с ownership через `userId`.
- Read-state уведомлений с ownership через `userId`.
- User settings с ownership через `userId`.

## Что пока не подключено

- Полная frontend-интеграция данных.
- Backup API.

## Feedback endpoint

Обратная связь тренеров сохраняется в backend-сущности `Feedback` и привязана к текущему `userId`.

```http
POST /api/feedback
```

Пример запроса:

```json
{
  "type": "bug",
  "message": "Неудобно редактировать тренировку с телефона",
  "page": "#settings"
}
```

Допустимые `type`: `bug`, `idea`, `inconvenience`, `other`. Поле `message` обязательно, пустое сообщение не сохраняется. Новая запись получает `status: "new"`.

### Feedback admin view

Для минимального просмотра обратной связи владельцем продукта backend использует env:

```env
ADMIN_EMAIL="mtnvch@mail.ru"
```

Если переменная не задана, используется fallback `mtnvch@mail.ru`, но в production/Render её лучше указать явно.

Admin endpoints:

```http
GET /api/feedback
PATCH /api/feedback/:id/status
```

Доступ есть только у авторизованного пользователя, чей `email` совпадает с `ADMIN_EMAIL`. `GET /api/feedback` возвращает обращения с данными пользователя (`email`, `name`) и сортирует их по `createdAt desc`. `PATCH /api/feedback/:id/status` принимает только статусы `new`, `reviewed`, `resolved`.

## Email verification

Email verification работает через Resend без дополнительной npm-зависимости: backend отправляет письмо через Resend REST API.

Prisma:

- `User.emailVerified Boolean @default(false)`
- `EmailVerificationToken` с уникальным `token`, `expiresAt` и связью с `User`

Migration помечает существующих пользователей как `emailVerified=true`, чтобы текущие аккаунты не были заблокированы после deploy.

Endpoints:

```http
POST /auth/register
POST /auth/login
POST /api/auth/verify-email
POST /api/auth/resend-verification
```

`POST /auth/register` создаёт пользователя с `emailVerified=false`, создаёт token на 24 часа и отправляет письмо. JWT не возвращается до подтверждения email.

`POST /auth/login` при неподтверждённом email возвращает `emailVerificationRequired: true` без JWT.

Render env:

```env
RESEND_API_KEY=
EMAIL_FROM="Trainly <noreply@send.mitunevich.ru>"
FRONTEND_URL="https://mitunevich.ru"
```
