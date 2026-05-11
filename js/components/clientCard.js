/**
 * components/clientCard.js
 * ================================
 * Компонент: карточка клиента
 * Возвращает HTML строку для отображения карточки клиента (BEM: .card--client)
 * 
 * Экспортируемые функции:
 * - createClientCard(client)
 */

export function createClientCard(client) {
    const progress = client.trainingsTotal > 0 
        ? Math.round((client.trainingsLeft / client.trainingsTotal) * 100)
        : 0;

    // Определить статус абонемента
    const today = new Date().toISOString().split('T')[0];
    const daysLeft = Math.ceil(
        (new Date(client.subscriptionEnd) - new Date(today)) / (1000 * 60 * 60 * 24)
    );
    
    let statusClass = 'card__status--inactive';
    let statusText = 'Inactive';
    
    if (daysLeft > 7) {
        statusClass = 'card__status--active';
        statusText = 'Active';
    } else if (daysLeft >= 0) {
        statusClass = 'card__status--ending';
        statusText = `Ending in ${daysLeft} days`;
    }

    return `
        <div class="card card--client" data-client-id="${client.id}">
            <div class="card__header">
                <h3 class="card__title">${escapeHtml(client.name)}</h3>
                <span class="card__status ${statusClass}">${statusText}</span>
            </div>
            
            <div class="card__body">
                <div class="card__field">
                    <span class="card__label">Goal:</span>
                    <span class="card__value">${capitalizeGoal(client.goal)}</span>
                </div>
                
                <div class="card__field">
                    <span class="card__label">Trainings left:</span>
                    <span class="card__value">${client.trainingsLeft} of ${client.trainingsTotal}</span>
                </div>
                
                <div class="card__progress">
                    <div class="card__progress-bar" style="width: ${progress}%;"></div>
                </div>
                
                <div class="card__field">
                    <span class="card__label">Subscription ends:</span>
                    <span class="card__value">${formatDate(client.subscriptionEnd)}</span>
                </div>
            </div>
            
            <div class="card__footer">
                <button class="button button--secondary" data-action="edit-client" data-client-id="${client.id}">
                    Edit
                </button>
                <button class="button button--danger" data-action="delete-client" data-client-id="${client.id}">
                    Delete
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

// Вспомогательная функция: капитализировать название цели
function capitalizeGoal(goal) {
    const goals = {
        'weight loss': 'Weight Loss',
        'muscle gain': 'Muscle Gain',
        'general health': 'General Health'
    };
    return goals[goal] || goal;
}

// Вспомогательная функция: отформатировать дату (YYYY-MM-DD -> DD.MM.YYYY)
function formatDate(dateStr) {
    const [year, month, day] = dateStr.split('-');
    return `${day}.${month}.${year}`;
}
