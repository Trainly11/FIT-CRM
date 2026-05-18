# FIT-CRM: план тестового деплоя

Этот документ описывает понятный тестовый деплой FIT-CRM в интернет. Он не требует менять бизнес-логику приложения.

Текущая архитектура:

- frontend: Vanilla JS, HTML, CSS;
- backend: Node.js, Express, Prisma;
- backend database: PostgreSQL;
- через backend уже работают auth, clients, scheduledWorkouts, training programs, workoutLogs и progressMeasurements.

## 1. Рекомендуемая схема деплоя

Для тестового использования лучше разделить frontend, backend и базу данных:

- Frontend: REG.RU обычный хостинг, GitHub Pages или Netlify.
- Backend: Render или Railway.
- Database: PostgreSQL на том же сервисе, где развёрнут backend, либо управляемая PostgreSQL база.
- Основной домен frontend: `https://dianastudiofit.online`.
- Backend API: `https://api.dianastudiofit.online`, если будет настроен поддомен.

Минимальная тестовая схема:

```text
Пользователь
  -> https://dianastudiofit.online
  -> frontend делает запросы к https://api.dianastudiofit.online
  -> backend работает с PostgreSQL
```

Если custom backend-домен пока не настроен, можно временно использовать URL, который выдаст Render или Railway.

## 2. Что подготовить перед деплоем

Перед началом проверьте, что есть:

- GitHub repository с актуальным кодом проекта.
- Доступ к панели управления доменом `dianastudiofit.online`.
- Аккаунт Render или Railway.
- PostgreSQL database для production.
- Production `JWT_SECRET`: длинная случайная строка, не `dev-secret-change-later`.
- `CORS_ORIGIN`: домен frontend, например `https://dianastudiofit.online`.
- Production backend URL для frontend, например `https://api.dianastudiofit.online`.
- Понимание, где будет лежать frontend: REG.RU, GitHub Pages или Netlify.

Backend env variables:

```env
NODE_ENV=production
PORT=4000
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
JWT_SECRET="long-random-production-secret"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="https://dianastudiofit.online,https://www.dianastudiofit.online"
```

Важно: в production не использовать `CORS_ORIGIN="*"` и не использовать dev JWT secret.

## 3. Backend deploy на Render

### 3.1 Создать PostgreSQL database

1. Откройте Render Dashboard.
2. Создайте новый PostgreSQL database.
3. Сохраните Internal Database URL или External Database URL.
4. Этот URL позже будет значением `DATABASE_URL`.

### 3.2 Создать Web Service

1. В Render нажмите New -> Web Service.
2. Подключите GitHub repository проекта.
3. Выберите ветку для тестового деплоя.
4. Укажите Root Directory:

```text
backend
```

5. Укажите Build Command:

```bash
npm install && npm run prisma:generate && npm run prisma:deploy
```

6. Укажите Start Command:

```bash
npm start
```

7. Добавьте Environment Variables:

```env
NODE_ENV=production
DATABASE_URL=<Render PostgreSQL URL>
JWT_SECRET=<long random secret>
JWT_EXPIRES_IN=7d
CORS_ORIGIN=https://dianastudiofit.online,https://www.dianastudiofit.online
```

Render обычно сам задаёт `PORT`, поэтому вручную его можно не указывать. Если сервис требует порт, укажите `4000`.

### 3.3 Health check

Если Render просит health check path:

```text
/health
```

После деплоя откройте:

```text
https://YOUR-RENDER-SERVICE.onrender.com/health
```

Ожидаемый ответ:

```json
{
  "status": "ok",
  "service": "fit-crm-backend"
}
```

### 3.4 Custom domain для backend

Если нужен `api.dianastudiofit.online`:

1. В Render откройте Settings -> Custom Domains.
2. Добавьте `api.dianastudiofit.online`.
3. Render покажет DNS-запись, обычно CNAME.
4. Добавьте эту запись в DNS панели домена.
5. После выпуска SSL проверьте:

```text
https://api.dianastudiofit.online/health
```

## 4. Backend deploy на Railway

### 4.1 Создать project и PostgreSQL

1. Откройте Railway.
2. Создайте новый Project.
3. Добавьте PostgreSQL plugin/service.
4. Скопируйте `DATABASE_URL` из переменных PostgreSQL.

### 4.2 Подключить GitHub repository

1. Добавьте новый service из GitHub repository.
2. Укажите, что backend находится в папке:

```text
backend
```

Если Railway не определит root автоматически, настройте Root Directory в service settings.

### 4.3 Env variables

Добавьте переменные:

```env
NODE_ENV=production
DATABASE_URL=<Railway PostgreSQL DATABASE_URL>
JWT_SECRET=<long random secret>
JWT_EXPIRES_IN=7d
CORS_ORIGIN=https://dianastudiofit.online,https://www.dianastudiofit.online
```

### 4.4 Build, migrations и start

Build command:

```bash
npm install && npm run prisma:generate && npm run prisma:deploy
```

Start command:

```bash
npm start
```

Если Railway разделяет build и deploy шаги, миграции можно запускать как pre-deploy command:

```bash
npm run prisma:deploy
```

### 4.5 Проверка

После деплоя проверьте:

```text
https://YOUR-RAILWAY-BACKEND_URL/health
```

Если настраиваете custom domain `api.dianastudiofit.online`, добавьте его в Railway и выполните DNS-инструкции сервиса.

## 5. Frontend deploy

