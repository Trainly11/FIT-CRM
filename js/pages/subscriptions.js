/**
 * pages/subscriptions.js
 * ================================
 * Рабочий реестр пакетов на основе существующих данных клиентов.
 */

import * as clientStore from '../storage/clientStore.js';
import { createEmptyState } from '../components/emptyState.js';
import { crmApi } from '../api/index.js';
import { getFriendlyErrorMessage } from '../utils/messages.js';
import {
    getPackageEndDate,
    getPackageRemainingSessions,
    getPackageTotalSessions,
    packageHasDateLimit,
    packageHasSessionLimit
} from '../utils/packageUtils.js';

const ENDING_SOON_DAYS = 7;

let currentFilter = 'all';
let isSubscriptionsPageInitialized = false;

export function renderSubscriptions() {
    const page = document.getElementById('subscriptions-page');
    const filterButtons = page.querySelectorAll('[data-subscription-filter]');
    const list = document.getElementById('subscriptions-list');

    updateSubscriptionsList();

    if (isSubscriptionsPageInitialized) {
        return;
    }

    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            currentFilter = button.dataset.subscriptionFilter;

            filterButtons.forEach(item => item.classList.remove('button--filter--active'));
            button.classList.add('button--filter--active');
            updateSubscriptionsList();
        });
    });

    list.addEventListener('click', handleSubscriptionActions);
    isSubscriptionsPageInitialized = true;
}

export function updateSubscriptions() {
    updateSubscriptionsList();
}

async function updateSubscriptionsList() {
    const list = document.getElementById('subscriptions-list');

    if (!list) {
        return;
    }

    let clients = [];

    try {
        clients = await getFilteredClients();
    } catch (error) {
        console.error('getSubscriptions failed:', error);
        list.innerHTML = createEmptyState({
            title: 'Не удалось загрузить пакеты',
            description: getFriendlyErrorMessage(error, 'Попробуйте обновить страницу или повторить позже.'),
            marker: '!'
        });
        return;
    }

    if (clients.length === 0) {
        list.innerHTML = createSubscriptionsEmptyState();
        return;
    }

    list.innerHTML = `
        <div class="subscriptions-register" role="table" aria-label="Реестр пакетов">
            <div class="subscriptions-register__header" role="row">
                <span role="columnheader">Клиент</span>
                <span role="columnheader">Пакет</span>
                <span role="columnheader">Осталось</span>
                <span role="columnheader">Срок</span>
                <span role="columnheader">Статус</span>
                <span role="columnheader">Действие</span>
            </div>
            ${clients.map(createSubscriptionRow).join('')}
        </div>
    `;
}

function createSubscriptionsEmptyState() {
    if (currentFilter !== 'all') {
        return createEmptyState({
            title: 'Пакетов по этому фильтру нет',
            description: 'Попробуйте выбрать другой фильтр.',
            marker: '○',
            secondary: {
                label: 'Показать все',
                attrs: 'data-subscription-empty-filter="all"',
                className: 'button button--secondary'
            }
        });
    }

    return createEmptyState({
        title: 'Пакетов пока нет',
        description: 'Добавьте клиенту пакет тренировок, период или пакет со сроком действия.',
        marker: '▣',
        primary: {
            label: 'Открыть клиентов',
            href: '#clients'
        }
    });
}

async function getFilteredClients() {
    return (await crmApi.getClients())
        .map(getSubscriptionViewModel)
        .filter(item => currentFilter === 'all' || item.priority === currentFilter)
        .sort(sortSubscriptions);
}

function createSubscriptionRow(item) {
    const actionText = item.priority === 'active' ? 'Редактировать' : 'Продлить';

    return `
        <div class="subscriptions-register__row subscriptions-register__row--${item.priority}" role="row">
            <div class="subscriptions-register__cell subscriptions-register__client" role="cell" data-label="Клиент">
                <span class="subscriptions-register__name">${escapeHtml(item.client.name)}</span>
                ${item.endsSoon ? '<span class="subscriptions-register__hint">Скоро дата окончания</span>' : ''}
            </div>
            <div class="subscriptions-register__cell subscriptions-register__package-cell" role="cell" data-label="Пакет">
                <span class="subscriptions-register__stack">
                    <strong>${escapeHtml(item.packageTypeLabel)}</strong>
                    <span>${escapeHtml(item.packageCaption)}</span>
                </span>
            </div>
            <div class="subscriptions-register__cell subscriptions-register__metric subscriptions-register__metric--left ${item.hasSessions ? '' : 'subscriptions-register__metric--empty'}" role="cell" data-label="${item.metricLabel}" data-total="${item.trainingsTotal}">
                <span class="subscriptions-register__stack">
                    <strong>${escapeHtml(item.metricValue)}</strong>
                </span>
            </div>
            <div class="subscriptions-register__cell subscriptions-register__date-cell" role="cell" data-label="Срок">
                <span class="${item.endsSoon ? 'subscriptions-register__date subscriptions-register__date--warning' : 'subscriptions-register__date'}">
                    ${escapeHtml(item.dateText)}
                </span>
            </div>
            <div class="subscriptions-register__cell subscriptions-register__status-cell" role="cell" data-label="Статус">
                <span class="card__status ${item.status.className}">${item.status.label}</span>
            </div>
            <div class="subscriptions-register__cell subscriptions-register__actions" role="cell" data-label="Действие">
                <button class="button button--secondary button--sm" type="button" data-action="edit-subscription" data-client-id="${item.client.id}">
                    ${actionText}
                </button>
            </div>
        </div>
    `;
}

