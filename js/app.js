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
 * 4. Отрендерить Dashboard
 */

import * as initializeData from './storage/initializeData.js';
import * as navigation from './utils/navigation.js';
import * as events from './utils/events.js';
import * as dashboard from './pages/dashboard.js';

// Точка входа в приложение
function main() {
    console.log('Starting Trainer CRM app...');

    try {
        // Шаг 1: Инициализировать данные
        initializeAppData();

        // Шаг 2: Инициализировать навигацию
        navigation.initNavigation();

        // Шаг 3: Инициализировать обработчики событий
        events.initEventListeners();

        // Шаг 4: Отрендерить Dashboard (первая страница)
        dashboard.renderDashboard();

        console.log('✓ App initialized successfully');
    } catch (error) {
        console.error('Error initializing app:', error);
        alert('Ошибка при запуске приложения: ' + error.message);
    }
}

// Инициализировать данные приложения
function initializeAppData() {
    console.log('Initializing app data...');

    // Инициализировать или загрузить тестовые данные
    const isNewInit = initializeData.initializeAppData();

    if (isNewInit) {
        console.log('✓ App data initialized with mock data');
    } else {
        console.log('✓ App data loaded from storage');
    }
}

// Запустить приложение при загрузке страницы
document.addEventListener('DOMContentLoaded', main);
