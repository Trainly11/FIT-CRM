/**
 * utils/events.js
 * ================================
 * Управление событиями приложения.
 * Централизованная обработка всех событий через event delegation и custom events.
 * 
 * Экспортируемые функции:
 * - initEventListeners()
 */

import * as dashboard from '../pages/dashboard.js';
import * as clients from '../pages/clients.js';
import * as calendar from '../pages/calendar.js';
import * as trainings from '../pages/trainings.js';
import * as subscriptions from '../pages/subscriptions.js';
import * as reminders from '../pages/reminders.js';
import * as settings from '../pages/settings.js';
import { crmApi } from '../api/index.js';
import * as trainingStore from '../storage/trainingStore.js';
import * as validation from './validation.js';
import { updateMobileNotificationsBadge } from './mobileNotifications.js';
import { getTodayDate } from './helpers.js';
import { getFriendlyErrorMessage } from './messages.js';
import {
    getPackageEndDate,
    getPackageNotes,
    getPackagePrice,
    getPackageRemainingSessions,
    getPackageStartDate,
    getPackageTitle,
    getPackageTotalSessions,
    normalizePackageFormData,
    normalizePackageType,
    packageHasDateLimit,
    packageHasSessionLimit,
    validatePackageData
} from './packageUtils.js';

let lockedScrollY = 0;
let modalTouchStartY = 0;

// Инициализировать все обработчики событий
export function initEventListeners() {
    // Пользовательское событие: навигация между страницами
    document.addEventListener('navigate-page', (e) => {
        const { page } = e.detail;
        const navigation = import('../utils/navigation.js');
        navigation.then(nav => nav.navigateToPage(page));
    });

    // Пользовательское событие: данные изменились (обновить Dashboard и другие страницы)
    document.addEventListener('data-changed', () => {
        dashboard.updateDashboard();
        clients.updateClients();
        calendar.updateCalendar();
        trainings.updateTrainings();
        subscriptions.updateSubscriptions();
        reminders.updateReminders();
        settings.updateSettings();
        updateMobileNotificationsBadge();
    });

    // Пользовательское событие: открыть модальное окно
    document.addEventListener('open-modal', (e) => {
        const { type, clientId } = e.detail;
        handleModalOpen(type, clientId);
    });
}

// Обработчик открытия модальных окон
async function handleModalOpen(type, clientId = null) {
    if (type === 'add-client') {
        await openClientModal();
    } else if (type === 'edit-client') {
        await openClientModal(clientId);
    } else if (type === 'renew-subscription') {
        await openRenewSubscriptionModal(clientId);
    } else if (type === 'add-training') {
        await openTrainingModal();
    } else {
        console.warn(`Неизвестный тип модального окна: ${type}`);
    }
}

// Диспатчить пользовательское событие
export function dispatchEvent(eventName, detail = {}) {
    const event = new CustomEvent(eventName, { detail });
    document.dispatchEvent(event);
}

