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
        errors.push('Client name is required');
    } else if (clientData.name.trim().length < 2) {
        errors.push('Client name must be at least 2 characters');
    } else if (clientData.name.trim().length > 100) {
        errors.push('Client name must not exceed 100 characters');
    }

    // Проверить цель
    if (!clientData.goal) {
        errors.push('Client goal is required');
    } else if (!['weight loss', 'muscle gain', 'general health'].includes(clientData.goal)) {
        errors.push('Invalid goal selected');
    }

    // Проверить дату окончания абонемента
    if (!clientData.subscriptionEnd) {
        errors.push('Subscription end date is required');
    } else if (!validateDate(clientData.subscriptionEnd)) {
        errors.push('Invalid subscription end date');
    }

    // Проверить количество тренировок
    if (clientData.trainingsTotal == null || clientData.trainingsTotal < 0) {
        errors.push('Total trainings must be a positive number');
    } else if (parseInt(clientData.trainingsTotal) !== parseFloat(clientData.trainingsTotal)) {
        errors.push('Total trainings must be an integer');
    }

    // Проверить осталось тренировок
    if (clientData.trainingsLeft != null) {
        if (parseInt(clientData.trainingsLeft) < 0 || parseInt(clientData.trainingsLeft) > clientData.trainingsTotal) {
            errors.push('Trainings left must be between 0 and total trainings');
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
        errors.push('Client is required');
    }

    // Проверить дату
    if (!trainingData.date) {
        errors.push('Training date is required');
    } else if (!validateDate(trainingData.date)) {
        errors.push('Invalid training date');
    }

    // Проверить время
    if (!trainingData.time) {
        errors.push('Training time is required');
    } else if (!validateTime(trainingData.time)) {
        errors.push('Invalid training time (use HH:MM format)');
    }

    // Проверить тип тренировки
    if (!trainingData.type) {
        errors.push('Training type is required');
    } else if (!['cardio', 'strength', 'yoga', 'other'].includes(trainingData.type)) {
        errors.push('Invalid training type');
    }

    // Проверить заметки (опционально, макс 500 символов)
    if (trainingData.notes && trainingData.notes.length > 500) {
        errors.push('Training notes must not exceed 500 characters');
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
