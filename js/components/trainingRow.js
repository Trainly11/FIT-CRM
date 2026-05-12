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
    const completedText = training.completed ? 'Завершена' : 'Запланирована';
    const statusClass = training.completed ? 'card__status--active' : 'card__status--ending';

    return `
        <div class="list__item card--training ${completedClass}" data-training-id="${training.id}">
            <div class="training-card__main">
                <div class="training-card__header">
                    <h3 class="training-card__client">${escapeHtml(clientName)}</h3>
                    <span class="card__status ${statusClass}">${completedText}</span>
                </div>
                <p class="training-card__type">${capitalizeType(training.type)}</p>
                ${training.notes ? `<p class="training-card__notes">${escapeHtml(training.notes)}</p>` : ''}
                <time class="training-card__time" datetime="${escapeHtml(training.time)}">${training.time}</time>
            </div>

            <div class="training-card__actions">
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