function getSubscriptionViewModel(client) {
    const status = clientStore.getClientSubscriptionStatus(client);
    const trainingsLeft = getPackageRemainingSessions(client) || 0;
    const trainingsTotal = getPackageTotalSessions(client) || 0;
    const endDate = getPackageEndDate(client);
    const hasDate = packageHasDateLimit(client);
    const hasSessions = packageHasSessionLimit(client);
    const endsSoon = hasDate && isDateEndingSoon(endDate);

    return {
        client,
        status,
        trainingsLeft,
        trainingsTotal,
        hasDate,
        hasSessions,
        endDate,
        packageTypeLabel: getPackageTypeTitle(client.packageType),
        packageCaption: getPackageCaption(hasSessions, hasDate, trainingsTotal, endDate),
        metricLabel: hasSessions ? 'Осталось' : 'Занятия',
        metricValue: hasSessions ? `${trainingsLeft} из ${trainingsTotal}` : 'без лимита',
        dateText: getDateText(client, hasDate, endDate),
        endsSoon,
        priority: getPriority(status.status, endsSoon),
        endTime: getDateTime(endDate)
    };
}

function getPackageTypeTitle(type) {
    return type === 'period' ? 'Период' : 'Пакет тренировок';
}

function getPackageCaption(hasSessions, hasDate, totalSessions, endDate) {
    if (hasSessions && totalSessions) {
        return `${totalSessions} ${getTrainingWord(totalSessions)}`;
    }

    if (hasDate && endDate) {
        return `Действует до ${formatDate(endDate)}`;
    }

    return 'Без лимита занятий';
}

function getDateText(client, hasDate, endDate) {
    if (hasDate && endDate) {
        return `${client.packageType === 'period' ? 'Действует до' : 'до'} ${formatDate(endDate)}`;
    }

    return 'Без срока';
}

function getPriority(status, endsSoon) {
    if (status === 'expired' || status === 'no_sessions' || status === 'none') {
        return 'ended';
    }

    if (status === 'ending' || endsSoon) {
        return 'ending';
    }

    return 'active';
}

function sortSubscriptions(first, second) {
    const priorityOrder = {
        ended: 0,
        ending: 1,
        active: 2
    };

    return priorityOrder[first.priority] - priorityOrder[second.priority]
        || first.endTime - second.endTime
        || first.trainingsLeft - second.trainingsLeft
        || first.client.name.localeCompare(second.client.name, 'ru');
}

function handleSubscriptionActions(event) {
    const emptyFilterButton = event.target.closest('[data-subscription-empty-filter]');

    if (emptyFilterButton) {
        currentFilter = emptyFilterButton.dataset.subscriptionEmptyFilter;
        document.querySelectorAll('[data-subscription-filter]').forEach(button => {
            button.classList.toggle('button--filter--active', button.dataset.subscriptionFilter === currentFilter);
        });
        updateSubscriptionsList();
        return;
    }

    const button = event.target.closest('[data-action="edit-subscription"]');

    if (!button) {
        return;
    }

    const clientId = Number(button.dataset.clientId);
    const modalEvent = new CustomEvent('open-modal', {
        detail: {
            type: 'renew-subscription',
            clientId
        }
    });

    document.dispatchEvent(modalEvent);
}

function isDateEndingSoon(dateStr) {
    const endTime = getDateTime(dateStr);

    if (!Number.isFinite(endTime)) {
        return false;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffDays = Math.ceil((endTime - today.getTime()) / 86400000);
    return diffDays >= 0 && diffDays <= ENDING_SOON_DAYS;
}

function getDateTime(dateStr) {
    const [year, month, day] = String(dateStr).split('-').map(Number);

    if (!year || !month || !day) {
        return Number.POSITIVE_INFINITY;
    }

    return new Date(year, month - 1, day).getTime();
}

function formatDate(dateStr) {
    const [year, month, day] = String(dateStr).split('-');

    if (!year || !month || !day) {
        return 'Не указана';
    }

    return `${day}.${month}.${year}`;
}

function getTrainingWord(count) {
    const mod10 = count % 10;
    const mod100 = count % 100;

    if (mod10 === 1 && mod100 !== 11) {
        return 'тренировка';
    }

    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return 'тренировки';
    }

    return 'тренировок';
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return String(text).replace(/[&<>"']/g, m => map[m]);
}
