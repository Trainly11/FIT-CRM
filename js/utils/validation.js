/**
 * utils/validation.js
 * ================================
 * Валидация данных перед сохранением.
 * Содержит функции для проверки корректности данных клиентов и тренировок.
 * 
 * Экспортируемые функции:
 * - validateClientData(clientData)
 * - validateTrainingData(trainingData)
 * - validateEmail(email)
 * - validateDate(dateString)
 * - validateTime(timeString)
 */

// Валидировать данные клиента
export function validateClientData(clientData) {
    const errors = [];

    // Проверить имя
    if (!clientData.name || !clientData.name.trim()) {
        errors.push('Укажите имя клиента');
    } else if (clientData.name.trim().length < 2) {
        errors.push('Имя клиента должно быть не короче 2 символов');
    } else if (clientData.name.trim().length > 100) {
        errors.push('Имя клиента не должно быть длиннее 100 символов');
    }

    // Проверить цель
    if (!clientData.goal) {
        errors.push('Выберите цель клиента');
    } else if (!['weight loss', 'muscle gain', 'general health'].includes(clientData.goal)) {
        errors.push('Выбрана некорректная цель');
    }

    if (clientData.phone && clientData.phone.length > 30) {
        errors.push('Телефон не должен быть длиннее 30 символов');
    }

    if (clientData.notes && clientData.notes.length > 500) {
        errors.push('Заметки не должны быть длиннее 500 символов');
    }

    // Проверить дату окончания абонемента
    if (!clientData.subscriptionEnd) {
        errors.push('Укажите дату окончания абонемента');
    } else if (!validateDate(clientData.subscriptionEnd)) {
        errors.push('Некорректная дата окончания абонемента');
    }

    // Проверить количество тренировок
    const trainingsTotal = Number(clientData.trainingsTotal);
    const trainingsLeft = Number(clientData.trainingsLeft);

    if (!Number.isInteger(trainingsTotal) || trainingsTotal <= 0) {
        errors.push('Количество тренировок должно быть положительным числом');
    }

    // Проверить осталось тренировок
    if (clientData.trainingsLeft != null) {
        if (!Number.isInteger(trainingsLeft) || trainingsLeft < 0 || trainingsLeft > trainingsTotal) {
            errors.push('Оставшиеся тренировки должны быть от 0 до общего количества');
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

// Валидировать данные тренировки
export function validateTrainingData(trainingData) {
    const errors = [];

    // Проверить ID клиента
    if (!trainingData.clientId) {
        errors.push('Выберите клиента');
    }

    // Проверить дату
    if (!trainingData.date) {
        errors.push('Укажите дату тренировки');
    } else if (!validateDate(trainingData.date)) {
        errors.push('Некорректная дата тренировки');
    }

    // Проверить время
    if (!trainingData.time) {
        errors.push('Укажите время тренировки');
    } else if (!validateTime(trainingData.time)) {
        errors.push('Некорректное время тренировки, используйте формат ЧЧ:ММ');
    }

    // Проверить тип тренировки
    if (!trainingData.type) {
        errors.push('Выберите тип тренировки');
    } else if (!['cardio', 'strength', 'yoga', 'other'].includes(trainingData.type)) {
        errors.push('Выбран некорректный тип тренировки');
    }

    // Проверить заметки (опционально, макс 500 символов)
    if (trainingData.notes && trainingData.notes.length > 500) {
        errors.push('Заметки к тренировке не должны быть длиннее 500 символов');
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

// Валидировать email (для будущего использования)
export function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Валидировать дату (YYYY-MM-DD)
export function validateDate(dateString) {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(dateString)) {
        return false;
    }

    const date = new Date(dateString + 'T00:00:00Z');
    return date instanceof Date && !isNaN(date.getTime());
}

// Валидировать время (HH:MM)
export function validateTime(timeString) {
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    return timeRegex.test(timeString);
}
