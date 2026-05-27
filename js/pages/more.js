import { createIcon } from '../utils/uiIcons.js';

const MORE_ITEMS = [
    {
        hash: '#trainings',
        icon: 'workouts',
        title: 'Тренировки',
        description: 'Тренировки на сегодня'
    },
    {
        hash: '#exercise-directory',
        icon: 'exerciseDirectory',
        title: 'Справочник упражнений',
        description: 'База упражнений и автоподсказки'
    },
    {
        hash: '#program-templates',
        icon: 'templates',
        title: 'Шаблоны программ',
        description: 'Готовые программы для быстрого заполнения клиентов'
    },
    {
        hash: '#payments',
        icon: 'payments',
        title: 'Оплаты',
        description: 'История оплат и продлений'
    },
    {
        hash: '#statistics',
        icon: 'progress',
        title: 'Статистика',
        description: 'Общая аналитика тренировок и клиентов'
    },
    {
        hash: '#reminders',
        icon: 'notifications',
        title: 'Уведомления',
        description: 'Важные события и напоминания'
    },
    {
        hash: '#settings',
        icon: 'settings',
        title: 'Настройки',
        description: 'Резервные копии и параметры'
    }
];

export function renderMore() {
    const page = document.getElementById('more-page');

    if (!page) {
        return;
    }

    page.innerHTML = `
        <div class="page__header">
            <h2 class="page__title">Ещё</h2>
        </div>
        <div class="page__content page__content--plain">
            <div class="more-page">
                <p class="more-page__intro">Дополнительные разделы Trainly</p>
                <nav class="more-list" aria-label="Дополнительные разделы">
                    ${MORE_ITEMS.map(createMoreItem).join('')}
                </nav>
            </div>
        </div>
    `;
}

function createMoreItem(item) {
    return `
        <a class="more-list__item" href="${item.hash}">
            <span class="more-list__icon" aria-hidden="true">${createIcon(item.icon)}</span>
            <span class="more-list__content">
                <strong>${item.title}</strong>
                <small>${item.description}</small>
            </span>
            <span class="more-list__arrow" aria-hidden="true">&#8250;</span>
        </a>
    `;
}
