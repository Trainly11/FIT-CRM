/**
 * storage/clientStore.js
 * ================================
 * CRUD операции для управления клиентами.
 * Работает с хранилищем через модуль localStorage.js
 * 
 * Экспортируемые функции:
 * - getAllClients()
 * - getClientById(clientId)
 * - addClient(clientData)
 * - updateClient(clientId, updatedData)
 * - deleteClient(clientId)
 * - searchClients(query)
 * - getActiveClients()
 * - getEndingSoonClients()
 */

import * as storage from './localStorage.js';
import { getTodayDate } from '../utils/helpers.js';

// Получить всех клиентов
export function getAllClients() {
    return storage.getClients();
}

// Получить клиента по ID
export function getClientById(clientId) {
    const clients = getAllClients();
    return clients.find(client => client.id === clientId) || null;
}

// Добавить нового клиента
export function addClient(clientData) {
    // Валидация обязательных полей
    if (!clientData.name || !clientData.name.trim()) {
        throw new Error('Укажите имя клиента');
    }
    if (!clientData.goal) {
        throw new Error('Выберите цель клиента');
    }
    if (!clientData.subscriptionEnd) {
        throw new Error('Укажите дату окончания абонемента');
    }

    const trainingsTotal = parseInt(clientData.trainingsTotal);
    const trainingsLeft = parseInt(clientData.trainingsLeft ?? clientData.trainingsTotal);

    if (!Number.isInteger(trainingsTotal) || trainingsTotal <= 0) {
        throw new Error('Количество тренировок должно быть положительным числом');
    }
    if (!Number.isInteger(trainingsLeft) || trainingsLeft < 0 || trainingsLeft > trainingsTotal) {
        throw new Error('Оставшиеся тренировки должны быть от 0 до общего количества');
    }

    // Создать новый объект клиента
    const newClient = {
        id: Date.now(),
        name: clientData.name.trim(),
        goal: clientData.goal,
        phone: clientData.phone?.trim() || '',
        notes: clientData.notes?.trim() || '',
        subscriptionEnd: clientData.subscriptionEnd,
        trainingsTotal,
        trainingsLeft,
        trainingProgram: [],
        workoutLog: [],
        createdAt: new Date().toISOString()
    };

    // Получить существующих клиентов и добавить нового
    const clients = getAllClients();
    clients.push(newClient);
    if (!storage.saveClients(clients)) {
        throw new Error('Не удалось сохранить клиента');
    }

    return newClient;
}

// Обновить клиента по ID
export function updateClient(clientId, updatedData) {
    const clients = getAllClients();
    const clientIndex = clients.findIndex(c => c.id === clientId);

    if (clientIndex === -1) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const normalizedData = {
        ...updatedData
    };

    if (normalizedData.name) {
        normalizedData.name = normalizedData.name.trim();
    }
    if (normalizedData.phone != null) {
        normalizedData.phone = normalizedData.phone.trim();
    }
    if (normalizedData.notes != null) {
        normalizedData.notes = normalizedData.notes.trim();
    }
    if (normalizedData.trainingsTotal != null) {
        normalizedData.trainingsTotal = parseInt(normalizedData.trainingsTotal);
    }
    if (normalizedData.trainingsLeft != null) {
        normalizedData.trainingsLeft = parseInt(normalizedData.trainingsLeft);
    }

    const nextTrainingsTotal = normalizedData.trainingsTotal ?? clients[clientIndex].trainingsTotal;
    const nextTrainingsLeft = normalizedData.trainingsLeft ?? clients[clientIndex].trainingsLeft;

    if (!Number.isInteger(nextTrainingsTotal) || nextTrainingsTotal <= 0) {
        throw new Error('Количество тренировок должно быть положительным числом');
    }
    if (!Number.isInteger(nextTrainingsLeft) || nextTrainingsLeft < 0 || nextTrainingsLeft > nextTrainingsTotal) {
        throw new Error('Оставшиеся тренировки должны быть от 0 до общего количества');
    }

    // Обновить только переданные поля (сохранить остальные)
    clients[clientIndex] = {
        ...clients[clientIndex],
        ...normalizedData,
        id: clients[clientIndex].id,  // Защитить ID от изменения
        createdAt: clients[clientIndex].createdAt  // Защитить дату создания
    };

    if (!storage.saveClients(clients)) {
        throw new Error('Не удалось сохранить изменения клиента');
    }
    return clients[clientIndex];
}

