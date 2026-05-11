/**
 * storage/initializeData.js
 * ================================
 * Инициализация тестовых данных в хранилище при первом запуске.
 * Загружает данные из mockData.js в localStorage если хранилище пусто.
 * 
 * Экспортируемые функции:
 * - initializeAppData()
 */

import * as storage from './localStorage.js';
import { mockClients, mockTrainings } from '../../data/mockData.js';

// Инициализировать данные приложения
export function initializeAppData() {
    try {
        const storageState = storage.initStorage();

        // Если данных нет, загрузить тестовые данные
        if (!storageState.hasData || storageState.clients.length === 0) {
            console.log('Initializing app with mock data...');
            storage.saveClients(mockClients);
            storage.saveTrainings(mockTrainings);
            return true;
        }

        console.log('App data already exists in storage');
        return false;
    } catch (error) {
        console.error('Error initializing app data:', error);
        return false;
    }
}

// Сбросить данные и загрузить тестовые (для разработки/тестирования)
export function resetAppData() {
    try {
        storage.clearStorage();
        storage.saveClients(mockClients);
        storage.saveTrainings(mockTrainings);
        console.log('App data has been reset to mock data');
        return true;
    } catch (error) {
        console.error('Error resetting app data:', error);
        return false;
    }
}

// Экспортировать данные в JSON (для сохранения/резервной копии)
export function exportAppData() {
    const clients = storage.getClients();
    const trainings = storage.getTrainings();
    const settings = storage.getSettings();

    return {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        data: { clients, trainings, settings }
    };
}

// Импортировать данные из JSON (восстановление из резервной копии)
export function importAppData(jsonData) {
    try {
        const { data } = jsonData;

        if (!data || !data.clients || !data.trainings) {
            throw new Error('Некорректный формат данных');
        }

        storage.saveClients(data.clients);
        storage.saveTrainings(data.trainings);

        if (data.settings) {
            storage.saveSettings(data.settings);
        }

        console.log('App data has been imported successfully');
        return true;
    } catch (error) {
        console.error('Error importing app data:', error);
        return false;
    }
}
