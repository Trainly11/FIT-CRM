/**
 * components/clientCard.js
 * ================================
 * Компонент карточки клиента.
 */

import { getClientSubscriptionStatus } from '../storage/clientStore.js';

export function createClientCard(client, options = {}) {
    const progress = client.trainingsTotal > 0
        ? Math.round((client.trainingsLeft / client.trainingsTotal) * 100)
        : 0;
    const status = getClientSubscriptionStatus(client);
    const isArchived = Boolean(client.archivedAt) || options.view === 'archived';

    return `
        <div class="card card--client ${isArchived ? 'card--archived' : ''}" data-client-id="${client.id}">
            <div class="card__header">
                <h3 class="card__title">${escapeHtml(client.name)}</h3>
                <div class="card__status-group">
                    <span class="card__status ${status.className}">${status.label}</span>
                    ${isArchived ? '<span class="card__status card__status--archived">В архиве</span>' : ''}
                </div>
            </div>

            <div class="card__body">
                <div class="card__field">
                    <span class="card__label">Цель:</span>
                    <span class="card__value">${formatGoal(client.goal)}</span>
                </div>

                <div class="card__field">
                    <span class="card__label">Тренировок осталось:</span>
                    <span class="card__value">${client.trainingsLeft} из ${client.trainingsTotal}</span>
                </div>

                <div class="card__progress">
                    <div class="card__progress-bar" style="width: ${progress}%;"></div>
                </div>

                <div class="card__field">
                    <span class="card__label">Абонемент до:</span>
                    <span class="card__value">${formatDate(client.subscriptionEnd)}</span>
                </div>
            </div>

            <div class="card__footer">
                ${isArchived ? createArchivedActions(client) : createActiveActions(client)}
            </div>
        </div>
    `;
}

function createActiveActions(client) {
    return `
        <button class="button button--secondary" data-action="edit-client" data-client-id="${client.id}">
            Изменить
        </button>
        <button class="button button--secondary" data-action="archive-client" data-client-id="${client.id}">
            В архив
        </button>
        <button class="button button--danger" data-action="delete-client" data-client-id="${client.id}">
            Удалить
        </button>
    `;
}

function createArchivedActions(client) {
    return `
        <button class="button button--primary" data-action="unarchive-client" data-client-id="${client.id}">
            Вернуть
        </button>
        <button class="button button--secondary" data-action="edit-client" data-client-id="${client.id}">
            Изменить
        </button>
        <button class="button button--danger" data-action="delete-client" data-client-id="${client.id}">
            Удалить
        </button>
    `;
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

function formatGoal(goal) {
    const goals = {
        'weight loss': 'Снижение веса',
        'muscle gain': 'Набор мышц',
        'general health': 'Здоровье'
    };
    return goals[goal] || goal;
}

function formatDate(dateStr) {
    const [year, month, day] = String(dateStr).split('-');
    return `${day}.${month}.${year}`;
}
