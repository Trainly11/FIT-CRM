import { crmApi } from '../api/index.js';
import { createEmptyState as createRichEmptyState } from '../components/emptyState.js';

const FILTERS = {
    unread: 'Непрочитанные',
    important: 'Важные',
    read: 'Прочитанные',
    all: 'Все'
};

let activeFilter = 'unread';
let listenersAttached = false;
let reminderError = '';

export function renderReminders() {
    const root = getRemindersRoot();

    if (!root) {
        return;
    }

    attachRemindersEvents(root);
    updateReminders();
}

export async function updateReminders() {
    const root = getRemindersRoot();

    if (!root) {
        return;
    }

    let reminders = [];

    try {
        reminders = await crmApi.getReminders();
    } catch (error) {
        console.warn('getReadReminders failed:', error);
        reminderError = reminderError || 'Не удалось обновить уведомления. Проверьте подключение и попробуйте ещё раз.';
    }

    const unreadCount = reminders.filter(reminder => !reminder.isRead).length;
    const filteredReminders = filterReminders(reminders);
    const filterCounts = getFilterCounts(reminders);

    root.innerHTML = `
        <div class="reminders-page">
            <div class="reminders-page__summary">
                <span class="reminders-page__counter">Непрочитанных: ${unreadCount}</span>
            </div>

            <div class="reminders-toolbar">
                <div class="reminders-filters" role="tablist" aria-label="Фильтры уведомлений">
                    ${Object.entries(FILTERS).map(([filter, label]) => `
                        <button class="filter-button ${activeFilter === filter ? 'filter-button--active' : ''}"
                            type="button"
                            data-reminders-filter="${filter}">
                            <span>${label}</span>
                            <small>${filterCounts[filter]}</small>
                        </button>
                    `).join('')}
                </div>
                <button class="button button--secondary" type="button" data-reminders-read-all>
                    Отметить все прочитанными
                </button>
            </div>

            ${filteredReminders.length
                ? `<div class="reminders-list">${filteredReminders.map(createReminderCard).join('')}</div>`
                : createEmptyState()}
            ${reminderError ? `<p class="form__error reminders-page__error" role="alert">${escapeHtml(reminderError)}</p>` : ''}
        </div>
    `;
}

function attachRemindersEvents(root) {
    if (listenersAttached) {
        return;
    }

    root.addEventListener('click', async (event) => {
        const filterButton = event.target.closest('[data-reminders-filter]');
        const markAllButton = event.target.closest('[data-reminders-read-all]');
        const markReadButton = event.target.closest('[data-reminder-read]');
        const actionButton = event.target.closest('[data-reminder-action]');

        if (filterButton) {
            activeFilter = filterButton.dataset.remindersFilter || 'all';
            updateReminders();
            return;
        }

        if (markAllButton) {
            try {
                reminderError = '';
                const reminderIds = (await crmApi.getReminders()).map(reminder => reminder.id);
                await crmApi.markAllRemindersAsRead(reminderIds);
                dispatchRemindersChanged();
                updateReminders();
            } catch (error) {
                console.error('markAllRemindersAsRead failed:', error);
                reminderError = 'Не удалось отметить уведомления прочитанными. Проверьте подключение и попробуйте ещё раз.';
                updateReminders();
            }
            return;
        }

        if (markReadButton) {
            try {
                reminderError = '';
                await crmApi.markReminderAsRead(markReadButton.dataset.reminderRead);
                dispatchRemindersChanged();
                updateReminders();
            } catch (error) {
                console.error('markReminderAsRead failed:', error);
                reminderError = 'Не удалось отметить уведомление прочитанным. Проверьте подключение и попробуйте ещё раз.';
                updateReminders();
            }
            return;
        }

        if (actionButton) {
            const hash = actionButton.dataset.reminderAction;
            if (hash) {
                window.location.hash = hash;
            }
        }
    });

    listenersAttached = true;
}

