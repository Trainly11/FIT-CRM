# FIT-CRM

FIT-CRM — CRM для русскоязычного фитнес-тренера. Приложение работает в браузере на HTML/CSS/Vanilla JS. Авторизация, клиенты, расписание тренировок, программы тренировок, шаблоны программ, замеры прогресса, журнал тренировок, read-state уведомлений, пользовательские настройки и резервные копии уже подключены к backend API, остальные MVP-данные пока остаются в `localStorage`.

## Возможности

- Управление клиентами: добавление, редактирование, удаление.
- Отдельная карточка клиента по hash-ссылке `#client-<id>`.
- Рабочая программа тренировок внутри карточки клиента: дни и упражнения.
- Журнал тренировок внутри карточки клиента: фактические веса, повторы и общий комментарий.
- Поиск клиентов по имени.
- Фильтры клиентов по остатку тренировок:
  - активные — больше 3 тренировок;
  - скоро заканчиваются — от 1 до 3 тренировок;
  - закончился — 0 тренировок.
- Учет гибких пакетов клиента: пакет тренировок, период или пакет + срок.
- Раздел «Пакеты» как компактный реестр условий, сроков и остатков занятий.
- Раздел «Шаблоны программ» для быстрого копирования готовых тренировочных дней клиентам.
- Фильтры пакетов: все, скоро заканчиваются, закончились, активные.
- Сортировка пакетов по приоритету: закончились, скоро заканчиваются, активные.
- Акцент в пакетах на клиентах с 0 занятиями, с 1–3 занятиями и с близкой датой окончания.
- Тренировки на сегодня.
- Добавление тренировки для клиента.
- Завершение тренировки со списанием 1 занятия из пакета, если пакет учитывает количество занятий.
- Возврат тренировки в незавершенное состояние с возвратом занятия.
- Dashboard с краткой статистикой.
- Раздел «Уведомления»: динамические уведомления по пакетам, тренировкам на сегодня, пропускам и отменам.
- Сохранение активного раздела через URL hash.
- Адаптивный sidebar и мобильное бургер-меню.

Пакеты поддерживают три типа: `sessions` (только количество тренировок), `period` (только срок действия) и `sessions_period` (количество тренировок + срок). Старые поля абонемента сохранены как compatibility-слой, чтобы существующие данные и списание тренировок не потерялись.

## Стек

- HTML5
- CSS3
- Vanilla JavaScript, ES modules
- `localStorage`
- Node.js / Express / Prisma / PostgreSQL для backend

React, Firebase и Supabase не используются.

## Запуск

Откройте `index.html` в браузере или используйте файл:

```bat
open-crm.cmd
```

Если браузер блокирует ES modules при открытии через `file://`, запустите проект через любой простой статический сервер.

## Навигация

Активный раздел хранится в URL hash:

- `#dashboard`
- `#clients`
- `#client-<id>`
- `#trainings`
- `#payments`
- `#subscriptions`
- `#statistics`
- `#reminders`
- `#settings`

Основной маршрут статистики — `#statistics`. Маршрут `#stats` сохраняется в коде как legacy alias.

После обновления страницы приложение открывает тот же раздел.

## Хранение данных

Backend является основным источником данных CRM:

- клиенты загружаются и сохраняются через backend endpoints `/clients`;
- расписание тренировок загружается и сохраняется через backend endpoints `/scheduled-workouts`;
- программы тренировок загружаются и сохраняются через backend endpoints `/clients/:clientId/program`, `/program-days/:id` и `/program-exercises/:id`;
- замеры прогресса загружаются и сохраняются через backend endpoints `/clients/:clientId/progress` и `/progress/:id`;
- журнал тренировок загружается и сохраняется через backend endpoints `/clients/:clientId/workout-logs` и `/workout-logs/:id`;
- резервные копии экспортируются и импортируются через backend endpoints `/backup/export` и `/backup/import`;

В `localStorage` остаются только:

- `crm_auth_token` — JWT текущей сессии;
- `crm_current_user` — данные текущего пользователя для UI;
- `crm_api_base_url` — optional override backend URL для разработки.

Legacy compatibility-cache больше не является источником истины. В старых браузерах могут оставаться scoped-ключи вида `crm_clients_<userId>`, `crm_scheduled_workouts_<userId>`, `crm_progress_measurements_<userId>`, `crm_read_reminders_<userId>` и `crm_settings_<userId>`, но приложение должно корректно работать после их очистки.

