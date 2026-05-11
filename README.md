# FIT-CRM

Веб-приложение для управления клиентами фитнес-тренера.

## Features

✅ **Dashboard** — статистика и краткий обзор  
✅ **Clients Management** — добавить, редактировать, удалить клиентов  
✅ **Search & Filter** — быстрый поиск и фильтрация  
✅ **Trainings** — расписание тренировок на сегодня  
✅ **Local Storage** — все данные сохраняются в браузере  

## Technology Stack

- HTML5
- CSS3 (BEM)
- Vanilla JavaScript (ES6 modules)
- Browser localStorage

## Getting Started

1. Запустить проект через любой статический сервер или открыть `index.html`, если браузер разрешает ES modules с `file://`.
2. Приложение автоматически инициализируется с тестовыми данными
3. Все изменения сохраняются в localStorage

## Project Structure

```
my-crm/
├── index.html
├── styles/          # CSS файлы (BEM)
├── js/
│   ├── app.js       # Точка входа
│   ├── storage/     # Data layer (CRUD, localStorage)
│   ├── pages/       # Логика страниц
│   ├── components/  # UI компоненты
│   └── utils/       # Вспомогательные функции
└── data/            # Тестовые данные
```

## Development

Смотри `.instructions.md` для полной документации и гайдлайнов.

## Future Plans

- Phase 2: React migration
- Phase 3: Backend integration (Firebase/Supabase)
- Client version
- Notifications & reminders