function filterReminders(reminders) {
    if (activeFilter === 'important') {
        return reminders.filter(reminder => reminder.priority === 'high' && !reminder.isRead);
    }

    if (activeFilter === 'unread') {
        return reminders.filter(reminder => !reminder.isRead);
    }

    if (activeFilter === 'read') {
        return reminders.filter(reminder => reminder.isRead);
    }

    return reminders;
}

function getFilterCounts(reminders) {
    return {
        all: reminders.length,
        important: reminders.filter(reminder => reminder.priority === 'high' && !reminder.isRead).length,
        unread: reminders.filter(reminder => !reminder.isRead).length,
        read: reminders.filter(reminder => reminder.isRead).length
    };
}

function createReminderCard(reminder) {
    const priorityMeta = getPriorityMeta(reminder.priority);
    const unreadClass = reminder.isRead ? '' : ' reminder-card--unread';
    const priorityClass = ` reminder-card--priority-${reminder.priority}`;

    return `
        <article class="reminder-card${unreadClass}${priorityClass}">
            <div class="reminder-card__header">
                <div>
                    <h4 class="reminder-card__title">${escapeHtml(reminder.title)}</h4>
                    <p class="reminder-card__message">${escapeHtml(reminder.message)}</p>
                </div>
                <div class="reminder-card__badges">
                    <span class="reminder-card__badge reminder-card__badge--${reminder.priority}">
                        ${priorityMeta.label}
                    </span>
                    <span class="reminder-card__state">${reminder.isRead ? 'Прочитано' : 'Новое'}</span>
                </div>
            </div>
            <div class="reminder-card__meta">
                <span>${getTypeLabel(reminder.type)}</span>
                ${reminder.date ? `<span>${formatDate(reminder.date)}</span>` : ''}
            </div>
            <div class="reminder-card__actions">
                ${reminder.action ? `
                    <button class="button button--secondary" type="button" data-reminder-action="${escapeHtml(reminder.action.hash)}">
                        ${escapeHtml(reminder.action.label)}
                    </button>
                ` : ''}
                ${reminder.isRead ? '' : `
                    <button class="button button--secondary" type="button" data-reminder-read="${escapeHtml(reminder.id)}">
                        Отметить прочитанным
                    </button>
                `}
            </div>
        </article>
    `;
}

function createEmptyState() {
    const states = {
        unread: {
            title: 'Новых уведомлений нет',
            description: 'Здесь появятся важные события и напоминания.'
        },
        read: {
            title: 'Прочитанных уведомлений пока нет',
            description: 'Когда вы отметите уведомления, они появятся здесь.'
        },
        important: {
            title: 'Важных новых уведомлений нет',
            description: 'Срочные события будут собраны в этом фильтре.'
        },
        all: {
            title: 'Пока нет уведомлений',
            description: 'Здесь появятся важные события и напоминания.'
        }
    };
    const state = states[activeFilter] || states.all;

    return createRichEmptyState({
        ...state,
        icon: 'notifications',
        className: 'reminders-empty'
    });
}

function getRemindersRoot() {
    return document.getElementById('reminders-root');
}

function dispatchRemindersChanged() {
    document.dispatchEvent(new CustomEvent('data-changed'));
}

function getPriorityMeta(priority) {
    const map = {
        high: { label: 'Важно' },
        medium: { label: 'Средне' },
        low: { label: 'Инфо' }
    };

    return map[priority] || map.low;
}

function getTypeLabel(type) {
    const labels = {
        'membership-expired': 'Пакет',
        'membership-ending': 'Пакет',
        'no-membership': 'Пакет',
        'today-workout': 'Сегодня',
        'missed-workout': 'Пропуск',
        'cancelled-workout': 'Отмена'
    };

    return labels[type] || 'Trainly';
}

function formatDate(date) {
    return new Date(`${date}T00:00:00`).toLocaleDateString('ru-RU');
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return String(text || '').replace(/[&<>"']/g, char => map[char]);
}