Настройки по умолчанию на backend: `{ theme: 'dark', language: 'ru', onboardingCompleted: false }`.

При очистке данных браузера удаляются только JWT, текущий пользователь, API override и compatibility-cache. Backend-данные аккаунта остаются на сервере.

Для dev/debug можно очистить только устаревший localStorage-cache, не удаляя авторизацию и API override:

```js
import('./js/storage/localStorage.js').then(storage => storage.clearLegacyLocalData())
```

## Уведомления

Раздел `#reminders` не хранит отдельные notification-объекты. Уведомления генерируются динамически из клиентов и `scheduledWorkouts`:

- пакет скоро заканчивается;
- пакет закончился, просрочен или в нем нет занятий;
- у клиента нет активного пакета;
- сегодня есть запланированные тренировки;
- есть пропущенные тренировки;
- есть отменённые тренировки за последние 14 дней.

Прочитанное состояние уведомлений хранится на backend в сущности `ReadReminder` и синхронизируется между устройствами. Сами уведомления по-прежнему не являются постоянной сущностью: они генерируются динамически из клиентов и расписания. Ключ `crm_read_reminders` может оставаться локальным compatibility-cache, но больше не является основным источником истины.

## Прогресс клиента

Вкладка `#client-<id>?tab=progress` хранит замеры клиента в backend-сущности `progressMeasurements`.

Структура записи:

```js
{
  id: 3001,
  clientId: 1001,
  date: "2026-05-13",
  weight: 78.5,
  chest: 102,
  waist: 84,
  hips: 98,
  arm: 36,
  thigh: 58,
  bodyFat: 18.5,
  notes: "Замер после первой недели",
  createdAt: "2026-05-13T12:00:00Z"
}
```

Пустые числовые поля сохраняются как `null`, а не как `0`. Замеры сортируются от новых к старым.

## Резервные копии

В разделе `#settings` есть блок «Резервная копия».

Экспорт:

- собирает backend-данные текущего аккаунта через `GET /backup/export`;
- включает клиентов, расписание, программы тренировок, шаблоны программ, журнал, прогресс, read-state уведомлений и настройки;
- добавляет metadata: `appName`, `version`, `exportedAt`, `source: "backend"`;
- скачивает JSON-файл вида `fit-crm-backup-YYYY-MM-DD.json`.

Импорт:

- принимает только JSON-файл резервной копии FIT-CRM;
- проверяет `metadata.appName === "FIT-CRM"`;
- отправляет backup на backend через `POST /backup/import`;
- перед восстановлением просит подтверждение;
- заменяет серверные данные только текущего аккаунта и перезагружает страницу.

Auth-данные, email и пароль пользователя не импортируются и не перезаписываются. Старый localStorage backup остаётся только legacy fallback для dev-режима без авторизации.

## Программа тренировок

Программа хранится внутри клиента в поле `trainingProgram`:

```js
[
  {
    id: 1001,
    name: "День A",
    exercises: [
      {
        id: 10001,
        name: "Жим ногами",
        sets: 4,
        notes: "Контролировать колени"
      }
    ]
  }
]
```

## Шаблоны программ

Раздел `#program-templates` хранит готовые программы на backend. Шаблон принадлежит текущему пользователю и содержит дни и упражнения. При вставке во вкладке клиента “Программа” шаблон копируется в программу клиента: старые дни клиента не удаляются, а последующие изменения шаблона не меняют уже скопированную программу.

## Журнал тренировок

Журнал хранится в backend-сущности `workoutLogs`; frontend держит локальный compatibility-cache в поле клиента `workoutLog`, чтобы старые helper-функции карточки продолжали работать без изменения UI:

```js
[
  {
    id: 2001,
    date: "2026-05-11",
    dayId: 1001,
    dayName: "День A",
    exercises: [
      {
        programExerciseId: 10001,
        name: "Жим ногами",
        actualSets: "4",
        actualWeight: "80",
        actualReps: "12, 12, 10, 8",
        comment: "Последний подход тяжело"
      }
    ],
    comment: "Хорошая тренировка",
    createdAt: "2026-05-11T12:00:00Z"
  }
]
```

## Текущие ограничения

- Backend подключён для авторизации, клиентов, расписания тренировок, программ тренировок, замеров прогресса и журнала тренировок.
- Нет полноценной синхронизации всех данных между устройствами.
- Разделы «Оплаты», «Статистика», «Настройки» пока частично являются заглушками.
- В разделе «Пакеты» пока нет отдельной оплаты, истории платежей и сложной финансовой логики.
- Часть данных всё ещё предназначена для локального MVP и тестирования в одном браузере.

