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
    let statusText = 'Неактивен';
    
    if (daysLeft > 7) {
        statusClass = 'card__status--active';
        statusText = 'Активен';
    } else if (daysLeft >= 0) {
        statusClass = 'card__status--ending';
        statusText = daysLeft === 0 ? 'Заканчивается сегодня' : `Осталось ${formatDays(daysLeft)}`;
    }

    return `
        <div class="card card--client" data-client-id="${client.id}">
            <div class="card__header">
                <h3 class="card__title">${escapeHtml(client.name)}</h3>
                <span class="card__status ${statusClass}">${statusText}</span>
            </div>
            
            <div class="card__body">
                <div class="card__field">
                    <span class="card__label">Цель:</span>
                    <span class="card__value">${capitalizeGoal(client.goal)}</span>
                </div>
                
                <div class="card__field">
                    <span class="card__label">Тренировок осталось:</span>
                    <span class="card__value">${client.trainingsLeft} из ${client.trainingsTotal}</span>
                </div>
                
                <div class="card__progress">
                    <div class="card__progress-bar" style="width: ${progress}%;"></div>
                </div>
                
                <div class="card__field">
                    <span class="card__label">Абонемент до:</span>
                    <span class="card__value">${formatDate(client.subscriptionEnd)}</span>
                </div>
            </div>
            
            <div class="card__footer">
                <button class="button button--secondary" data-action="edit-client" data-client-id="${client.id}">
                    Изменить
                </button>
                <button class="button button--danger" data-action="delete-client" data-client-id="${client.id}">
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

// Вспомогательная функция: капитализировать название цели
function capitalizeGoal(goal) {
    const goals = {
        'weight loss': 'Снижение веса',
        'muscle gain': 'Набор мышц',
        'general health': 'Здоровье'
    };
    return goals[goal] || goal;
}

// Вспомогательная функция: отформатировать дату (YYYY-MM-DD -> DD.MM.YYYY)
function formatDate(dateStr) {
    const [year, month, day] = dateStr.split('-');
    return `${day}.${month}.${year}`;
}

function formatDays(days) {
    const lastDigit = days % 10;
    const lastTwoDigits = days % 100;

    if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
        return `${days} дней`;
    }
    if (lastDigit === 1) {
        return `${days} день`;
    }
    if (lastDigit >= 2 && lastDigit <= 4) {
        return `${days} дня`;
    }
    return `${days} дней`;
}
