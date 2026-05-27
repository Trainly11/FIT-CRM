const MORE_ITEMS = [
    {
        hash: '#trainings',
        icon: '&#9889;',
        title: 'Тренировки',
        description: 'Тренировки на сегодня'
    },
    {
        hash: '#exercise-directory',
        icon: '&#128218;',
        title: 'Справочник упражнений',
        description: 'База упражнений и автоподсказки'
    },
    {
        hash: '#program-templates',
        icon: '&#128203;',
        title: 'Шаблоны программ',
        description: 'Готовые программы для быстрого заполнения клиентов'
    },
    {
        hash: '#payments',
        icon: '&#8381;',
        title: 'Оплаты',
        description: 'История оплат и продлений'
    },
    {
        hash: '#statistics',
        icon: '&#9638;',
        title: 'Статистика',
        description: 'Общая аналитика тренировок и клиентов'
    },
    {
        hash: '#reminders',
        icon: '&#128276;',
        title: 'Уведомления',
        description: 'Важные события и напоминания'
    },
    {
        hash: '#settings',
        icon: '&#9881;',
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
            <span class="more-list__icon" aria-hidden="true">${item.icon}</span>
            <span class="more-list__content">
                <strong>${item.title}</strong>
                <small>${item.description}</small>
            </span>
            <span class="more-list__arrow" aria-hidden="true">&#8250;</span>
        </a>
    `;
}