// Удалить клиента по ID
export function deleteClient(clientId) {
    const clients = getAllClients();
    const filteredClients = clients.filter(client => client.id !== clientId);

    if (filteredClients.length === clients.length) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    if (!storage.saveClients(filteredClients)) {
        throw new Error('Не удалось удалить клиента');
    }
    return true;
}

// Поиск клиентов по имени (case-insensitive)
export function searchClients(query) {
    if (!query || !query.trim()) {
        return getAllClients();
    }

    const lowerQuery = query.trim().toLowerCase();
    return getAllClients().filter(client =>
        client.name.toLowerCase().includes(lowerQuery)
    );
}

// Получить клиентов с активным остатком тренировок
export function getActiveClients() {
    return getAllClients().filter(client =>
        getClientSubscriptionStatus(client).status === 'active'
    );
}

// Получить клиентов с остатком от 1 до 3 тренировок
export function getEndingSoonClients() {
    return getAllClients().filter(client =>
        getClientSubscriptionStatus(client).status === 'ending'
    );
}

export function getEndedClients() {
    return getAllClients().filter(client =>
        getClientSubscriptionStatus(client).status === 'expired'
    );
}

export function getClientSubscriptionStatus(client) {
    const trainingsLeft = Math.max(0, Number(client.trainingsLeft) || 0);
    const trainingsTotal = Math.max(0, Number(client.trainingsTotal) || 0);
    const endTime = getDateTime(client.subscriptionEnd);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (trainingsTotal <= 0 || !Number.isFinite(endTime)) {
        return {
            status: 'none',
            className: 'card__status--none',
            label: 'Нет абонемента'
        };
    }

    if (trainingsLeft <= 0 || endTime < today.getTime()) {
        return {
            status: 'expired',
            className: 'card__status--expired',
            label: 'Просрочен'
        };
    }

    if (trainingsLeft > 3) {
        return {
            status: 'active',
            className: 'card__status--active',
            label: 'Активен'
        };
    }

    if (trainingsLeft > 0) {
        return {
            status: 'ending',
            className: 'card__status--ending',
            label: 'Скоро заканчивается'
        };
    }

    return {
        status: 'expired',
        className: 'card__status--expired',
        label: 'Просрочен'
    };
}

function getDateTime(dateStr) {
    const [year, month, day] = String(dateStr || '').split('-').map(Number);

    if (!year || !month || !day) {
        return Number.NaN;
    }

    return new Date(year, month - 1, day).getTime();
}

export function decrementClientTraining(clientId) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    return updateClient(clientId, {
        trainingsLeft: Math.max(0, Number(client.trainingsLeft) - 1)
    });
}

export function incrementClientTraining(clientId) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    return updateClient(clientId, {
        trainingsLeft: Math.min(Number(client.trainingsTotal), Number(client.trainingsLeft) + 1)
    });
}

export function addTrainingDay(clientId, name = '') {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const trainingProgram = normalizeTrainingProgram(client.trainingProgram);
    const newDay = {
        id: Date.now(),
        name: name.trim() || getDefaultDayName(trainingProgram.length),
        exercises: []
    };

    trainingProgram.push(newDay);
    updateClient(clientId, { trainingProgram });
    return newDay;
}

export function updateTrainingDay(clientId, dayId, dayData) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const trainingProgram = normalizeTrainingProgram(client.trainingProgram);
    const nextProgram = trainingProgram.map(day => {
        if (day.id !== dayId) {
            return day;
        }

        return {
            ...day,
            name: dayData.name?.trim() || day.name
        };
    });

    updateClient(clientId, { trainingProgram: nextProgram });
}

export function deleteTrainingDay(clientId, dayId) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const trainingProgram = normalizeTrainingProgram(client.trainingProgram)
        .filter(day => day.id !== dayId);

    updateClient(clientId, { trainingProgram });
}

export function addProgramExercise(clientId, dayId, exerciseData) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const exercise = normalizeExercise({
        ...exerciseData,
        id: Date.now()
    });

    const trainingProgram = normalizeTrainingProgram(client.trainingProgram).map(day => {
        if (day.id !== dayId) {
            return day;
        }

        return {
            ...day,
            exercises: [...day.exercises, exercise]
        };
    });

    updateClient(clientId, { trainingProgram });
    return exercise;
}