async function openClientModal(clientId = null) {
    const isEditing = clientId !== null;
    let client = null;

    try {
        client = isEditing ? await crmApi.getClientById(clientId) : null;
    } catch (error) {
        console.error('openClientModal failed:', error);
        alert(getFriendlyErrorMessage(error, 'Не удалось загрузить клиента.'));
        return;
    }

    if (isEditing && !client) {
        alert('Клиент не найден');
        return;
    }

    renderModal(`
        <div class="modal-overlay modal-overlay--active" data-modal-overlay>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="client-modal-title">
                <div class="modal__header">
                    <h3 class="modal__title" id="client-modal-title">${isEditing ? 'Изменить клиента' : 'Добавить клиента'}</h3>
                    <button class="modal__close" type="button" data-modal-close aria-label="Закрыть">×</button>
                </div>

                <form class="form" id="client-form">
                    <div class="modal__body">
                        <div class="form__section">
                            <div class="form__group">
                                <label class="form__label form__label--required" for="client-name">Имя</label>
                                <input class="input-field" id="client-name" name="name" type="text" value="${escapeHtml(client?.name || '')}" required>
                            </div>

                            <div class="form__group">
                                <span class="form__label form__label--required" id="client-goal-label">Цель</span>
                                <div class="choice-chips" role="radiogroup" aria-labelledby="client-goal-label">
                                    <label class="choice-chip">
                                        <input class="choice-chip__input" type="radio" name="goal" value="weight loss" ${isGoalChecked('weight loss', client?.goal, true)} required>
                                        <span class="choice-chip__label">Снижение веса</span>
                                    </label>
                                    <label class="choice-chip">
                                        <input class="choice-chip__input" type="radio" name="goal" value="muscle gain" ${isGoalChecked('muscle gain', client?.goal)}>
                                        <span class="choice-chip__label">Набор мышц</span>
                                    </label>
                                    <label class="choice-chip">
                                        <input class="choice-chip__input" type="radio" name="goal" value="general health" ${isGoalChecked('general health', client?.goal)}>
                                        <span class="choice-chip__label">Здоровье</span>
                                    </label>
                                </div>
                            </div>

                            <div class="form__group">
                                <label class="form__label" for="client-phone">Телефон</label>
                                <input class="input-field" id="client-phone" name="phone" type="tel" value="${escapeHtml(client?.phone || '')}">
                            </div>
                        </div>

                        ${createPackageFields(client, 'client-package')}

                        <div class="form__group">
                            <label class="form__label" for="client-notes">Заметки</label>
                            <textarea class="input-field" id="client-notes" name="notes" maxlength="500">${escapeHtml(client?.notes || '')}</textarea>
                        </div>

                        <div class="form__error" id="client-form-error" hidden></div>
                    </div>

                    <div class="modal__footer">
                        <button class="button button--secondary" type="button" data-modal-close>Отмена</button>
                        <button class="button button--primary" type="submit">${isEditing ? 'Сохранить' : 'Добавить клиента'}</button>
                    </div>
                </form>
            </div>
        </div>
    `);

    const clientForm = document.getElementById('client-form');
    setupPackageTypeFields(clientForm);
    clientForm.addEventListener('submit', (e) => {
        e.preventDefault();
        saveClientForm(e.currentTarget, clientId);
    });
}

async function openRenewSubscriptionModal(clientId) {
    let client = null;

    try {
        client = await crmApi.getClientById(clientId);
    } catch (error) {
        console.error('openRenewSubscriptionModal failed:', error);
        alert(getFriendlyErrorMessage(error, 'Не удалось загрузить клиента.'));
        return;
    }

    if (!client) {
        alert('Клиент не найден');
        return;
    }

    renderModal(`
        <div class="modal-overlay modal-overlay--active" data-modal-overlay>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="subscription-modal-title">
                <div class="modal__header">
                    <h3 class="modal__title" id="subscription-modal-title">Продлить пакет</h3>
                    <button class="modal__close" type="button" data-modal-close aria-label="Закрыть">×</button>
                </div>

                <form class="form" id="subscription-form">
                    <div class="modal__body">
                        ${createPackageFields(client, 'subscription')}

                        <div class="form__error" id="subscription-form-error" hidden></div>
                    </div>

                    <div class="modal__footer">
                        <button class="button button--secondary" type="button" data-modal-close>Отмена</button>
                        <button class="button button--primary" type="submit">Сохранить пакет</button>
                    </div>
                </form>
            </div>
        </div>
    `);

    const subscriptionForm = document.getElementById('subscription-form');
    setupPackageTypeFields(subscriptionForm);
    subscriptionForm.addEventListener('submit', (e) => {
        e.preventDefault();
        saveSubscriptionForm(e.currentTarget, clientId);
    });
}

