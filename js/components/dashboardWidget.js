/**
 * components/dashboardWidget.js
 * ================================
 * Компонент: виджет для Dashboard
 * Возвращает HTML строку для отображения информационного виджета (BEM: .widget)
 * 
 * Экспортируемые функции:
 * - createTodayWidget(trainings, stats, clientsMap)
 * - createClientsWidget(stats)
 * - createPaymentsWidget()
 */

export function createTodayWidget(trainings, stats, clientsMap = {}) {
    const itemsHtml = trainings
        .slice(0, 5)  // Показать только первые 5 тренировок
        .map(training => {
            const clientName = clientsMap[training.clientId] || 'Unknown';
            const completedClass = training.completed ? '--completed' : '';
            return `
                <div class="widget__list-item ${completedClass}">
                    <span class="widget__list-item-time">${training.time}</span>
                    <span class="widget__list-item-name">${escapeHtml(clientName)}</span>
                </div>
            `;
        })
        .join('');

    return `
        <div class="widget widget--dashboard" id="today-widget">
            <div class="widget__header">
                <h3 class="widget__title">Today</h3>
                <span class="widget__icon">📅</span>
            </div>
            
            <div class="widget__body">
                <div class="widget__stat">
                    <span class="widget__stat-label">Trainings today</span>
                    <span class="widget__stat-value">${stats.total}</span>
                </div>
                
                <div class="widget__list">
                    ${itemsHtml || '<div style="text-align: center; color: var(--color-text-secondary); padding: var(--spacing-md);">No trainings today</div>'}
                </div>
            </div>
            
            ${trainings.length > 5 ? `
                <div class="widget__footer">
                    <button class="button button--text" data-page="trainings">
                        View all (${trainings.length})
                    </button>
                </div>
            ` : ''}
        </div>
    `;
}

export function createClientsWidget(stats) {
    return `
        <div class="widget widget--dashboard" id="clients-widget">
            <div class="widget__header">
                <h3 class="widget__title">Clients</h3>
                <span class="widget__icon">👥</span>
            </div>
            
            <div class="widget__body">
                <div class="widget__stat">
                    <span class="widget__stat-label">Total</span>
                    <span class="widget__stat-value">${stats.total}</span>
                </div>
                
                <div class="widget__stat">
                    <span class="widget__stat-label">Active</span>
                    <span class="widget__stat-value" style="color: var(--color-success);">${stats.active}</span>
                </div>
                
                <div class="widget__stat">
                    <span class="widget__stat-label">Ending soon</span>
                    <span class="widget__stat-value" style="color: var(--color-warning);">${stats.endingSoon}</span>
                </div>
            </div>
            
            <div class="widget__footer">
                <button class="button button--primary button--block" data-page="clients">
                    Open Clients
                </button>
            </div>
        </div>
    `;
}

export function createPaymentsWidget() {
    return `
        <div class="widget widget--dashboard" id="payments-widget">
            <div class="widget__header">
                <h3 class="widget__title">Payments</h3>
                <span class="widget__icon">💳</span>
            </div>
            
            <div class="widget__body">
                <div class="widget__stat">
                    <span class="widget__stat-label">Awaiting payment</span>
                    <span class="widget__stat-value">0</span>
                </div>
                
                <div style="text-align: center; padding: var(--spacing-lg); color: var(--color-text-secondary);">
                    <p>Coming soon</p>
                </div>
            </div>
        </div>
    `;
}

// Вспомогательная функция: экранировать HTML символы
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}
