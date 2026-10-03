/**
 * pages/dashboard.js
 * ================================
 * Логика главной. Одни и те же данные раскладываются по-разному
 * на десктопе и на телефоне — раскладка выбирается по брейкпоинту.
 *
 * Экспортируемые функции:
 * - renderDashboard()
 * - updateDashboard()
 */

import * as cards from '../components/dashboardWidget.js';
import { getTodayDate, escapeHtml, addDaysToDateString } from '../utils/helpers.js';
import { getPackageStatus } from '../utils/packageUtils.js';
import { crmApi } from '../api/index.js';
import { getFriendlyErrorMessage } from '../utils/messages.js';
import * as navigation from '../utils/navigation.js';
import { syncPill, selectSegmentItem } from '../visual/liquidPill.js';

const MOBILE_QUERY = '(max-width: 768px)';

let currentRange = 'today';
let isBound = false;
let isMobileLayout = null;
let lastModel = null;

export async function renderDashboard() {
    const container = document.getElementById('dashboard-widgets');

    if (!container) {
        return;
    }

    bindOnce();

    let workouts = [];
    let clients = [];

    try {
        workouts = await crmApi.getScheduledWorkouts();
        clients = await crmApi.getClients();
    } catch (error) {
        console.error('renderDashboard failed:', error);
        container.innerHTML = `
            <div class="empty-state empty-state--inline">
                <p class="empty-state__text">${escapeHtml(getFriendlyErrorMessage(error, 'Не удалось загрузить главную.'))}</p>
            </div>
        `;
        return;
    }

    const model = buildModel(workouts, clients);
    lastModel = model;
    isMobileLayout = window.matchMedia(MOBILE_QUERY).matches;

    updateHeader(model, isMobileLayout);

    container.innerHTML = isMobileLayout
        ? renderMobile(model)
        : renderDesktop(model);

    if (!isMobileLayout) {
        syncPill(container.querySelector('[data-dashboard-range]'));
    }
}

export function updateDashboard() {
    renderDashboard();
}

/* ------------------------------------------------------------
   Данные
   ------------------------------------------------------------ */

function buildModel(workouts, clients) {
    const today = getTodayDate();
    const weekEnd = addDaysToDateString(today, 7);

    const clientsById = {};
    clients.forEach(client => {
        clientsById[client.id] = {
            ...client,
            packageStatus: getPackageStatus(client).status
        };
    });

    const enriched = workouts
        .map(workout => ({
            ...workout,
            dateLabel: formatDayLabel(workout.date, today),
            packageStatus: clientsById[workout.clientId]?.packageStatus || 'none'
        }))
        .sort(byDateTime);

    const todayWorkouts = enriched.filter(workout => workout.date === today);
    const upcoming = enriched.filter(workout => workout.date >= today && workout.status !== 'completed');

    const todayStats = {
        total: todayWorkouts.length,
        completed: todayWorkouts.filter(workout => workout.status === 'completed').length
    };
    todayStats.remaining = todayStats.total - todayStats.completed;

    const statuses = Object.values(clientsById).map(client => client.packageStatus);
    const clientStats = {
        total: clients.length,
        active: statuses.filter(status => status === 'active' || status === 'ending').length
    };

    const packageStats = {
        ending: statuses.filter(status => status === 'ending').length,
        expired: statuses.filter(status => status === 'expired' || status === 'no_sessions').length
    };

    const endingClients = Object.values(clientsById)
        .filter(client => client.packageStatus === 'ending' || client.packageStatus === 'expired' || client.packageStatus === 'no_sessions')
        .sort((first, second) => (first.remainingSessions ?? 0) - (second.remainingSessions ?? 0));

    packageStats.nearestEnd = findNearestPackageEnd(Object.values(clientsById), today);

    return {
        today,
        weekEnd,
        clientsById,
        todayWorkouts,
        upcoming,
        nextWorkout: todayWorkouts.find(workout => workout.status !== 'completed') || null,
        todayStats,
        clientStats,
        packageStats,
        endingClients
    };
}

