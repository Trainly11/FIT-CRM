/**
 * components/trainingRow.js
 * ================================
 * Компонент: строка тренировки в списке
 * Возвращает HTML строку для отображения одной тренировки (BEM: .list__item)
 * 
 * Экспортируемые функции:
 * - createTrainingRow(training, clientName)
 */

export function createTrainingRow(training, clientName = 'Неизвестный клиент') {
    const completedClass = training.completed ? 'card--completed' : '';
    const completedText = training.completed ? '✓ Завершена' : 'Запланирована';
    const completedClass2 = training.completed ? 'list__meta-value--success' : 'list__meta-value--primary';

    return `
        <div class="list__item card--training ${completedClass}" data-training-id="${training.id}">
            <div class="list__content">
                <div class="list__title">${escapeHtml(clientName)}</div>
                <div class="list__subtitle">
                    ${capitalizeType(training.type)} 
                    ${training.notes ? '• ' + escapeHtml(training.notes) : ''}
                </div>
            </div>
            
            <div class="list__meta">
                <span class="list__meta-value">${training.time}</span>
                <span class="list__meta-value ${completedClass2}">${completedText}</span>
            </div>
            
            <div class="list__actions">
                ${!training.completed ? `
                    <button class="button button--sm button--success" data-action="complete-training" data-training-id="${training.id}">
                        Завершить
                    </button>
                ` : `
                    <button class="button button--sm button--secondary" data-action="uncomplete-training" data-training-id="${training.id}">
                        Вернуть
                    </button>
                `}
                <button class="button button--sm button--danger" data-action="delete-training" data-training-id="${training.id}">
                    Удалить
                </button>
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

// Вспомогательная функция: капитализировать тип тренировки
function capitalizeType(type) {
    const types = {
        'cardio': 'Кардио',
        'strength': 'Силовая',
        'yoga': 'Йога',
        'other': 'Другое'
    };
    return types[type] || type;
}