Frontend является статическим приложением. Для деплоя нужны файлы проекта:

- `index.html`;
- `js/`;
- `styles/`;
- другие статические файлы, если используются;
- `README.md` и backend папку на frontend-хостинг загружать не обязательно.

### Вариант A: REG.RU обычный хостинг

1. Откройте панель управления хостингом REG.RU.
2. Найдите файловый менеджер или FTP/SFTP доступ.
3. Загрузите frontend-файлы в корень сайта, обычно `public_html` или аналогичную папку.
4. Убедитесь, что `index.html` лежит в корне сайта.
5. Откройте:

```text
https://dianastudiofit.online
```

Hash routing (`#clients`, `#calendar`, `#client-1`) должен работать на статическом хостинге без серверных rewrite-правил.

### Вариант B: GitHub Pages

1. В GitHub repository откройте Settings -> Pages.
2. Выберите ветку и папку для публикации.
3. Убедитесь, что публикуется frontend-корень с `index.html`.
4. После публикации GitHub выдаст URL.

Для custom domain `dianastudiofit.online` настройте Pages custom domain и DNS по инструкции GitHub.

### Вариант C: Netlify

1. Создайте новый site из GitHub repository.
2. Build command можно оставить пустым.
3. Publish directory: корень frontend-проекта.
4. После деплоя проверьте выданный Netlify URL.
5. При необходимости добавьте custom domain `dianastudiofit.online`.

## 6. Настройка frontend backend URL

Сейчас frontend по умолчанию отправляет API-запросы на:

```text
https://fit-crm.onrender.com
```

Временный production-вариант: один раз указать backend URL в браузере:

```js
localStorage.setItem('crm_api_base_url', 'https://api.dianastudiofit.online')
```

Если custom domain для backend пока не готов, используйте URL Render или Railway:

```js
localStorage.setItem('crm_api_base_url', 'https://your-service.onrender.com')
```

После этого обновите страницу. Frontend начнёт использовать production backend.

Чтобы вернуться к локальному backend:

```js
localStorage.setItem('crm_api_base_url', 'http://localhost:4000')
```

Будущий более удобный вариант: добавить `config.js` или `env.js`, который будет задавать production API URL без ручного ввода в консоли браузера. На текущем этапе код менять не обязательно.

## 7. DNS

Рекомендуемая схема DNS:

- `dianastudiofit.online` -> frontend hosting;
- `www.dianastudiofit.online` -> frontend hosting;
- `api.dianastudiofit.online` -> backend hosting.

Для frontend:

- REG.RU может использовать A-записи на IP хостинга или настройки самого хостинга.
- GitHub Pages обычно требует CNAME или A-записи по инструкции GitHub.
- Netlify обычно требует CNAME на Netlify domain или A-записи, которые покажет Netlify.

Для backend:

- Render/Railway покажут нужную CNAME-запись для custom domain.
- Обычно для `api.dianastudiofit.online` создаётся CNAME на домен сервиса.
- После DNS-настройки нужно дождаться распространения записей и выпуска SSL.

После настройки DNS проверьте:

```text
https://dianastudiofit.online
https://api.dianastudiofit.online/health
```

## 8. Проверочный чек-лист после деплоя

1. Открыть frontend:

```text
https://dianastudiofit.online
```

2. Проверить backend health:

```text
https://api.dianastudiofit.online/health
```

3. В frontend задать production API URL через `localStorage`, если config ещё не добавлен.
4. Зарегистрировать нового пользователя.
5. Войти под созданным пользователем.
6. Создать клиента.
7. Открыть карточку клиента.
8. Создать программу тренировок.
9. Добавить тренировочный день.
10. Добавить упражнение.
11. Назначить тренировку в календаре.
12. Открыть раздел «Тренировки на сегодня», если дата сегодняшняя.
13. Нажать «Начать».
14. Сохранить запись журнала.
15. Проверить, что scheduled workout стал `completed`.
16. Проверить, что абонемент списался один раз.
17. Добавить замер прогресса.
18. Обновить страницу и убедиться, что данные сохранились.
19. Выйти из аккаунта.
20. Войти снова и проверить, что данные доступны.
21. Создать второй аккаунт.
22. Проверить, что второй аккаунт не видит клиентов, программы, расписание, журнал и прогресс первого аккаунта.

## 9. Ограничения тестового деплоя

- SQLite не использовать в production.
- Prisma schema сейчас настроена на PostgreSQL, поэтому Render/Railway должны получать PostgreSQL `DATABASE_URL`.
- Если для локальной разработки нужен SQLite, потребуется отдельная локальная schema/ветка конфигурации. Основной deploy-путь проекта теперь PostgreSQL.
- `backup`, read-state `reminders` и `settings` работают через backend; сами динамические уведомления по-прежнему генерируются на frontend из backend-данных.
- Платежи пока не подключены.
- Frontend API URL по умолчанию указывает на `https://fit-crm.onrender.com`; `localStorage crm_api_base_url` используется только как override для локальной разработки или другого backend URL.
- Это тестовый деплой MVP, не финальная production-инфраструктура SaaS.

## 10. Быстрый список команд

Локальный backend:

```bash
cd backend
npm install
copy .env.example .env
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

Production backend:

```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:deploy
npm start
```

Проверка backend:

```text
GET /health
```

Настройка production API URL во frontend:

```js
localStorage.setItem('crm_api_base_url', 'https://api.dianastudiofit.online')
```
