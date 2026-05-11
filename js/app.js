/**
 * app.js
 * ================================
 * Главный файл приложения - точка входа.
 * Инициализирует приложение, загружает данные и привязывает обработчики событий.
 * 
 * Последовательность инициализации:
 * 1. Загрузить/инициализировать данные
 * 2. Инициализировать навигацию
 * 3. Инициализировать обработчики событий
 * 4. Открыть активный раздел из URL hash
 */

import * as initializeData from './storage/initializeData.js';
import * as navigation from './utils/navigation.js';
import * as events from './utils/events.js';

// Точка входа в приложение
function main() {
    try {
        // Шаг 1: Инициализировать данные
        initializeAppData();

        // Шаг 2: Инициализировать навигацию
        navigation.initNavigation();

        // Шаг 3: Инициализировать обработчики событий
        events.initEventListeners();
    } catch (error) {
        console.error('Error initializing app:', error);
        alert('Ошибка при запуске приложения: ' + error.message);
    }
}

// Инициализировать данные приложения
function initializeAppData() {
    // Инициализировать или загрузить тестовые данные
    initializeData.initializeAppData();
}

// Запустить приложение при загрузке страницы
document.addEventListener('DOMContentLoaded', main);
