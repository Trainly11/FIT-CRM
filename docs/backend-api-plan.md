# План будущего backend API для FIT-CRM

Документ описывает целевую backend-архитектуру FIT-CRM и текущее направление миграции с `localStorage` на API. Начальный Express/Prisma backend уже создан; frontend постепенно переводится на `crmApi.js`.

## 1. Общая архитектура

### Frontend

- Текущий Vanilla JS frontend.
- HTML/CSS/ES Modules.
- Hash routing остаётся на стороне клиента.
- `crmApi.js` становится единой точкой доступа к данным.
- На текущем этапе `crmApi.js` гибридный: backend используется для auth, clients, scheduledWorkouts, training programs, workoutLogs и progressMeasurements.
- Остальные локальные MVP-данные можно переводить на backend по одной сущности без переписывания UI.

### Backend

- Node.js + Express или аналогичный REST API.
- REST endpoints с JSON request/response.
- JWT-based auth.
- Все защищённые endpoints требуют `Authorization: Bearer <token>`.
- Backend отвечает за проверку прав доступа, валидацию данных и атомарные бизнес-операции.

### Database

- PostgreSQL.
- Основные таблицы разделены по сущностям.
- Все пользовательские данные связаны с `userId`.
- Для дат тренировок и замеров использовать `date`.
- Для `createdAt` / `updatedAt` использовать `timestamp with time zone`.

### Auth

- Регистрация и вход возвращают JWT.
- JWT содержит `userId` и минимальные claims.
- Refresh-token можно добавить позже, для MVP достаточно access-token с разумным TTL.
- Пароли хранятся только в виде bcrypt/argon2 hash.

## 2. Основные сущности

### User

```ts
{
  id: number;
  email: string;
  passwordHash: string;
  name: string | null;
  createdAt: string;
  updatedAt: string;
}
```

### Client

```ts
{
  id: number;
  userId: number;
  name: string;
  phone: string | null;
  goal: "weight loss" | "muscle gain" | "general health" | string | null;
  notes: string | null;
  trainingsTotal: number;
  trainingsLeft: number;
  subscriptionEnd: string | null; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}
```

### Subscription

На старте subscription-данные можно хранить в `clients`, как сейчас. Для SaaS-версии лучше выделить отдельную таблицу:

```ts
{
  id: number;
  userId: number;
  clientId: number;
  title: string | null;
  trainingsTotal: number;
  trainingsLeft: number;
  endDate: string | null; // YYYY-MM-DD
  status: "active" | "ending" | "expired" | "none";
  createdAt: string;
  updatedAt: string;
}
```

Статус можно вычислять по `trainingsLeft` и `endDate`, но хранение snapshot-статуса допустимо для отчетов.

### TrainingProgram

```ts
{
  id: number;
  userId: number;
  clientId: number;
  createdAt: string;
  updatedAt: string;
}
```

### TrainingDay

```ts
{
  id: number;
  userId: number;
  clientId: number;
  programId: number;
  name: string; // День A, День B, Ноги и т.д.
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}
```

### ProgramExercise

```ts
{
  id: number;
  userId: number;
  clientId: number;
  trainingDayId: number;
  name: string;
  sets: number | null;
  notes: string | null;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}
```

### WorkoutLog

```ts
{
  id: number;
  userId: number;
  clientId: number;
  scheduledWorkoutId: number | null;
  date: string; // YYYY-MM-DD
  trainingDayId: number | null;
  trainingDayName: string | null;
  comment: string | null;
  exercises: WorkoutLogExercise[];
  createdAt: string;
  updatedAt: string;
}
```

```ts
{
  id: number;
  workoutLogId: number;
  programExerciseId: number | null;
  name: string;
  actualSets: string | null;
  actualReps: string | null; // например "12, 12, 10, 8"
  actualWeight: string | null;
  createdAt: string;
  updatedAt: string;
}
```

### ScheduledWorkout

```ts
{
  id: number;
  userId: number;
  clientId: number;
  clientName: string;
  trainingDayId: number | null;
  trainingDayName: string | null;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  status: "scheduled" | "completed" | "cancelled" | "missed";
  notes: string | null;
  completedAt: string | null;
  chargedSubscription: boolean;
  createdAt: string;
  updatedAt: string;
}
```