## Структура

```text
index.html
styles/
js/
  storage/
  pages/
  components/
  utils/
data/
```

## Модель данных

Основные сущности разделены на backend-модели и связаны через стабильные `id`.

- `clients` — клиенты CRM хранятся в backend. У клиента есть `id`, данные пакета (`packageType`, занятия, сроки, цена/заметки) и `archivedAt`: `null` для активного клиента, дата для клиента в архиве.
- `trainingPrograms` — тренировочные дни и упражнения хранятся в backend. Для совместимости со старыми `Date.now()` id используется `legacyId`, чтобы связи `trainingDayId` и `programExerciseId` в расписании и журнале не ломались.
- `programTemplates` — шаблоны программ текущего пользователя. Шаблон копируется клиенту как независимые `trainingDays` и `programExercises`.
- `scheduledWorkouts` — расписание тренировок хранится в backend. Каждая запись имеет `id`, `clientId`, дату `YYYY-MM-DD`, время, статус, тренировочный день и `createdAt`.
- `progressMeasurements` — замеры прогресса клиента хранятся в backend. Каждая запись имеет `id`, `clientId`, дату `YYYY-MM-DD`, числовые показатели или `null`, заметки и `createdAt`.
- `workoutLogs` — журнал тренировок хранится в backend. Каждая запись имеет `id`, `clientId`, дату `YYYY-MM-DD`, тренировочный день, общий комментарий и список фактических результатов по упражнениям.
- `readReminders` — backend-сущность для прочитанных `reminderId` текущего пользователя. Уведомления генерируются динамически, поэтому постоянные notification-объекты не создаются.
- `settings` — пользовательские настройки хранятся на backend в `UserSettings`. Сейчас используются `theme`, `language` и подготовленный флаг `onboardingCompleted`, значения по умолчанию: `{ theme: 'dark', language: 'ru', onboardingCompleted: false }`.

Даты обычных событий хранятся в формате `YYYY-MM-DD`. Поля `createdAt` хранятся как ISO string.

## Подготовка к backend

На старте приложения запускается лёгкая миграция данных (`js/utils/dataMigrations.js`). Она безопасно добавляет отсутствующие `id`, `clientId`, `createdAt`, приводит отсутствующие массивы к `[]` и не удаляет существующие данные.

Миграции можно запускать повторно: корректные данные не перезаписываются без необходимости. Сейчас `localStorage` используется только для auth/session, API override и legacy compatibility-cache; основные CRM-сущности уже переведены на backend через `crmApi`.

## API-слой

В проект добавлен подготовительный API-адаптер `js/api/crmApi.js`.

Сейчас `crmApi` работает гибридно:

- клиенты — через backend `/clients`;
- расписание тренировок — через backend `/scheduled-workouts`;
- программы тренировок — через backend `/clients/:clientId/program`, `/program-days/:id` и `/program-exercises/:id`;
- шаблоны программ — через backend `/api/program-templates` и `/api/clients/:clientId/programs/from-template`;
- замеры прогресса — через backend `/clients/:clientId/progress` и `/progress/:id`;
- журнал тренировок — через backend `/clients/:clientId/workout-logs` и `/workout-logs/:id`;
- read-state уведомлений — через backend `/reminders/read`, `/reminders/read-all`; сами уведомления генерируются динамически;
- пользовательские настройки — через backend `/settings`;
- резервные копии — через backend `/backup/export` и `/backup/import`.

Методы `crmApi` сделаны асинхронными, чтобы постепенно заменять внутреннюю реализацию на `fetch`/backend API без резкого переписывания интерфейса. Следующие сущности можно переводить по одной.

## План backend API

Будущая backend-архитектура описана в [docs/backend-api-plan.md](docs/backend-api-plan.md).

Документ фиксирует целевую схему REST API, основные сущности, ownership-логику, JWT-авторизацию, PostgreSQL-модель и план миграции с `localStorage` через `crmApi.js`. Начальная backend-основа находится в `backend/`; к frontend уже подключены авторизация, клиенты, расписание, программы, прогресс и журнал тренировок.

## Запуск frontend + backend

