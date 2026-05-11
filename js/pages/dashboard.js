/**
 * pages/dashboard.js
 * ================================
 * Логика страницы Dashboard.
 * Отвечает за отрисовку виджетов с информацией о тренировках, клиентах и платежах.
 * 
 * Экспортируемые функции:
 * - renderDashboard()
 */

import * as trainingStore from '../storage/trainingStore.js';
import * as clientStore from '../storage/clientStore.js';
import * as widgets from '../components/dashboardWidget.js';

// Отрендерить Dashboard страницу
export function renderDashboard() {
    const dashboardContainer = document.getElementById('dashboard-widgets');
    
    // Получить данные
    const todayTrainings = trainingStore.getTrainingsForToday();
    const todayStats = trainingStore.getTodayStats();
    const allClients = clientStore.getAllClients();
    const clientStats = clientStore.getClientStats();

    // Создать map для быстрого поиска имён клиентов
    const clientsMap = {};
    allClients.forEach(client => {
        clientsMap[client.id] = client.name;
    });

    // Отчистить контейнер
    dashboardContainer.innerHTML = '';

    // Рендерить виджеты
    dashboardContainer.innerHTML += widgets.createTodayWidget(todayTrainings, todayStats, clientsMap);
    dashboardContainer.innerHTML += widgets.createClientsWidget(clientStats);
    dashboardContainer.innerHTML += widgets.createPaymentsWidget();

    // Привязать обработчики событий к кнопкам виджетов
    attachDashboardEventListeners();
}

// Привязать обработчики событий для элементов Dashboard
function attachDashboardEventListeners() {
    // Кнопка "Open Clients" в виджете Clients
    const openClientsBtn = document.querySelector('#clients-widget [data-page="clients"]');
    if (openClientsBtn) {
        openClientsBtn.addEventListener('click', () => {
            const event = new CustomEvent('navigate-page', { detail: { page: 'clients' } });
            document.dispatchEvent(event);
        });
    }

    // Кнопка "View all trainings" в виджете Today
    const viewAllTrainingsBtn = document.querySelector('#today-widget [data-page="trainings"]');
    if (viewAllTrainingsBtn) {
        viewAllTrainingsBtn.addEventListener('click', () => {
            const event = new CustomEvent('navigate-page', { detail: { page: 'trainings' } });
            document.dispatchEvent(event);
        });
    }
}

// Обновить Dashboard (вызвать при изменении данных)
export function updateDashboard() {
    renderDashboard();
}
