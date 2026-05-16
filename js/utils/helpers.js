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
    const today = getTodayDate();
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
    return formatLocalDateInput(new Date());
}

// Получить завтрашнюю дату в формате YYYY-MM-DD
export function getTomorrowDate() {
    return addDaysToDateString(getTodayDate(), 1);
}

export function addDaysToDateString(dateString, days) {
    const [year, month, day] = String(dateString || getTodayDate()).split('-').map(Number);
    const date = new Date(year, month - 1, day);
    date.setDate(date.getDate() + Number(days || 0));
    return formatLocalDateInput(date);
}

export function formatScheduledWorkoutDateTime(dateString, timeString = '') {
    const today = getTodayDate();
    const tomorrow = addDaysToDateString(today, 1);
    const time = timeString || '00:00';

    if (dateString === today) {
        return `Сегодня, ${time}`;
    }

    if (dateString === tomorrow) {
        return `Завтра, ${time}`;
    }

    return `${formatDate(dateString)}, ${time}`;
}

export function formatLocalDateInput(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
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
