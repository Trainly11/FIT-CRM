/**
 * components/clientCard.js
 * ================================
 * Компонент карточки клиента.
 */

import { getClientSubscriptionStatus } from '../storage/clientStore.js';
import {
    getPackageEndDate,
    getPackageProgress,
    getPackageRemainingSessions,
    getPackageTotalSessions,
    packageHasDateLimit,
    packageHasSessionLimit
} from '../utils/packageUtils.js';
import { createIcon } from '../utils/uiIcons.js';

export function createClientCard(client, options = {}) {
    const progress = getPackageProgress(client);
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
                <div class="card__info-row">
                    <span class="card__info-icon">${createIcon('target')}</span>
                    <div class="card__info-copy">
                        <span class="card__label">Цель</span>
                        <span class="card__value">${escapeHtml(formatGoal(client.goal))}</span>
                    </div>
                </div>

                ${createPackagePreview(client)}

                ${progress ? `
                    <div class="card__progress">
                        <div class="card__progress-bar" style="width: ${progress.percent}%;"></div>
                    </div>
                ` : ''}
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
            ${createIcon('edit')}<span>Изменить</span>
        </button>
        <button class="button button--secondary" data-action="archive-client" data-client-id="${client.id}">
            ${createIcon('archive')}<span>В архив</span>
        </button>
        <button class="button button--danger" data-action="delete-client" data-client-id="${client.id}">
            ${createIcon('trash')}<span>Удалить</span>
        </button>
    `;
}

function createArchivedActions(client) {
    return `
        <button class="button button--primary" data-action="unarchive-client" data-client-id="${client.id}">
            ${createIcon('archive')}<span>Вернуть</span>
        </button>
        <button class="button button--secondary" data-action="edit-client" data-client-id="${client.id}">
            ${createIcon('edit')}<span>Изменить</span>
        </button>
        <button class="button button--danger" data-action="delete-client" data-client-id="${client.id}">
            ${createIcon('trash')}<span>Удалить</span>
        </button>
    `;
}

function createPackagePreview(client) {
    const hasSessions = packageHasSessionLimit(client);
    const hasDate = packageHasDateLimit(client);
    const totalSessions = getPackageTotalSessions(client);
    const remainingSessions = getPackageRemainingSessions(client);
    const endDate = getPackageEndDate(client);
    const hasSessionValue = hasSessions && totalSessions;
    const hasDateValue = hasDate && endDate;
    const mainText = hasSessionValue
        ? `${totalSessions} ${getTrainingWord(totalSessions)}`
        : hasDateValue ? 'Период' : 'Пакет не указан';
    const metaItems = [];

    if (hasSessionValue) {
        metaItems.push(`осталось ${remainingSessions ?? 0}`);
    }

    if (hasDateValue) {
        metaItems.push(`до ${formatDate(endDate)}`);
    } else if (hasSessionValue) {
        metaItems.push('без срока');
    }

    return `
        <div class="card__package-summary">
            <div class="card__package-main">
                <span class="card__info-icon">${createIcon('package')}</span>
                <div class="card__info-copy">
                    <span class="card__label">Пакет</span>
                    <span class="card__value">${escapeHtml(mainText)}</span>
                </div>
            </div>
            ${metaItems.length > 0 ? `<div class="card__package-meta">
                ${metaItems.map(item => `<span>${escapeHtml(item)}</span>`).join('')}
            </div>` : ''}
        </div>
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
    return goals[goal] || goal || 'Не указана';
}

function formatDate(dateStr) {
    const [year, month, day] = String(dateStr).split('-');
    return year && month && day ? `${day}.${month}.${year}` : 'Не указано';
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
