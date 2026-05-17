/**
 * pages/dashboard.js
 * ================================
 * Логика страницы Dashboard.
 * Отвечает за отрисовку виджетов с информацией о тренировках, клиентах и платежах.
 * 
 * Экспортируемые функции:
 * - renderDashboard()
 */

import * as clientStore from '../storage/clientStore.js';
import * as widgets from '../components/dashboardWidget.js';
import * as reminderUtils from '../utils/reminders.js';
import { getTodayDate } from '../utils/helpers.js';
import { crmApi } from '../api/index.js';

// Отрендерить Dashboard страницу
export async function renderDashboard() {
    const dashboardContainer = document.getElementById('dashboard-widgets');

    if (!dashboardContainer) {
        return;
    }
    
    // Получить данные
    const today = getTodayDate();
    const todayTrainings = (await crmApi.getScheduledWorkouts())
        .filter(workout => workout.date === today)
        .sort((first, second) => String(first.time).localeCompare(String(second.time)));
    const todayStats = getTodayWorkoutStats(todayTrainings);
    const allClients = await crmApi.getClients();
    const clientStats = getClientStats(allClients);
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

function getClientStats(clients) {
    const statuses = clients.map(client => clientStore.getClientSubscriptionStatus(client).status);
    const ended = statuses.filter(status => status === 'expired').length;

    return {
        total: clients.length,
        active: statuses.filter(status => status === 'active').length,
        endingSoon: statuses.filter(status => status === 'ending').length,
        ended,
        inactive: ended
    };
}