async function openTrainingModal() {
    let clientsList = [];

    try {
        clientsList = await crmApi.getClients();
    } catch (error) {
        console.error('openTrainingModal failed:', error);
        alert(getFriendlyErrorMessage(error, 'Не удалось загрузить клиентов.'));
        return;
    }

    if (clientsList.length === 0) {
        alert('Сначала добавьте клиента, затем создайте тренировку');
        return;
    }

    const today = getTodayDate();

    renderModal(`
        <div class="modal-overlay modal-overlay--active" data-modal-overlay>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="training-modal-title">
                <div class="modal__header">
                    <h3 class="modal__title" id="training-modal-title">Добавить тренировку</h3>
                    <button class="modal__close" type="button" data-modal-close aria-label="Закрыть">×</button>
                </div>

                <form class="form" id="training-form">
                    <div class="modal__body">
                        <div class="form__section">
                            <div class="form__group">
                                <label class="form__label form__label--required" for="training-client">Клиент</label>
                                <select class="input-field" id="training-client" name="clientId" required>
                                    ${clientsList.map(client => `
                                        <option value="${client.id}">${escapeHtml(client.name)}</option>
                                    `).join('')}
                                </select>
                            </div>

                            <div class="form__section form__section--columns">
                                <div class="form__group">
                                    <label class="form__label form__label--required" for="training-date">Дата</label>
                                    <input class="input-field" id="training-date" name="date" type="date" value="${today}" required>
                                </div>

                                <div class="form__group">
                                    <label class="form__label form__label--required" for="training-time">Время</label>
                                    <input class="input-field" id="training-time" name="time" type="time" value="18:00" required>
                                </div>
                            </div>

                            <div class="form__group">
                                <span class="form__label form__label--required" id="training-type-label">Тип</span>
                                <div class="choice-chips" role="radiogroup" aria-labelledby="training-type-label">
                                    <label class="choice-chip">
                                        <input class="choice-chip__input" type="radio" name="type" value="cardio" checked required>
                                        <span class="choice-chip__label">Кардио</span>
                                    </label>
                                    <label class="choice-chip">
                                        <input class="choice-chip__input" type="radio" name="type" value="strength">
                                        <span class="choice-chip__label">Силовая</span>
                                    </label>
                                    <label class="choice-chip">
                                        <input class="choice-chip__input" type="radio" name="type" value="yoga">
                                        <span class="choice-chip__label">Йога</span>
                                    </label>
                                    <label class="choice-chip">
                                        <input class="choice-chip__input" type="radio" name="type" value="other">
                                        <span class="choice-chip__label">Другое</span>
                                    </label>
                                </div>
                            </div>

                            <div class="form__group">
                                <label class="form__label" for="training-notes">Заметки</label>
                                <textarea class="input-field" id="training-notes" name="notes" maxlength="500"></textarea>
                            </div>
                        </div>

                        <div class="form__error" id="training-form-error" hidden></div>
                    </div>

                    <div class="modal__footer">
                        <button class="button button--secondary" type="button" data-modal-close>Отмена</button>
                        <button class="button button--primary" type="submit">Добавить тренировку</button>
                    </div>
                </form>
            </div>
        </div>
    `);

    document.getElementById('training-form').addEventListener('submit', (e) => {
        e.preventDefault();
        saveTrainingForm(e.currentTarget);
    });
}

