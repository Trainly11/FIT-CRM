import { formatScheduledWorkoutDateTime } from '../utils/helpers.js';
import { createEmptyState } from './emptyState.js';
import { createIcon } from '../utils/uiIcons.js';

export function createTodayWidget(trainings, stats, clientsMap = {}) {
    const itemsHtml = trainings
        .slice(0, 3)
        .map(training => {
            const clientName = training.clientName || clientsMap[training.clientId] || 'Неизвестный клиент';
            const completedClass = training.status === 'completed' ? '--completed' : '';

            return `
                <div class="widget__list-item ${completedClass}">
                    <span class="widget__list-item-time">${escapeHtml(formatScheduledWorkoutDateTime(training.date, training.time))}</span>
                    <span class="widget__list-item-name">${escapeHtml(clientName)}</span>
                </div>
            `;
        })
        .join('');
    const bodyHtml = itemsHtml
        ? `
            <div class="widget__stat">
                <span class="widget__stat-label">Тренировок сегодня</span>
                <span class="widget__stat-value">${stats.total}</span>
            </div>

            <div class="widget__list">
                ${itemsHtml}
            </div>
        `
        : createEmptyState({
            title: 'Сегодня тренировок нет',
            description: 'Запланируйте тренировку в календаре или добавьте клиента.',
            icon: 'calendar',
            primary: {
                label: 'Открыть календарь',
                href: '#calendar'
            },
            secondary: {
                label: 'Добавить клиента',
                attrs: 'data-dashboard-action="add-client"',
                className: 'button button--secondary'
            },
            className: 'empty-state--compact empty-state--dashboard'
        });

    return `
        <div class="widget widget--dashboard" id="today-widget">
            <div class="widget__header">
                <h3 class="widget__title">Сегодня</h3>
                <span class="widget__icon" aria-hidden="true">${createIcon('calendar')}</span>
            </div>

            <div class="widget__body">
                ${bodyHtml}
            </div>

            ${trainings.length > 0 ? `
                <div class="widget__footer">
                    <a class="button button--text" href="#workouts">
                        ${trainings.length > 3 ? `Показать все (${trainings.length})` : 'Перейти'}
                    </a>
                </div>
            ` : ''}
        </div>
    `;
}

export function createClientsWidget(stats) {
    const isEmpty = stats.total === 0;

    return `
        <div class="widget widget--dashboard" id="clients-widget">
            <div class="widget__header">
                <h3 class="widget__title">Клиенты</h3>
                <span class="widget__icon" aria-hidden="true">${createIcon('clients')}</span>
            </div>

            <div class="widget__body ${isEmpty ? 'widget__body--empty' : ''}">
                ${isEmpty ? createEmptyState({
                    title: 'Клиентов пока нет',
                    description: 'Добавьте первого клиента, чтобы вести программы, тренировки и прогресс.',
                    icon: 'clients',
                    primary: {
                        label: 'Добавить клиента',
                        attrs: 'data-dashboard-action="add-client"'
                    },
                    className: 'empty-state--compact empty-state--dashboard'
                }) : `
                    <div class="widget__stat">
                        <span class="widget__stat-label">Всего</span>
                        <span class="widget__stat-value">${stats.total}</span>
                    </div>

                    <div class="widget__stat">
                        <span class="widget__stat-label">Активные</span>
                        <span class="widget__stat-value widget__stat-value--success">${stats.active}</span>
                    </div>

                    <div class="widget__stat">
                        <span class="widget__stat-label">Скоро заканчиваются</span>
                        <span class="widget__stat-value widget__stat-value--warning">${stats.endingSoon}</span>
                    </div>
                `}
            </div>
        </div>
    `;
}

export function createRemindersWidget(stats) {
    return `
        <div class="widget widget--dashboard" id="reminders-widget">
            <div class="widget__header">
                <h3 class="widget__title">Уведомления</h3>
                <span class="widget__icon" aria-hidden="true">${createIcon('notifications')}</span>
            </div>

            <div class="widget__body">
                ${stats.unread === 0 && stats.high === 0 ? createEmptyState({
                    title: 'Новых уведомлений нет',
                    description: 'Здесь появятся важные события и напоминания.',
                    icon: 'notifications',
                    className: 'empty-state--compact empty-state--dashboard'
                }) : `
                    <div class="widget__stat">
                        <span class="widget__stat-label">Непрочитанных</span>
                        <span class="widget__stat-value">${stats.unread}</span>
                    </div>

                    <div class="widget__stat">
                        <span class="widget__stat-label">Важных</span>
                        <span class="widget__stat-value widget__stat-value--danger">${stats.high}</span>
                    </div>
                `}
            </div>
        </div>
    `;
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
