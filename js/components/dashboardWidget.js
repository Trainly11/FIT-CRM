import { formatScheduledWorkoutDateTime } from '../utils/helpers.js';

export function createTodayWidget(trainings, stats, clientsMap = {}) {
    const itemsHtml = trainings
        .slice(0, 5)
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

                <div class="widget__list">
                    ${itemsHtml || '<div class="widget__empty">Сегодня тренировок нет</div>'}
                </div>
            </div>

            ${trainings.length > 0 ? `
                <div class="widget__footer">
                    <a class="button button--text" href="#workouts">
                        ${trainings.length > 5 ? `Показать все (${trainings.length})` : 'Перейти'}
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
            </div>

            <div class="widget__footer">
                <button class="button button--primary button--block" data-page="clients">
                    Открыть клиентов
                </button>
            </div>
        </div>
    `;
}

export function createPaymentsWidget() {
    return `
        <div class="widget widget--dashboard" id="payments-widget">
            <div class="widget__header">
                <h3 class="widget__title">Оплаты</h3>
                <span class="widget__icon">💳</span>
            </div>

            <div class="widget__body">
                <div class="widget__stat">
                    <span class="widget__stat-label">Ожидают оплаты</span>
                    <span class="widget__stat-value">0</span>
                </div>

                <div class="widget__empty widget__empty--large">
                    <p>Скоро появится</p>
                </div>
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
                <div class="widget__stat">
                    <span class="widget__stat-label">Непрочитанных</span>
                    <span class="widget__stat-value">${stats.unread}</span>
                </div>

                <div class="widget__stat">
                    <span class="widget__stat-label">Важных</span>
                    <span class="widget__stat-value widget__stat-value--danger">${stats.high}</span>
                </div>
            </div>

            <div class="widget__footer">
                <button class="button button--primary button--block" data-page="reminders">
                    Открыть уведомления
                </button>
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