function createPackageFields(client = {}, idPrefix = 'package') {
    const type = normalizePackageType(client?.packageType);
    const totalSessions = getPackageTotalSessions(client) ?? 10;
    const remainingSessions = getPackageRemainingSessions(client) ?? totalSessions;
    const startDate = getPackageStartDate(client);
    const endDate = getPackageEndDate(client);
    const price = getPackagePrice(client);
    const title = getPackageTitle(client) === 'Пакет' ? 'Персональные тренировки' : getPackageTitle(client);
    const notes = getPackageNotes(client);

    return `
        <div class="form__section" data-package-fields>
            <div class="form__group">
                <label class="form__label form__label--required" for="${idPrefix}-type">Тип пакета</label>
                <select class="input-field" id="${idPrefix}-type" name="packageType" data-package-type required>
                    <option value="sessions" ${type === 'sessions' ? 'selected' : ''}>Пакет тренировок</option>
                    <option value="period" ${type === 'period' ? 'selected' : ''}>Период</option>
                    <option value="sessions_period" ${type === 'sessions_period' ? 'selected' : ''}>Пакет + срок</option>
                </select>
            </div>

            <div class="form__group">
                <label class="form__label" for="${idPrefix}-title">Название пакета</label>
                <input class="input-field" id="${idPrefix}-title" name="packageTitle" type="text" value="${escapeHtml(title)}" placeholder="Например, персональные тренировки">
            </div>

            <div class="form__section form__section--columns" data-package-session-fields>
                <div class="form__group">
                    <label class="form__label" for="${idPrefix}-total">Количество тренировок</label>
                    <input class="input-field" id="${idPrefix}-total" name="totalSessions" type="number" min="1" step="1" value="${totalSessions ?? ''}">
                </div>

                <div class="form__group">
                    <label class="form__label" for="${idPrefix}-remaining">Осталось тренировок</label>
                    <input class="input-field" id="${idPrefix}-remaining" name="remainingSessions" type="number" min="0" step="1" value="${remainingSessions ?? ''}">
                </div>
            </div>

            <div class="form__section form__section--columns">
                <div class="form__group">
                    <label class="form__label" for="${idPrefix}-start">Дата начала</label>
                    <input class="input-field" id="${idPrefix}-start" name="packageStartDate" type="date" value="${escapeHtml(startDate || '')}">
                </div>

                <div class="form__group" data-package-end-field>
                    <label class="form__label" for="${idPrefix}-end">Дата окончания</label>
                    <input class="input-field" id="${idPrefix}-end" name="packageEndDate" type="date" value="${escapeHtml(endDate || '')}">
                </div>
            </div>

            <div class="form__section form__section--columns">
                <div class="form__group">
                    <label class="form__label" for="${idPrefix}-price">Цена</label>
                    <input class="input-field" id="${idPrefix}-price" name="packagePrice" type="number" min="0" step="0.01" value="${price ?? ''}">
                </div>

                <div class="form__group">
                    <label class="form__label" for="${idPrefix}-notes">Заметки по пакету</label>
                    <input class="input-field" id="${idPrefix}-notes" name="packageNotes" type="text" value="${escapeHtml(notes)}">
                </div>
            </div>
        </div>
    `;
}

function setupPackageTypeFields(form) {
    const typeSelect = form.querySelector('[data-package-type]');

    if (!typeSelect) {
        return;
    }

    const updateVisibility = () => {
        const type = normalizePackageType(typeSelect.value);
        const sessionFields = form.querySelector('[data-package-session-fields]');
        const totalInput = form.querySelector('[name="totalSessions"]');
        const remainingInput = form.querySelector('[name="remainingSessions"]');
        const endInput = form.querySelector('[name="packageEndDate"]');
        const sessionRequired = packageHasSessionLimit(type);
        const endRequired = packageHasDateLimit(type);

        if (sessionFields) {
            sessionFields.hidden = !sessionRequired;
        }

        if (totalInput) {
            totalInput.required = sessionRequired;
        }

        if (remainingInput) {
            remainingInput.required = sessionRequired;
        }

        if (endInput) {
            endInput.required = endRequired;
            endInput.closest('.form__group')?.querySelector('.form__label')?.classList.toggle('form__label--required', endRequired);
        }
    };

    typeSelect.addEventListener('change', updateVisibility);
    updateVisibility();
}

function readPackageFormData(form) {
    const formData = new FormData(form);
    return normalizePackageFormData({
        packageType: formData.get('packageType'),
        packageTitle: formData.get('packageTitle'),
        totalSessions: formData.get('totalSessions'),
        remainingSessions: formData.get('remainingSessions'),
        packageStartDate: formData.get('packageStartDate'),
        packageEndDate: formData.get('packageEndDate'),
        packagePrice: formData.get('packagePrice'),
        packageNotes: formData.get('packageNotes')
    });
}

async function saveSubscriptionForm(form, clientId) {
    const packageData = readPackageFormData(form);
    const result = validatePackageData(packageData);

    if (!result.valid) {
        showFormError('subscription-form-error', result.errors.join('. '));
        return;
    }

    try {
        await crmApi.updateClient(clientId, packageData);

        closeModal();
        dispatchEvent('data-changed');
    } catch (error) {
        console.error('saveSubscriptionForm failed:', error);
        showFormError('subscription-form-error', getFriendlyErrorMessage(error, 'Не удалось сохранить пакет.'));
    }
}