Текущий frontend уже умеет обращаться к backend endpoints:

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `GET /clients`
- `GET /clients?status=active|archived|all`
- `GET /clients/:id`
- `POST /clients`
- `PATCH /clients/:id`
- `PATCH /clients/:id/archive`
- `PATCH /clients/:id/unarchive`
- `DELETE /clients/:id`
- `GET /scheduled-workouts`
- `GET /scheduled-workouts/:id`
- `POST /scheduled-workouts`
- `PATCH /scheduled-workouts/:id`
- `DELETE /scheduled-workouts/:id`
- `GET /clients/:clientId/program`
- `POST /clients/:clientId/program/days`
- `PATCH /program-days/:id`
- `DELETE /program-days/:id`
- `POST /program-days/:dayId/exercises`
- `PATCH /program-exercises/:id`
- `DELETE /program-exercises/:id`
- `GET /clients/:clientId/progress`
- `POST /clients/:clientId/progress`
- `PATCH /progress/:id`
- `DELETE /progress/:id`
- `GET /clients/:clientId/workout-logs`
- `POST /clients/:clientId/workout-logs`
- `GET /workout-logs/:id`
- `PATCH /workout-logs/:id`
- `DELETE /workout-logs/:id`
- `GET /reminders/read`
- `POST /reminders/read`
- `POST /reminders/read-all`
- `DELETE /reminders/read`
- `GET /settings`
- `PATCH /settings`
- `GET /api/exercises`
- `POST /api/exercises`
- `GET /backup/export`
- `POST /backup/import`

JWT сохраняется в `localStorage` под ключом `crm_auth_token`, текущий пользователь — в `crm_current_user`.

Архив клиентов: `GET /clients` по умолчанию возвращает активных клиентов (`archivedAt = null`). Для архива используется `GET /clients?status=archived`, для полного списка — `GET /clients?status=all`. Архивация через `PATCH /clients/:id/archive` не удаляет программы, журнал, замеры, расписание и заметки; восстановление через `PATCH /clients/:id/unarchive` очищает `archivedAt`.

Запуск backend:

```bash
cd backend
npm install
copy .env.example .env
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

По умолчанию frontend отправляет API-запросы на Render backend:

```text
https://fit-crm.onrender.com
```

Для локальной разработки можно временно переключить frontend на локальный backend:

```js
localStorage.setItem('crm_api_base_url', 'http://localhost:4000')
```

Чтобы снова вернуться к Render backend:

```js
localStorage.removeItem('crm_api_base_url')
```

После запуска backend откройте frontend через `open-crm.cmd` или статический сервер. Клиенты, расписание, программы тренировок, прогресс, журнал тренировок, справочник упражнений, read-state уведомлений, пользовательские настройки и резервные копии хранятся/обрабатываются через backend PostgreSQL.

## Справочник упражнений

В разделе `#trainings` есть MVP-справочник упражнений: поиск, фильтры по мышечной группе и типу, список базовых и пользовательских упражнений, форма добавления своего упражнения.

Backend хранит упражнения в модели `Exercise`:

- `isSystem=true`, `userId=null` — базовые системные упражнения;
- `isSystem=false`, `userId=<currentUser.id>` — упражнения конкретного тренера.

Frontend получает системные упражнения и custom упражнения текущего пользователя через `GET /api/exercises`. Создание своего упражнения идёт через `POST /api/exercises`. Custom упражнения других пользователей не возвращаются.

Автоподсказки подключены к полю названия упражнения в программе тренировок клиента. Ручной ввод остаётся рабочим: если тренер не выбрал подсказку, форма сохраняет введённую строку как раньше.

## Production / Deploy preparation

Подробная пошаговая инструкция тестового деплоя находится в [docs/deploy-plan.md](docs/deploy-plan.md).

Frontend остаётся статическим HTML/CSS/Vanilla JS приложением. Его можно разместить на обычном статическом хостинге, например REG.RU, если хостинг отдаёт файлы проекта как статический сайт.

## PWA / закреплённое приложение

Frontend подготовлен для установки на экран телефона:

- `manifest.webmanifest` описывает FIT-CRM как standalone-приложение;
- `sw.js` не кеширует API-запросы к `https://fit-crm.onrender.com` и не закрепляет старые JS-файлы;
- backend остаётся источником данных для auth, clients, scheduledWorkouts, programs, workoutLogs, progress, exercise directory, read-state уведомлений и пользовательских настроек;
- `localStorage` используется для JWT, текущего пользователя, UI-настроек и compatibility-cache, но не должен быть основным источником read-state уведомлений.

По умолчанию frontend использует production backend:

```text
https://fit-crm.onrender.com
```

Если был задан локальный override, его можно очистить:

```js
localStorage.removeItem('crm_api_base_url')
```

Для локальной разработки:

