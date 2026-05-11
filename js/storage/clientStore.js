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
        getClientSubscriptionStatus(client).status === 'ended'
    );
}

export function getClientSubscriptionStatus(client) {
    const trainingsLeft = Math.max(0, Number(client.trainingsLeft) || 0);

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
        status: 'ended',
        className: 'card__status--inactive',
        label: 'Закончился'
    };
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