### ProgressMeasurement

```ts
{
  id: number;
  userId: number;
  clientId: number;
  date: string; // YYYY-MM-DD
  weight: number | null;
  chest: number | null;
  waist: number | null;
  hips: number | null;
  arm: number | null;
  thigh: number | null;
  bodyFat: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}
```

### ReadReminder

Уведомления генерируются динамически, постоянную сущность notification создавать не нужно.

```ts
{
  id: number;
  userId: number;
  reminderId: string;
  readAt: string;
}
```

### Settings

```ts
{
  userId: number;
  theme: "dark" | "light";
  language: "ru";
  createdAt: string;
  updatedAt: string;
}
```

## 3. REST endpoints

Все endpoints, кроме `POST /auth/register` и `POST /auth/login`, требуют JWT.

### Auth

#### POST `/auth/register`

Создаёт пользователя.

Request:

```json
{
  "email": "trainer@example.com",
  "password": "password",
  "name": "Иван"
}
```

Response:

```json
{
  "user": { "id": 1, "email": "trainer@example.com", "name": "Иван" },
  "token": "jwt-token"
}
```

#### POST `/auth/login`

Response аналогичен регистрации.

#### GET `/auth/me`

Возвращает текущего пользователя.

#### POST `/auth/logout`

Для JWT MVP может быть no-op. Позже можно добавить blacklist/refresh token invalidation.

### Clients

- `GET /clients` — список клиентов текущего тренера.
- `GET /clients/:id` — один клиент.
- `POST /clients` — создать клиента.
- `PATCH /clients/:id` — обновить данные клиента и subscription-поля.
- `DELETE /clients/:id` — удалить клиента.

Рекомендуемые query params для `GET /clients`:

- `search`
- `status=active|ending|expired|none`
- `limit`
- `offset`

### ScheduledWorkouts

- `GET /scheduled-workouts` — список тренировок расписания.
- `GET /scheduled-workouts/:id` — одна тренировка.
- `POST /scheduled-workouts` — создать тренировку.
- `PATCH /scheduled-workouts/:id` — изменить дату, время, статус, заметку.
- `DELETE /scheduled-workouts/:id` — удалить тренировку.

Рекомендуемые query params:

- `date`
- `dateFrom`
- `dateTo`
- `status`
- `clientId`

Для завершения тренировки можно использовать `PATCH /scheduled-workouts/:id` со `status: "completed"`, но бизнес-операция списания абонемента должна быть атомарной.

### Progress

- `GET /clients/:clientId/progress` — замеры клиента.
- `POST /clients/:clientId/progress` — добавить замер.
- `PATCH /progress/:id` — обновить замер.
- `DELETE /progress/:id` — удалить замер.

### Workout Logs

- `GET /clients/:clientId/workout-logs` — журнал клиента.
- `POST /clients/:clientId/workout-logs` — создать запись журнала.
- `GET /workout-logs/:id` — получить запись журнала.
- `PATCH /workout-logs/:id` — обновить запись журнала.
- `DELETE /workout-logs/:id` — удалить запись.

При создании записи из scheduled workout:

```json
{
  "scheduledWorkoutId": 501,
  "date": "2026-05-16",
  "trainingDayId": 101,
  "trainingDayName": "День A",
  "comment": "Хорошая тренировка",
  "exercises": [
    {
      "programExerciseId": 1001,
      "name": "Жим ногами",
      "actualSets": "4",
      "actualReps": "12, 12, 10, 8",
      "actualWeight": "80"
    }
  ]
}
```

Backend должен уметь после успешного создания журнала:

- отметить scheduled workout как `completed`;
- списать 1 тренировку с абонемента, если она ещё не была списана.

### Training Programs

