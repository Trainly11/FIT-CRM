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
import { getTodayDate } from '../utils/helpers.js';
import { crmApi } from '../api/index.js';
import { getFriendlyErrorMessage } from '../utils/messages.js';
import { getStoredUser } from '../utils/auth.js';

// Отрендерить Dashboard страницу
export async function renderDashboard() {
    updateDashboardGreeting();

    const dashboardContainer = document.getElementById('dashboard-widgets');

    if (!dashboardContainer) {
        return;
    }
    
    let todayTrainings = [];
    let allClients = [];
    let reminders = [];

    try {
        // Получить данные
        const today = getTodayDate();
        todayTrainings = (await crmApi.getScheduledWorkouts())
            .filter(workout => workout.date === today)
            .sort((first, second) => String(first.time).localeCompare(String(second.time)));
        allClients = await crmApi.getClients();
        reminders = await crmApi.getReminders();
    } catch (error) {
        console.error('renderDashboard failed:', error);
        dashboardContainer.innerHTML = `
            <div class="empty-state empty-state--inline">
                <p class="empty-state__text">${escapeHtml(getFriendlyErrorMessage(error, 'Не удалось загрузить главную.'))}</p>
            </div>
        `;
        return;
    }

    const todayStats = getTodayWorkoutStats(todayTrainings);
    const clientStats = getClientStats(allClients);
    const reminderStats = {
        unread: reminders.filter(reminder => !reminder.isRead).length,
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

    // Привязать обработчики событий к кнопкам виджетов
    attachDashboardEventListeners();
}

function updateDashboardGreeting() {
    const title = document.querySelector('#dashboard-page .page__title-mobile');

    if (!title) {
        return;
    }

    const name = getFirstName(getStoredUser()?.name);
    title.textContent = name ? `Привет, ${name}!` : 'Привет, тренер!';
}

function getFirstName(name) {
    return String(name || '').trim().split(/\s+/)[0] || '';
}

// Привязать обработчики событий для элементов Dashboard
function attachDashboardEventListeners() {
    document.querySelectorAll('[data-dashboard-action="add-client"]').forEach(button => {
        button.addEventListener('click', () => {
            document.dispatchEvent(new CustomEvent('open-modal', {
                detail: { type: 'add-client' }
            }));
        });
    });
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
    const ended = statuses.filter(status => status === 'expired' || status === 'no_sessions').length;

    return {
        total: clients.length,
        active: statuses.filter(status => status === 'active').length,
        endingSoon: statuses.filter(status => status === 'ending').length,
        ended,
        inactive: ended
    };
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return String(text || '').replace(/[&<>"']/g, char => map[char]);
}
