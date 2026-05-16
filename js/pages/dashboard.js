/**
 * pages/dashboard.js
 * ================================
 * Логика страницы Dashboard.
 * Отвечает за отрисовку виджетов с информацией о тренировках, клиентах и платежах.
 * 
 * Экспортируемые функции:
 * - renderDashboard()
 */

import * as scheduledWorkoutStore from '../storage/scheduledWorkoutStore.js';
import * as clientStore from '../storage/clientStore.js';
import * as widgets from '../components/dashboardWidget.js';
import * as reminderUtils from '../utils/reminders.js';
import { getTodayDate } from '../utils/helpers.js';

// Отрендерить Dashboard страницу
export function renderDashboard() {
    const dashboardContainer = document.getElementById('dashboard-widgets');
    
    // Получить данные
    const todayTrainings = scheduledWorkoutStore.getScheduledWorkoutsForDate(getTodayDate());
    const todayStats = getTodayWorkoutStats(todayTrainings);
    const allClients = clientStore.getAllClients();
    const clientStats = clientStore.getClientStats();
    const reminders = reminderUtils.getReminders();
    const reminderStats = {
        unread: reminderUtils.getUnreadRemindersCount(),
        high: reminders.filter(reminder => reminder.priority === 'high').length
    };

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
    dashboardContainer.innerHTML += widgets.createRemindersWidget(reminderStats);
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

    const openRemindersBtn = document.querySelector('#reminders-widget [data-page="reminders"]');
    if (openRemindersBtn) {
        openRemindersBtn.addEventListener('click', () => {
            const event = new CustomEvent('navigate-page', { detail: { page: 'reminders' } });
            document.dispatchEvent(event);
        });
    }
}

// Обновить Dashboard (вызвать при изменении данных)
export function updateDashboard() {
    renderDashboard();
}

function getTodayWorkoutStats(workouts) {
    const completed = workouts.filter(workout => workout.status === 'completed').length;

    return {
        total: workouts.length,
        completed,
        remaining: workouts.length - completed
    };
}