export function updateProgramExercise(clientId, dayId, exerciseId, exerciseData) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const trainingProgram = normalizeTrainingProgram(client.trainingProgram).map(day => {
        if (day.id !== dayId) {
            return day;
        }

        return {
            ...day,
            exercises: day.exercises.map(exercise =>
                exercise.id === exerciseId
                    ? normalizeExercise({ ...exercise, ...exerciseData, id: exercise.id })
                    : exercise
            )
        };
    });

    updateClient(clientId, { trainingProgram });
}

export function deleteProgramExercise(clientId, dayId, exerciseId) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const trainingProgram = normalizeTrainingProgram(client.trainingProgram).map(day => {
        if (day.id !== dayId) {
            return day;
        }

        return {
            ...day,
            exercises: day.exercises.filter(exercise => exercise.id !== exerciseId)
        };
    });

    updateClient(clientId, { trainingProgram });
}

export function addWorkoutLogEntry(clientId, entryData) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const workoutLog = normalizeWorkoutLog(client.workoutLog);
    const newEntry = normalizeWorkoutLogEntry({
        ...entryData,
        clientId,
        id: Date.now(),
        createdAt: new Date().toISOString()
    });

    workoutLog.unshift(newEntry);
    updateClient(clientId, { workoutLog });
    return newEntry;
}

export function updateWorkoutLogEntry(clientId, entryId, entryData) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const workoutLog = normalizeWorkoutLog(client.workoutLog).map(entry =>
        entry.id === entryId
            ? normalizeWorkoutLogEntry({ ...entry, ...entryData, id: entry.id, createdAt: entry.createdAt })
            : entry
    );

    updateClient(clientId, { workoutLog });
}

export function deleteWorkoutLogEntry(clientId, entryId) {
    const client = getClientById(clientId);

    if (!client) {
        throw new Error(`Клиент с ID ${clientId} не найден`);
    }

    const workoutLog = normalizeWorkoutLog(client.workoutLog)
        .filter(entry => entry.id !== entryId);

    updateClient(clientId, { workoutLog });
}

function normalizeTrainingProgram(trainingProgram = []) {
    if (!Array.isArray(trainingProgram)) {
        return [];
    }

    return trainingProgram.map((day, index) => ({
        id: Number(day.id) || Date.now() + index,
        name: day.name?.trim() || getDefaultDayName(index),
        exercises: Array.isArray(day.exercises)
            ? day.exercises.map(normalizeExercise)
            : []
    }));
}

function normalizeExercise(exercise) {
    return {
        id: Number(exercise.id) || Date.now(),
        name: exercise.name?.trim() || 'Упражнение',
        sets: Math.max(0, Number(exercise.sets) || 0),
        notes: exercise.notes?.trim() || ''
    };
}

function normalizeWorkoutLog(workoutLog = []) {
    if (!Array.isArray(workoutLog)) {
        return [];
    }

    return workoutLog.map(normalizeWorkoutLogEntry);
}

function normalizeWorkoutLogEntry(entry) {
    return {
        id: Number(entry.id) || Date.now(),
        clientId: Number(entry.clientId) || null,
        date: entry.date || getTodayDate(),
        dayId: Number(entry.dayId) || null,
        dayName: entry.dayName?.trim() || 'Тренировка',
        exercises: Array.isArray(entry.exercises)
            ? entry.exercises.map(normalizeWorkoutLogExercise)
            : [],
        comment: entry.comment?.trim() || '',
        createdAt: entry.createdAt || new Date().toISOString()
    };
}

function normalizeWorkoutLogExercise(exercise) {
    return {
        programExerciseId: Number(exercise.programExerciseId) || null,
        name: exercise.name?.trim() || 'Упражнение',
        actualSets: exercise.actualSets?.toString().trim() || '',
        actualWeight: exercise.actualWeight?.toString().trim() || '',
        actualReps: exercise.actualReps?.toString().trim() || '',
        comment: exercise.comment?.trim() || ''
    };
}

function getDefaultDayName(index) {
    const labels = ['День A', 'День B', 'День C'];
    return labels[index] || `День ${index + 1}`;
}

// Получить статистику по клиентам
export function getClientStats() {
    const all = getAllClients();
    const active = getActiveClients();
    const endingSoon = getEndingSoonClients();
    const ended = getEndedClients();

    return {
        total: all.length,
        active: active.length,
        endingSoon: endingSoon.length,
        ended: ended.length,
        inactive: ended.length
    };
}
