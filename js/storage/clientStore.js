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
        throw new Error('Client name is required');
    }
    if (!clientData.goal) {
        throw new Error('Client goal is required');
    }
    if (!clientData.subscriptionEnd) {
        throw new Error('Subscription end date is required');
    }
    if (clientData.trainingsTotal == null || clientData.trainingsTotal < 0) {
        throw new Error('Total trainings must be a positive number');
    }

    // Создать новый объект клиента
    const newClient = {
        id: Date.now(),
        name: clientData.name.trim(),
        goal: clientData.goal,
        subscriptionEnd: clientData.subscriptionEnd,
        trainingsTotal: parseInt(clientData.trainingsTotal),
        trainingsLeft: parseInt(clientData.trainingsLeft || clientData.trainingsTotal),
        createdAt: new Date().toISOString()
    };

    // Получить существующих клиентов и добавить нового
    const clients = getAllClients();
    clients.push(newClient);
    storage.saveClients(clients);

    return newClient;
}

// Обновить клиента по ID
export function updateClient(clientId, updatedData) {
    const clients = getAllClients();
    const clientIndex = clients.findIndex(c => c.id === clientId);

    if (clientIndex === -1) {
        throw new Error(`Client with ID ${clientId} not found`);
    }

    // Обновить только переданные поля (сохранить остальные)
    clients[clientIndex] = {
        ...clients[clientIndex],
        ...updatedData,
        id: clients[clientIndex].id,  // Защитить ID от изменения
        createdAt: clients[clientIndex].createdAt  // Защитить дату создания
    };

    storage.saveClients(clients);
    return clients[clientIndex];
}

// Удалить клиента по ID
export function deleteClient(clientId) {
    const clients = getAllClients();
    const filteredClients = clients.filter(client => client.id !== clientId);

    if (filteredClients.length === clients.length) {
        throw new Error(`Client with ID ${clientId} not found`);
    }

    storage.saveClients(filteredClients);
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

// Получить активных клиентов (абонемент ещё действует)
export function getActiveClients() {
    const today = new Date().toISOString().split('T')[0];
    return getAllClients().filter(client =>
        client.subscriptionEnd >= today
    );
}

// Получить клиентов с заканчивающимся абонементом (7 дней)
export function getEndingSoonClients() {
    const today = new Date();
    const in7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0];
    const todayStr = today.toISOString().split('T')[0];

    return getAllClients().filter(client =>
        client.subscriptionEnd <= in7Days && client.subscriptionEnd >= todayStr
    );
}

// Получить статистику по клиентам
export function getClientStats() {
    const all = getAllClients();
    const active = getActiveClients();
    const endingSoon = getEndingSoonClients();

    return {
        total: all.length,
        active: active.length,
        endingSoon: endingSoon.length,
        inactive: all.length - active.length
    };
}
