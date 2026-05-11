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
import * as trainings from '../pages/trainings.js';
import * as clientStore from '../storage/clientStore.js';
import * as trainingStore from '../storage/trainingStore.js';
import * as validation from './validation.js';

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
        trainings.updateTrainings();
    });

    // Пользовательское событие: открыть модальное окно
    document.addEventListener('open-modal', (e) => {
        const { type, clientId } = e.detail;
        handleModalOpen(type, clientId);
    });

    console.log('Event listeners initialized');
}

// Обработчик открытия модальных окон
function handleModalOpen(type, clientId = null) {
    if (type === 'add-client') {
        openClientModal();
    } else if (type === 'edit-client') {
        openClientModal(clientId);
    } else if (type === 'add-training') {
        openTrainingModal();
    } else {
        console.warn(`Unknown modal type: ${type}`);
    }
}

// Диспатчить пользовательское событие
export function dispatchEvent(eventName, detail = {}) {
    const event = new CustomEvent(eventName, { detail });
    document.dispatchEvent(event);
}

function openClientModal(clientId = null) {
    const isEditing = clientId !== null;
    const client = isEditing ? clientStore.getClientById(clientId) : null;

    if (isEditing && !client) {
        alert('Client not found');
        return;
    }

    renderModal(`
        <div class="modal-overlay modal-overlay--active" data-modal-overlay>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="client-modal-title">
                <div class="modal__header">
                    <h3 class="modal__title" id="client-modal-title">${isEditing ? 'Edit Client' : 'Add Client'}</h3>
                    <button class="modal__close" type="button" data-modal-close aria-label="Close">×</button>
                </div>

                <form class="form" id="client-form">
                    <div class="modal__body">
                        <div class="form__section">
                            <div class="form__group">
                                <label class="form__label form__label--required" for="client-name">Name</label>
                                <input class="input-field" id="client-name" name="name" type="text" value="${escapeHtml(client?.name || '')}" required>
                            </div>

                            <div class="form__group">
                                <label class="form__label form__label--required" for="client-goal">Goal</label>
                                <select class="input-field" id="client-goal" name="goal" required>
                                    ${createOption('weight loss', 'Weight Loss', client?.goal)}
                                    ${createOption('muscle gain', 'Muscle Gain', client?.goal)}
                                    ${createOption('general health', 'General Health', client?.goal)}
                                </select>
                            </div>

                            <div class="form__group">
                                <label class="form__label form__label--required" for="client-subscription-end">Subscription ends</label>
                                <input class="input-field" id="client-subscription-end" name="subscriptionEnd" type="date" value="${escapeHtml(client?.subscriptionEnd || '')}" required>
                            </div>
                        </div>

                        <div class="form__section form__section--columns">
                            <div class="form__group">
                                <label class="form__label form__label--required" for="client-trainings-total">Trainings total</label>
                                <input class="input-field" id="client-trainings-total" name="trainingsTotal" type="number" min="1" step="1" value="${client?.trainingsTotal ?? 10}" required>
                            </div>

                            <div class="form__group">
                                <label class="form__label" for="client-trainings-left">Trainings left</label>
                                <input class="input-field" id="client-trainings-left" name="trainingsLeft" type="number" min="0" step="1" value="${client?.trainingsLeft ?? 10}">
                            </div>
                        </div>

                        <div class="form__error" id="client-form-error" hidden></div>
                    </div>

                    <div class="modal__footer">
                        <button class="button button--secondary" type="button" data-modal-close>Cancel</button>
                        <button class="button button--primary" type="submit">${isEditing ? 'Save Changes' : 'Add Client'}</button>
                    </div>
                </form>
            </div>
        </div>
    `);

    document.getElementById('client-form').addEventListener('submit', (e) => {
        e.preventDefault();
        saveClientForm(e.currentTarget, clientId);
    });
}

function openTrainingModal() {
    const clientsList = clientStore.getAllClients();

    if (clientsList.length === 0) {
        alert('Add a client before creating a training');
        return;
    }

    const today = new Date().toISOString().split('T')[0];

    renderModal(`
        <div class="modal-overlay modal-overlay--active" data-modal-overlay>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="training-modal-title">
                <div class="modal__header">
                    <h3 class="modal__title" id="training-modal-title">Add Training</h3>
                    <button class="modal__close" type="button" data-modal-close aria-label="Close">×</button>
                </div>

                <form class="form" id="training-form">
                    <div class="modal__body">
                        <div class="form__section">
                            <div class="form__group">
                                <label class="form__label form__label--required" for="training-client">Client</label>
                                <select class="input-field" id="training-client" name="clientId" required>
                                    ${clientsList.map(client => `
                                        <option value="${client.id}">${escapeHtml(client.name)}</option>
                                    `).join('')}
                                </select>
                            </div>

                            <div class="form__section form__section--columns">
                                <div class="form__group">
                                    <label class="form__label form__label--required" for="training-date">Date</label>
                                    <input class="input-field" id="training-date" name="date" type="date" value="${today}" required>
                                </div>

                                <div class="form__group">
                                    <label class="form__label form__label--required" for="training-time">Time</label>
                                    <input class="input-field" id="training-time" name="time" type="time" value="18:00" required>
                                </div>
                            </div>

                            <div class="form__group">
                                <label class="form__label form__label--required" for="training-type">Type</label>
                                <select class="input-field" id="training-type" name="type" required>
                                    ${createOption('cardio', 'Cardio')}
                                    ${createOption('strength', 'Strength')}
                                    ${createOption('yoga', 'Yoga')}
                                    ${createOption('other', 'Other')}
                                </select>
                            </div>

                            <div class="form__group">
                                <label class="form__label" for="training-notes">Notes</label>
                                <textarea class="input-field" id="training-notes" name="notes" maxlength="500"></textarea>
                            </div>
                        </div>

                        <div class="form__error" id="training-form-error" hidden></div>
                    </div>

                    <div class="modal__footer">
                        <button class="button button--secondary" type="button" data-modal-close>Cancel</button>
                        <button class="button button--primary" type="submit">Add Training</button>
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

function saveClientForm(form, clientId = null) {
    const formData = new FormData(form);
    const clientData = {
        name: formData.get('name'),
        goal: formData.get('goal'),
        subscriptionEnd: formData.get('subscriptionEnd'),
        trainingsTotal: Number(formData.get('trainingsTotal')),
        trainingsLeft: Number(formData.get('trainingsLeft') || formData.get('trainingsTotal'))
    };

    const result = validation.validateClientData(clientData);
    if (!result.valid) {
        showFormError('client-form-error', result.errors.join('. '));
        return;
    }

    try {
        if (clientId !== null) {
            clientStore.updateClient(clientId, clientData);
        } else {
            clientStore.addClient(clientData);
        }

        closeModal();
        dispatchEvent('data-changed');
    } catch (error) {
        showFormError('client-form-error', error.message);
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
        showFormError('training-form-error', error.message);
    }
}

function renderModal(html) {
    const modalContainer = document.getElementById('modal-container');
    modalContainer.innerHTML = html;

    modalContainer.addEventListener('click', handleModalClick);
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
    document.removeEventListener('keydown', handleModalKeydown);
    modalContainer.innerHTML = '';
}

function showFormError(elementId, message) {
    const errorElement = document.getElementById(elementId);
    errorElement.textContent = message;
    errorElement.hidden = false;
}

function createOption(value, label, selectedValue = '') {
    const selected = value === selectedValue ? ' selected' : '';
    return `<option value="${value}"${selected}>${label}</option>`;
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