/** Ближайшая дата окончания пакета среди тех, что ещё не истекли. */
function findNearestPackageEnd(clients, today) {
    const dates = clients
        .map(client => client.packageEndDate)
        .filter(date => typeof date === 'string' && date >= today)
        .sort();

    if (dates.length === 0) {
        return null;
    }

    return new Date(`${dates[0]}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

function byDateTime(first, second) {
    return `${first.date} ${first.time}`.localeCompare(`${second.date} ${second.time}`);
}

function formatDayLabel(date, today) {
    if (date === today) {
        return 'Сегодня';
    }

    if (date === addDaysToDateString(today, 1)) {
        return 'Завтра';
    }

    const parsed = new Date(`${date}T00:00:00`);

    return parsed.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

/* ------------------------------------------------------------
   Шапка
   ------------------------------------------------------------ */

function updateHeader(model, isMobile) {
    const title = document.getElementById('dashboard-title');
    const subtitle = document.getElementById('dashboard-subtitle');
    const dateLabel = document.getElementById('dashboard-date');
    const now = new Date();

    if (title) {
        title.textContent = isMobile ? 'Сегодня' : 'Главная';
    }

    if (dateLabel) {
        dateLabel.textContent = now.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
    }

    if (subtitle) {
        const weekday = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
        const count = model.todayStats.total;
        subtitle.textContent = count > 0
            ? `${capitalize(weekday)} · ${count} ${pluralWorkouts(count)} сегодня`
            : `${capitalize(weekday)} · тренировок сегодня нет`;
    }
}

function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function pluralWorkouts(count) {
    const n = count % 100;
    const n1 = n % 10;

    if (n > 10 && n < 20) return 'тренировок';
    if (n1 > 1 && n1 < 5) return 'тренировки';
    if (n1 === 1) return 'тренировка';
    return 'тренировок';
}

/* ------------------------------------------------------------
   Раскладки
   ------------------------------------------------------------ */

function getRangeWorkouts(model) {
    return model.upcoming.filter(workout => {
        if (currentRange === 'today') return workout.date === model.today;
        if (currentRange === 'week') return workout.date <= model.weekEnd;
        return true;
    }).slice(0, 8);
}

function renderDesktop(model) {
    return `
        <div class="dash">
            <div class="dash__cards">${cards.createStatCards(model)}</div>
            ${cards.createUpcomingPanel(getRangeWorkouts(model), model.clientsById, currentRange)}
        </div>
    `;
}

/** Перерисовать только строки — чтобы подложка сегмента успела перетечь. */
function renderRows() {
    const rows = document.querySelector('#dashboard-widgets .rows');

    if (rows && lastModel) {
        rows.innerHTML = cards.createRows(getRangeWorkouts(lastModel), lastModel.clientsById);
    }
}

function renderMobile(model) {
    const rest = model.todayWorkouts.filter(workout => workout.id !== model.nextWorkout?.id);

    return `
        <div class="dash dash--mobile">
            ${cards.createMobileStats(model.todayStats, model.clientStats)}
            ${cards.createMobileHero(model.nextWorkout, model.clientsById[model.nextWorkout?.clientId])}
            ${cards.createMobileList(rest)}
            ${cards.createMobilePackages(model.packageStats, model.endingClients)}
        </div>
    `;
}

/* ------------------------------------------------------------
   События
   ------------------------------------------------------------ */

function bindOnce() {
    if (isBound) {
        return;
    }

    isBound = true;

    const container = document.getElementById('dashboard-widgets');

    container.addEventListener('click', async event => {
        const rangeButton = event.target.closest('[data-range]');

        if (rangeButton) {
            currentRange = rangeButton.dataset.range;
            selectSegmentItem(rangeButton.closest('[data-dashboard-range]'), rangeButton);
            renderRows();
            return;
        }

        const complete = event.target.closest('[data-dashboard-action="complete"]');

        if (complete) {
            complete.disabled = true;

            try {
                await crmApi.completeScheduledWorkout(Number(complete.dataset.workoutId));
                document.dispatchEvent(new CustomEvent('data-changed'));
                renderDashboard();
            } catch (error) {
                console.error('completeScheduledWorkout failed:', error);
                complete.disabled = false;
            }

            return;
        }

        const row = event.target.closest('.row[data-workout-id]');

        if (row) {
            navigation.navigateToPage('calendar');
        }
    });

    const header = document.querySelector('#dashboard-page .page__header');

    if (header) {
        header.addEventListener('click', event => {
            if (!event.target.closest('[data-dashboard-action="schedule"]')) {
                return;
            }

            navigation.navigateToPage('calendar');
            requestAnimationFrame(() => {
                document.getElementById('add-scheduled-workout-btn')?.click();
            });
        });
    }

    // при смене брейкпоинта раскладку надо пересобрать
    const media = window.matchMedia(MOBILE_QUERY);
    const onChange = () => {
        if (media.matches !== isMobileLayout) {
            renderDashboard();
        }
    };

    if (media.addEventListener) {
        media.addEventListener('change', onChange);
    } else {
        media.addListener(onChange);
    }
}