async function saveClientForm(form, clientId = null) {
    const formData = new FormData(form);
    const clientData = {
        name: formData.get('name'),
        goal: formData.get('goal'),
        phone: formData.get('phone').trim(),
        notes: formData.get('notes').trim(),
        ...readPackageFormData(form)
    };

    const result = validation.validateClientData(clientData);
    if (!result.valid) {
        showFormError('client-form-error', result.errors.join('. '));
        return;
    }

    try {
        if (clientId !== null) {
            await crmApi.updateClient(clientId, clientData);
        } else {
            await crmApi.createClient(clientData);
        }

        closeModal();
        dispatchEvent('data-changed');
    } catch (error) {
        console.error('saveClientForm failed:', error);
        showFormError('client-form-error', getFriendlyErrorMessage(error, 'Не удалось сохранить клиента.'));
    }
}

function saveTrainingForm(form) {
    const formData = new FormData(form);
    const trainingData = {
        clientId: Number(formData.get('clientId')),
        date: formData.get('date'),
        time: formData.get('time'),
        type: formData.get('type'),
        notes: formData.get('notes').trim()
    };

    const result = validation.validateTrainingData(trainingData);
    if (!result.valid) {
        showFormError('training-form-error', result.errors.join('. '));
        return;
    }

    try {
        trainingStore.addTraining(trainingData);
        closeModal();
        dispatchEvent('data-changed');
    } catch (error) {
        console.error('saveTrainingForm failed:', error);
        showFormError('training-form-error', getFriendlyErrorMessage(error, 'Не удалось создать тренировку.'));
    }
}

function renderModal(html) {
    const modalContainer = document.getElementById('modal-container');
    modalContainer.innerHTML = html;
    lockPageScroll();

    modalContainer.addEventListener('click', handleModalClick);
    modalContainer.addEventListener('touchstart', handleModalTouchStart, { passive: true });
    modalContainer.addEventListener('touchmove', handleModalTouchMove, { passive: false });
    document.addEventListener('keydown', handleModalKeydown);
}

function handleModalClick(e) {
    if (e.target.matches('[data-modal-close]') || e.target.matches('[data-modal-overlay]')) {
        closeModal();
    }
}

function handleModalKeydown(e) {
    if (e.key === 'Escape') {
        closeModal();
    }
}

function closeModal() {
    const modalContainer = document.getElementById('modal-container');
    modalContainer.removeEventListener('click', handleModalClick);
    modalContainer.removeEventListener('touchstart', handleModalTouchStart);
    modalContainer.removeEventListener('touchmove', handleModalTouchMove);
    document.removeEventListener('keydown', handleModalKeydown);
    modalContainer.innerHTML = '';
    unlockPageScroll();
}

function handleModalTouchStart(e) {
    modalTouchStartY = e.touches[0]?.clientY || 0;
}

function handleModalTouchMove(e) {
    const modalBody = e.target.closest('.modal__body');

    if (!modalBody) {
        e.preventDefault();
        return;
    }

    const currentY = e.touches[0]?.clientY || 0;
    const deltaY = currentY - modalTouchStartY;
    const isAtTop = modalBody.scrollTop <= 0;
    const isAtBottom = Math.ceil(modalBody.scrollTop + modalBody.clientHeight) >= modalBody.scrollHeight;

    if ((isAtTop && deltaY > 0) || (isAtBottom && deltaY < 0)) {
        e.preventDefault();
    }
}

function lockPageScroll() {
    if (document.body.classList.contains('modal-open')) {
        return;
    }

    const scrollContainer = document.querySelector('.main-content');
    lockedScrollY = scrollContainer?.scrollTop || window.scrollY || document.documentElement.scrollTop || 0;
    document.body.classList.add('modal-open');
}

function unlockPageScroll() {
    if (!document.body.classList.contains('modal-open')) {
        return;
    }

    document.body.classList.remove('modal-open');
    const scrollContainer = document.querySelector('.main-content');

    if (scrollContainer) {
        scrollContainer.scrollTop = lockedScrollY;
    } else {
        window.scrollTo(0, lockedScrollY);
    }

    lockedScrollY = 0;
}

function showFormError(elementId, message) {
    const errorElement = document.getElementById(elementId);
    errorElement.textContent = message;
    errorElement.hidden = false;
}

function isGoalChecked(value, selectedValue = '', isDefault = false) {
    if (selectedValue) {
        return value === selectedValue ? 'checked' : '';
    }

    return isDefault ? 'checked' : '';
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
