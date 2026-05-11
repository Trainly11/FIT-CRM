/**
 * pages/clientProfile.js
 * ================================
 * Отдельный экран клиента.
 */

import * as clientStore from '../storage/clientStore.js';

export function renderClientProfile(clientId) {
    const root = document.getElementById('client-profile-root');
    const client = clientStore.getClientById(Number(clientId));

    if (!root) {
        return;
    }

    if (!client) {
        root.innerHTML = `
            <div class="empty-state">
                <p class="empty-state__text">Клиент не найден</p>
                <button class="button button--secondary" type="button" data-client-profile-back>
                    Вернуться к клиентам
                </button>
            </div>
        `;
        bindProfileActions(root);
        return;
    }

    const status = clientStore.getClientSubscriptionStatus(client);

    root.innerHTML = `
        <div class="client-profile">
            <div class="client-profile__hero">
                <div class="client-profile__title-group">
                    <button class="button button--secondary button--sm" type="button" data-client-profile-back>
                        Назад
                    </button>
                    <div>
                        <p class="client-profile__eyebrow">Карточка клиента</p>
                        <h2 class="client-profile__name">${escapeHtml(client.name)}</h2>
                    </div>
                </div>
                <span class="card__status ${status.className}">${status.label}</span>
            </div>

            <div class="client-profile__grid">
                <section class="client-profile__panel client-profile__panel--main">
                    <h3 class="client-profile__section-title">Профиль</h3>
                    <div class="client-profile__fields">
                        ${createField('Цель', formatGoal(client.goal))}
                        ${createField('Телефон', client.phone || 'Не указан')}
                        ${createField('Заметки', client.notes || 'Нет заметок', true)}
                    </div>
                </section>

                <section class="client-profile__panel">
                    <h3 class="client-profile__section-title">Абонемент</h3>
                    <div class="client-profile__metrics">
                        ${createMetric('Осталось', client.trainingsLeft)}
                        ${createMetric('Всего', client.trainingsTotal)}
                    </div>
                    <div class="client-profile__fields">
                        ${createField('Дата окончания', formatDate(client.subscriptionEnd))}
                        ${createField('Статус', status.label)}
                    </div>
                </section>
            </div>

            <div class="client-profile__sections">
                ${createPlaceholderSection('Программа тренировок', 'Здесь позже появится план тренировок клиента.')}
                ${createPlaceholderSection('Прогресс', 'Здесь позже появятся замеры и динамика результатов.')}
                ${createPlaceholderSection('История тренировок', 'Здесь позже появится история занятий клиента.')}
            </div>
        </div>
    `;

    bindProfileActions(root);
}

function bindProfileActions(root) {
    root.querySelectorAll('[data-client-profile-back]').forEach(button => {
        button.addEventListener('click', () => {
            window.location.hash = '#clients';
        });
    });
}

function createField(label, value, isLong = false) {
    return `
        <div class="${isLong ? 'client-profile__field client-profile__field--long' : 'client-profile__field'}">
            <span class="client-profile__label">${label}</span>
            <span class="client-profile__value">${escapeHtml(value)}</span>
        </div>
    `;
}

function createMetric(label, value) {
    return `
        <div class="client-profile__metric">
            <span class="client-profile__metric-value">${escapeHtml(value)}</span>
            <span class="client-profile__metric-label">${label}</span>
        </div>
    `;
}

function createPlaceholderSection(title, text) {
    return `
        <section class="client-profile__panel client-profile__placeholder">
            <h3 class="client-profile__section-title">${title}</h3>
            <p>${text}</p>
        </section>
    `;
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

    if (!year || !month || !day) {
        return 'Не указана';
    }

    return `${day}.${month}.${year}`;
}

function escapeHtml(value) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return String(value).replace(/[&<>"']/g, m => map[m]);
}