```js
localStorage.setItem('crm_api_base_url', 'http://localhost:4000')
```

После обновления frontend на REG.RU загрузите свежие файлы `index.html`, `manifest.webmanifest`, `sw.js`, папки `js/`, `styles/`, `icons/`. В закреплённом приложении на телефоне после возврата в приложение read-state уведомлений обновляется через backend; если устройство долго держало старую версию, закройте PWA из списка приложений и откройте снова.

Backend должен запускаться на Node.js-хостинге: VPS, Render, Railway или другом сервисе с поддержкой Node.js. Frontend и backend могут находиться на разных доменах.

Backend локально:

```bash
cd backend
npm install
copy .env.example .env
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

Backend в production:

```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:deploy
npm start
```

Для локальной разработки `npm run prisma:migrate` запускает `prisma migrate dev`. Для production используется `npm run prisma:deploy`, который применяет готовые миграции без dev-режима.

Production env:

- `DATABASE_URL` — PostgreSQL connection string. Render/Railway production должен использовать PostgreSQL URL.
- `JWT_SECRET` — длинный секретный ключ, не `dev-secret-change-later`.
- `PORT` — порт backend.
- `CORS_ORIGIN` — домен frontend, например `https://dianastudiofit.online`; несколько доменов можно указать через запятую.

По умолчанию frontend обращается к Render backend:

```text
https://fit-crm.onrender.com
```

Если нужен другой backend URL, его можно задать в браузере:

```js
localStorage.setItem('crm_api_base_url', 'https://api.dianastudiofit.online')
```

Для локальной разработки:

```js
localStorage.setItem('crm_api_base_url', 'http://localhost:4000')
```

Если удалить override, frontend снова вернётся к `https://fit-crm.onrender.com`:

```js
localStorage.removeItem('crm_api_base_url')
```

Файлы `.env`, `backend/.env`, `backend/prisma/dev.db`, `backend/prisma/dev.db-journal`, `node_modules/` и `backend/node_modules/` не должны попадать в Git.
## Обратная связь

На странице `#settings` есть MVP-форма обратной связи для тренеров-пользователей. Пользователь выбирает тип обращения (`bug`, `inconvenience`, `idea`, `other`) и отправляет сообщение владельцу продукта.

Обращения сохраняются на backend через endpoint:

```http
POST /api/feedback
```

Backend хранит feedback в сущности `Feedback`, привязывает запись к текущему `userId` из JWT и сохраняет текущий hash-route в поле `page`, если frontend его передал.

### Просмотр обратной связи владельцем

Минимальный просмотр обратной связи доступен в `#settings` только владельцу продукта. Админ определяется по email:

```text
ADMIN_EMAIL=mtnvch@mail.ru
```

Если `ADMIN_EMAIL` не задан на backend, используется fallback `mtnvch@mail.ru`. На Render переменную лучше задать явно.

Backend endpoints:

```http
POST /api/feedback
GET /api/feedback
PATCH /api/feedback/:id/status
```

`GET /api/feedback` и `PATCH /api/feedback/:id/status` доступны только администратору. Обычные пользователи могут только отправлять обратную связь через `POST /api/feedback` и не видят чужие обращения.

## Onboarding

Для новых пользователей после входа показывается короткий onboarding из пяти шагов: знакомство с CRM, первый клиент, календарь, журнал тренировок и прогресс. Состояние хранится на backend в `UserSettings.data.onboardingCompleted`.

Если пользователь нажал `Пропустить` или `Начать работу`, frontend отправляет:

```http
PATCH /settings
```

с `onboardingCompleted: true`, поэтому onboarding не появляется повторно после обновления страницы или нового входа. В `#settings` есть кнопка `Показать onboarding снова` для ручного повторного открытия.

## Email verification

Регистрация требует подтверждения email через Resend. Новый пользователь создаётся с `emailVerified: false`, получает письмо со ссылкой:

```text
https://mitunevich.ru/#verify-email?token=...
```

Пока email не подтверждён, backend не выдаёт JWT для полноценного входа в CRM. Существующие пользователи при migration помечаются как `emailVerified: true`, чтобы не заблокировать текущие аккаунты.

Auth endpoints:

```http
POST /auth/register
POST /auth/login
POST /api/auth/verify-email
POST /api/auth/resend-verification
```

Для Render нужны env:

```env
RESEND_API_KEY=
EMAIL_FROM="Trainly <noreply@send.mitunevich.ru>"
FRONTEND_URL="https://mitunevich.ru"
```