- `GET /clients/:clientId/program` — программа клиента.
- `PATCH /clients/:clientId/program` — обновить программу целиком, если нужен bulk-save.
- `POST /clients/:clientId/program/days` — добавить тренировочный день.
- `PATCH /program-days/:id` — переименовать/переупорядочить день.
- `DELETE /program-days/:id` — удалить день.
- `POST /program-days/:dayId/exercises` — добавить упражнение.
- `PATCH /program-exercises/:id` — обновить упражнение.
- `DELETE /program-exercises/:id` — удалить упражнение.

### Settings

- `GET /settings` — настройки текущего пользователя.
- `PATCH /settings` — обновить настройки.

### Backup

- `GET /backup/export` — скачать JSON backup данных текущего пользователя.
- `POST /backup/import` — импортировать backup текущему пользователю.

Импорт должен валидировать формат, принадлежность данных и не позволять записывать данные в чужой `userId`.

## 4. Ownership и multi-user logic

- Каждая основная сущность принадлежит `userId`.
- Тренер видит только свои данные.
- Backend должен фильтровать все запросы по `req.user.id`.
- `clientId`, `scheduledWorkoutId`, `progressMeasurementId`, `workoutLogId` нельзя доверять напрямую.
- Перед любым чтением/изменением backend проверяет, что сущность принадлежит текущему `userId`.
- Нельзя получить чужого клиента через `/clients/:id`.
- Нельзя создать scheduled workout для чужого `clientId`.
- Нельзя создать progress measurement, workout log или program exercise для чужого клиента.
- Все endpoints, кроме register/login, требуют авторизацию.

## 5. Миграция с localStorage

План миграции без переписывания UI:

1. Реализовать backend REST API по этой спецификации.
2. Добавить серверную валидацию и ownership-проверки.
3. Сохранить текущий frontend без изменений интерфейса.
4. Заменить внутренности `js/api/crmApi.js`: вместо storage-модулей использовать `fetch`.
5. Оставить страницы и компоненты работающими через `crmApi`.
6. Добавить login/register UI отдельным этапом.
7. Сделать импорт текущего backup JSON в backend через `POST /backup/import`.
8. После успешной миграции localStorage оставить только для временного UI state/token/cache, если нужно.

Текущий backup уже полезен как промежуточный формат переноса данных.

## 6. Важные бизнес-правила

- Фильтры клиентов и абонементов считаются по `trainingsLeft`, а не по тексту статуса.
- `trainingsLeft > 3` — активный абонемент.
- `trainingsLeft` от 1 до 3 — скоро заканчивается.
- `trainingsLeft <= 0` — закончился.
- `trainingsLeft` не должен уходить ниже 0.
- Завершение scheduled workout ставит `status = "completed"`.
- Списание абонемента происходит только один раз для одной scheduled workout.
- Для защиты от повторного списания нужна отметка вроде `chargedSubscription: true`.
- `missed`, `cancelled`, `completed`, `scheduled` должны сохраняться в scheduled workouts.
- Удаление completed scheduled workout должно явно решать, возвращать ли занятие в абонемент.
- Создание workout log из scheduled workout должно быть атомарным с обновлением статуса и списанием.
- Read reminders можно хранить отдельно по `userId`, потому что сами уведомления генерируются динамически.
- Date-only поля хранятся как `YYYY-MM-DD` в локальном смысле пользователя.
- `createdAt` и `updatedAt` хранятся как ISO timestamp.

## 7. Рекомендуемые ответы и ошибки

Успешный response:

```json
{
  "data": {},
  "meta": {}
}
```

Ошибка:

```json
{
  "error": {
    "code": "CLIENT_NOT_FOUND",
    "message": "Клиент не найден"
  }
}
```

Рекомендуемые HTTP статусы:

- `200` — успешное чтение/обновление.
- `201` — создано.
- `204` — удалено.
- `400` — ошибка валидации.
- `401` — нет авторизации.
- `403` — нет доступа к сущности.
- `404` — сущность не найдена.
- `409` — конфликт бизнес-правила.
- `500` — ошибка сервера.

## 8. Что не входит в этот этап

- Реализация сервера.
- Подключение PostgreSQL.
- Auth UI.
- Замена `localStorage`.
- Переписывание страниц.
- Изменение текущей бизнес-логики frontend.
