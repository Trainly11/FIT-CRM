/**
 * storage/localStorage.js
 * ================================
 * Управление хранилищем данных в localStorage.
 * Экспортирует функции для сохранения и загрузки данных.
 * 
 * Экспортируемые функции:
 * - initStorage()
 * - getClients()
 * - saveClients(clients)
 * - getTrainings()
 * - saveTrainings(trainings)
 * - clearStorage()
 */

const STORAGE_KEY_CLIENTS = 'crm_clients';
const STORAGE_KEY_TRAININGS = 'crm_trainings';
const STORAGE_KEY_SCHEDULED_WORKOUTS = 'crm_scheduled_workouts';
const STORAGE_KEY_SETTINGS = 'crm_settings';

// Инициализировать хранилище (проверить, есть ли данные, если нет - пусто)
export function initStorage() {
    try {
        const clients = localStorage.getItem(STORAGE_KEY_CLIENTS);
        const trainings = localStorage.getItem(STORAGE_KEY_TRAININGS);
        
        return {
            hasData: !!clients && !!trainings,
            clients: clients ? JSON.parse(clients) : [],
            trainings: trainings ? JSON.parse(trainings) : []
        };
    } catch (error) {
        console.error('Error initializing storage:', error);
        return { hasData: false, clients: [], trainings: [] };
    }
}

// Получить всех клиентов из хранилища
export function getClients() {
    try {
        const data = localStorage.getItem(STORAGE_KEY_CLIENTS);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Error getting clients from storage:', error);
        return [];
    }
}

// Сохранить клиентов в хранилище
export function saveClients(clients) {
    try {
        localStorage.setItem(STORAGE_KEY_CLIENTS, JSON.stringify(clients));
        return true;
    } catch (error) {
        console.error('Error saving clients to storage:', error);
        return false;
    }
}

// Получить все тренировки из хранилища
export function getTrainings() {
    try {
        const data = localStorage.getItem(STORAGE_KEY_TRAININGS);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Error getting trainings from storage:', error);
        return [];
    }
}

// Сохранить тренировки в хранилище
export function saveTrainings(trainings) {
    try {
        localStorage.setItem(STORAGE_KEY_TRAININGS, JSON.stringify(trainings));
        return true;
    } catch (error) {
        console.error('Error saving trainings to storage:', error);
        return false;
    }
}

export function getScheduledWorkouts() {
    try {
        const data = localStorage.getItem(STORAGE_KEY_SCHEDULED_WORKOUTS);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Error getting scheduled workouts from storage:', error);
        return [];
    }
}

export function saveScheduledWorkouts(workouts) {
    try {
        localStorage.setItem(STORAGE_KEY_SCHEDULED_WORKOUTS, JSON.stringify(workouts));
        return true;
    } catch (error) {
        console.error('Error saving scheduled workouts to storage:', error);
        return false;
    }
}

// Получить настройки приложения
export function getSettings() {
    try {
        const data = localStorage.getItem(STORAGE_KEY_SETTINGS);
        return data ? JSON.parse(data) : { theme: 'dark', language: 'ru' };
    } catch (error) {
        console.error('Error getting settings from storage:', error);
        return { theme: 'dark', language: 'ru' };
    }
}

// Сохранить настройки приложения
export function saveSettings(settings) {
    try {
        localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
        return true;
    } catch (error) {
        console.error('Error saving settings to storage:', error);
        return false;
    }
}

// Очистить всё хранилище (для тестирования/сброса)
export function clearStorage() {
    try {
        localStorage.removeItem(STORAGE_KEY_CLIENTS);
        localStorage.removeItem(STORAGE_KEY_TRAININGS);
        localStorage.removeItem(STORAGE_KEY_SCHEDULED_WORKOUTS);
        localStorage.removeItem(STORAGE_KEY_SETTINGS);
        return true;
    } catch (error) {
        console.error('Error clearing storage:', error);
        return false;
    }
}
