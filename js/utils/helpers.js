/**
 * utils/helpers.js
 * ================================
 * Вспомогательные функции общего назначения.
 * Содержит функции для форматирования данных, преобразования и других полезных операций.
 * 
 * Экспортируемые функции:
 * - formatDate(dateString)
 * - parseDate(dateString)
 * - formatGoal(goal)
 * - formatTrainingType(type)
 * - getGoalOptions()
 * - getTrainingTypeOptions()
 * - getStatusBadge(subscription)
 * - getDaysUntilExpiry(subscriptionEnd)
 */

// Отформатировать дату для отображения (YYYY-MM-DD -> DD.MM.YYYY)
export function formatDate(dateString) {
    if (!dateString) return '—';
    
    const [year, month, day] = dateString.split('-');
    return `${day}.${month}.${year}`;
}

// Разобрать дату из HTML input (YYYY-MM-DD)
export function parseDate(dateString) {
    return dateString || '';
}

// Отформатировать название цели
export function formatGoal(goal) {
    const goals = {
        'weight loss': 'Снижение веса',
        'muscle gain': 'Набор мышц',
        'general health': 'Здоровье'
    };
    return goals[goal] || goal;
}

// Отформатировать тип тренировки
export function formatTrainingType(type) {
    const types = {
        'cardio': 'Кардио',
        'strength': 'Силовая',
        'yoga': 'Йога',
        'other': 'Другое'
    };
    return types[type] || type;
}

// Получить варианты целей для select
export function getGoalOptions() {
    return [
        { value: 'weight loss', label: 'Снижение веса' },
        { value: 'muscle gain', label: 'Набор мышц' },
        { value: 'general health', label: 'Здоровье' }
    ];
}

// Получить варианты типов тренировок для select
export function getTrainingTypeOptions() {
    return [
        { value: 'cardio', label: 'Кардио' },
        { value: 'strength', label: 'Силовая' },
        { value: 'yoga', label: 'Йога' },
        { value: 'other', label: 'Другое' }
    ];
}

// Получить badge статуса абонемента
export function getStatusBadge(subscriptionEnd) {
    const today = new Date().toISOString().split('T')[0];
    const daysLeft = getDaysUntilExpiry(subscriptionEnd);

    if (daysLeft < 0) {
        return { class: 'card__status--inactive', text: 'Истек' };
    } else if (daysLeft <= 7) {
        return { class: 'card__status--ending', text: daysLeft === 0 ? 'Заканчивается сегодня' : `Осталось ${daysLeft} дн.` };
    } else {
        return { class: 'card__status--active', text: 'Активен' };
    }
}

// Получить количество дней до истечения
export function getDaysUntilExpiry(subscriptionEnd) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const endDate = new Date(subscriptionEnd);
    endDate.setHours(0, 0, 0, 0);
    
    const timeDiff = endDate.getTime() - today.getTime();
    return Math.ceil(timeDiff / (1000 * 3600 * 24));
}

// Получить текущую дату в формате YYYY-MM-DD
export function getTodayDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Получить завтрашнюю дату в формате YYYY-MM-DD
export function getTomorrowDate() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const year = tomorrow.getFullYear();
    const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const day = String(tomorrow.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Экранировать HTML символы (защита от XSS)
export function escapeHtml(text) {
    if (!text) return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.toString().replace(/[&<>"']/g, m => map[m]);
}

// Пример использования: console.log(formatDate('2026-05-11')); // 11.05.2026
