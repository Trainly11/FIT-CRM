/**
 * storage/trainingStore.js
 * ================================
 * CRUD операции для управления тренировками.
 * Работает с хранилищем через модуль localStorage.js
 * 
 * Экспортируемые функции:
 * - getAllTrainings()
 * - getTrainingById(trainingId)
 * - getTrainingsForToday()
 * - getTrainingsForClient(clientId)
 * - addTraining(trainingData)
 * - updateTraining(trainingId, updatedData)
 * - deleteTraining(trainingId)
 * - markTrainingAsCompleted(trainingId)
 */

import * as storage from './localStorage.js';
import * as clientStore from './clientStore.js';
import { getTodayDate } from '../utils/helpers.js';

// Получить все тренировки
export function getAllTrainings() {
    return storage.getTrainings();
}

// Получить тренировку по ID
export function getTrainingById(trainingId) {
    const trainings = getAllTrainings();
    return trainings.find(training => training.id === trainingId) || null;
}

// Получить тренировки на сегодня
export function getTrainingsForToday() {
    const today = getTodayDate();
    return getAllTrainings()
        .filter(training => training.date === today)
        .sort((a, b) => a.time.localeCompare(b.time));
}

// Получить тренировки для конкретного клиента
export function getTrainingsForClient(clientId, date = null) {
    let trainings = getAllTrainings().filter(t => t.clientId === clientId);

    if (date) {
        trainings = trainings.filter(t => t.date === date);
    }

    return trainings.sort((a, b) => a.time.localeCompare(b.time));
}

// Добавить новую тренировку
export function addTraining(trainingData) {
    // Валидация обязательных полей
    if (!trainingData.clientId) {
        throw new Error('Выберите клиента');
    }
    if (!trainingData.date) {
        throw new Error('Укажите дату тренировки');
    }
    if (!trainingData.time) {
        throw new Error('Укажите время тренировки');
    }
    if (!trainingData.type) {
        throw new Error('Выберите тип тренировки');
    }

    // Создать новый объект тренировки
    const newTraining = {
        id: Date.now(),
        clientId: trainingData.clientId,
        date: trainingData.date,
        time: trainingData.time,
        type: trainingData.type,
        completed: false,
        notes: trainingData.notes || '',
        createdAt: new Date().toISOString()
    };

    // Получить существующие тренировки и добавить новую
    const trainings = getAllTrainings();
    trainings.push(newTraining);
    storage.saveTrainings(trainings);

    return newTraining;
}

// Обновить тренировку по ID
export function updateTraining(trainingId, updatedData) {
    const trainings = getAllTrainings();
    const trainingIndex = trainings.findIndex(t => t.id === trainingId);

    if (trainingIndex === -1) {
        throw new Error(`Тренировка с ID ${trainingId} не найдена`);
    }

    // Обновить только переданные поля
    trainings[trainingIndex] = {
        ...trainings[trainingIndex],
        ...updatedData,
        id: trainings[trainingIndex].id,  // Защитить ID
        createdAt: trainings[trainingIndex].createdAt  // Защитить дату создания
    };

    storage.saveTrainings(trainings);
    return trainings[trainingIndex];
}

// Удалить тренировку по ID
export function deleteTraining(trainingId) {
    const training = getTrainingById(trainingId);
    const trainings = getAllTrainings();
    const filteredTrainings = trainings.filter(t => t.id !== trainingId);

    if (filteredTrainings.length === trainings.length) {
        throw new Error(`Тренировка с ID ${trainingId} не найдена`);
    }

    if (training?.completed) {
        clientStore.incrementClientTraining(training.clientId);
    }

    storage.saveTrainings(filteredTrainings);
    return true;
}

// Отметить тренировку как завершённую
export function markTrainingAsCompleted(trainingId) {
    const training = getTrainingById(trainingId);

    if (!training) {
        throw new Error(`Тренировка с ID ${trainingId} не найдена`);
    }

    if (!training.completed) {
        clientStore.decrementClientTraining(training.clientId);
    }

    return updateTraining(trainingId, { completed: true });
}

// Отметить тренировку как незавершённую
export function markTrainingAsIncomplete(trainingId) {
    const training = getTrainingById(trainingId);

    if (!training) {
        throw new Error(`Тренировка с ID ${trainingId} не найдена`);
    }

    if (training.completed) {
        clientStore.incrementClientTraining(training.clientId);
    }

    return updateTraining(trainingId, { completed: false });
}

// Получить статистику по тренировкам на сегодня
export function getTodayStats() {
    const todayTrainings = getTrainingsForToday();
    const completed = todayTrainings.filter(t => t.completed).length;
    const remaining = todayTrainings.length - completed;

    return {
        total: todayTrainings.length,
        completed,
        remaining
    };
}

// Получить количество тренировок для клиента (осталось)
export function getClientTrainingProgress(clientId) {
    const trainings = getTrainingsForClient(clientId);
    const completed = trainings.filter(t => t.completed).length;
    const remaining = trainings.length - completed;

    return {
        total: trainings.length,
        completed,
        remaining
    };
}
