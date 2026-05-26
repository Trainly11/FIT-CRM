import { formatScheduledWorkoutDateTime } from '../utils/helpers.js';
import { createEmptyState } from './emptyState.js';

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

    return `
        <div class="widget widget--dashboard" id="today-widget">
            <div class="widget__header">
                <h3 class="widget__title">Сегодня</h3>
                <span class="widget__icon">📅</span>
            </div>

            <div class="widget__body">
                <div class="widget__stat">
                    <span class="widget__stat-label">Тренировок сегодня</span>
                    <span class="widget__stat-value">${stats.total}</span>
                </div>

                <div class="widget__list ${itemsHtml ? '' : 'widget__list--empty'}">
                    ${itemsHtml || createEmptyState({
                        title: 'Сегодня тренировок нет',
                        description: 'Запланируйте тренировку в календаре или добавьте клиента, чтобы начать работу.',
                        marker: '📅',
                        primary: {
                            label: 'Открыть календарь',
                            href: '#calendar'
                        },
                        secondary: {
                            label: 'Добавить клиента',
                            attrs: 'data-dashboard-action="add-client"',
                            className: 'button button--secondary'
                        },
                        className: 'empty-state--compact'
                    })}
                </div>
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
    return `
        <div class="widget widget--dashboard" id="clients-widget">
            <div class="widget__header">
                <h3 class="widget__title">Клиенты</h3>
                <span class="widget__icon">👥</span>
            </div>

            <div class="widget__body">
                ${stats.total === 0 ? createEmptyState({
                    title: 'Клиентов пока нет',
                    description: 'Добавьте первого клиента, чтобы вести программы, тренировки и прогресс.',
                    marker: '👥',
                    primary: {
                        label: 'Добавить клиента',
                        attrs: 'data-dashboard-action="add-client"'
                    },
                    className: 'empty-state--compact'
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

            <div class="widget__footer">
                <button class="button button--primary button--block" data-page="clients">
                    Открыть клиентов
                </button>
            </div>
        </div>
    `;
}

export function createPackagesWidget(stats) {
    return `
        <div class="widget widget--dashboard" id="packages-widget">
            <div class="widget__header">
                <h3 class="widget__title">Пакеты</h3>
                <span class="widget__icon"></span>
            </div>

            <div class="widget__body">
                ${stats.total === 0 ? createEmptyState({
                    title: 'Пакетов пока нет',
                    description: 'Добавьте клиенту пакет тренировок, период или пакет со сроком.',
                    marker: '▣',
                    primary: {
                        label: 'Открыть клиентов',
                        href: '#clients'
                    },
                    className: 'empty-state--compact'
                }) : `
                    <div class="widget__stat">
                        <span class="widget__stat-label">Активные</span>
                        <span class="widget__stat-value widget__stat-value--success">${stats.active}</span>
                    </div>
                    <div class="widget__stat">
                        <span class="widget__stat-label">Заканчиваются</span>
                        <span class="widget__stat-value widget__stat-value--warning">${stats.endingSoon}</span>
                    </div>
                `}
            </div>

            <div class="widget__footer">
                <a class="button button--primary button--block" href="#subscriptions">
                    Открыть пакеты
                </a>
            </div>
        </div>
    `;
}

export function createRemindersWidget(stats) {
    return `
        <div class="widget widget--dashboard" id="reminders-widget">
            <div class="widget__header">
                <h3 class="widget__title">Уведомления</h3>
                <span class="widget__icon"></span>
            </div>

            <div class="widget__body">
                ${stats.unread === 0 && stats.high === 0 ? createEmptyState({
                    title: 'Новых уведомлений нет',
                    description: 'Здесь появятся важные события и напоминания.',
                    marker: '○',
                    className: 'empty-state--compact'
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

            <div class="widget__footer">
                <button class="button button--primary button--block" data-page="reminders">
                    Открыть уведомления
                </button>
            </div>
        </div>
    `;
}

export function createQuickActionsWidget() {
    return `
        <div class="widget widget--dashboard dashboard-quick-actions" id="quick-actions-widget">
            <div class="widget__header">
                <h3 class="widget__title">Быстрые действия</h3>
            </div>
            <div class="dashboard-quick-actions__grid">
                <button class="button button--primary" type="button" data-dashboard-action="add-client">
                    Добавить клиента
                </button>
                <a class="button button--secondary" href="#calendar">
                    Календарь
                </a>
                <a class="button button--secondary" href="#program-templates">
                    Шаблоны
                </a>
                <a class="button button--secondary" href="#clients">
                    Пакеты
                </a>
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
