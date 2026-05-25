/**
 * pages/trainings.js
 * ================================
 * Дневное представление расписания: тренировки на сегодня.
 */

import { createScheduledWorkoutCard } from '../components/scheduledWorkoutCard.js';
import { createEmptyState } from '../components/emptyState.js';
import { crmApi } from '../api/index.js';
import {
    deleteScheduledWorkoutWithConfirm,
    setScheduledWorkoutStatus,
    startScheduledWorkout
} from '../utils/scheduledWorkoutActions.js';
import { getTodayDate } from '../utils/helpers.js';
import { getFriendlyErrorMessage } from '../utils/messages.js';

let isTrainingsPageInitialized = false;
let formState = null;

export function renderTrainings() {
    const trainingsList = document.getElementById('trainings-list');
    const formRoot = document.getElementById('today-training-form-root');
    const addTrainingBtn = document.getElementById('add-training-btn');

    if (!trainingsList || !formRoot || !addTrainingBtn) {
        return;
    }

    if (!isTrainingsPageInitialized) {
        addTrainingBtn.addEventListener('click', () => {
            formState = { mode: 'add' };
            updateTrainings();
        });

        formRoot.addEventListener('submit', handleTodayTrainingFormSubmit);
        formRoot.addEventListener('click', handleTodayTrainingFormClick);
        formRoot.addEventListener('change', handleTodayTrainingFormChange);
        trainingsList.addEventListener('click', handleTodayTrainingActions);
        isTrainingsPageInitialized = true;
    }

    updateTrainings();
}

export async function updateTrainings() {
    const trainingsList = document.getElementById('trainings-list');
    const formRoot = document.getElementById('today-training-form-root');

    if (!trainingsList || !formRoot) {
        return;
    }

    try {
        formRoot.innerHTML = formState ? await createTodayTrainingForm() : '';
        trainingsList.innerHTML = await createTodayTrainingsList();
    } catch (error) {
        console.error('updateTrainings failed:', error);
        if (formState) {
            formRoot.innerHTML = '';
        }
        trainingsList.innerHTML = createInlineError(getFriendlyErrorMessage(error, 'Не удалось загрузить тренировки.'));
    }
}

async function handleTodayTrainingFormSubmit(event) {
    const form = event.target.closest('[data-today-training-form]');

    if (!form) {
        return;
    }

    event.preventDefault();

    if (form.dataset.submitting === 'true' || formState?.isSubmitting) {
        return;
    }

    const formData = new FormData(form);
    const workoutData = {
        clientId: Number(formData.get('clientId')),
        trainingDayId: Number(formData.get('trainingDayId')) || null,
        date: formData.get('date') || getTodayDate(),
        time: formData.get('time'),
        notes: formData.get('notes')
    };

    form.dataset.submitting = 'true';
    formState = { ...formState, isSubmitting: true };
    setTodayTrainingFormSubmitting(form, true);

    try {
        if (formState?.mode === 'edit') {
            await crmApi.updateScheduledWorkout(formState.workoutId, workoutData);
        } else {
            await crmApi.createScheduledWorkout(workoutData);
        }

        formState = null;
        updateTrainings();
        document.dispatchEvent(new CustomEvent('data-changed'));
    } catch (error) {
        formState = { ...formState, isSubmitting: false };
        form.dataset.submitting = 'false';
        setTodayTrainingFormSubmitting(form, false);
        console.error('saveTodayTraining failed:', error);
        const fallback = formState?.mode === 'edit'
            ? 'Не удалось сохранить тренировку.'
            : 'Не удалось создать тренировку.';
        showTodayTrainingFormError(getFriendlyErrorMessage(error, fallback));
    }
}

function handleTodayTrainingFormClick(event) {
    const cancelButton = event.target.closest('[data-today-training-form-cancel]');
    const addClientButton = event.target.closest('[data-today-training-add-client]');
    const openClientButton = event.target.closest('[data-today-training-open-client]');

    if (cancelButton) {
        formState = null;
        updateTrainings();
    }

    if (addClientButton) {
        document.dispatchEvent(new CustomEvent('open-modal', {
            detail: { type: 'add-client' }
        }));
    }

    if (openClientButton) {
        window.location.hash = `#client-${openClientButton.dataset.clientId}`;
    }
}

function handleTodayTrainingFormChange(event) {
    const clientSelect = event.target.closest('[data-today-training-client-select]');

    if (!clientSelect || !formState) {
        return;
    }

    formState.clientId = Number(clientSelect.value);
    updateTrainings();
}

async function handleTodayTrainingActions(event) {
    const actionButton = event.target.closest('[data-calendar-action]');
    const emptyAddButton = event.target.closest('[data-today-training-empty-add]');
    const emptyAddClientButton = event.target.closest('[data-today-training-empty-add-client]');

    if (emptyAddButton) {
        formState = { mode: 'add' };
        updateTrainings();
        scrollToTodayTrainingForm();
        return;
    }

    if (emptyAddClientButton) {
        document.dispatchEvent(new CustomEvent('open-modal', {
            detail: { type: 'add-client' }
        }));
        return;
    }

    if (!actionButton) {
        return;
    }

    const workoutId = Number(actionButton.dataset.workoutId);
    const action = actionButton.dataset.calendarAction;

    try {
        if (action === 'start') {
            await startScheduledWorkout(workoutId);
            return;
        }

        if (action === 'edit') {
            formState = { mode: 'edit', workoutId };
            updateTrainings();
            scrollToTodayTrainingForm();
            return;
        }

        if (action === 'cancel') {
            await setScheduledWorkoutStatus(workoutId, 'cancelled');
        }

        if (action === 'missed') {
            await setScheduledWorkoutStatus(workoutId, 'missed');
        }

        if (action === 'restore') {
            await setScheduledWorkoutStatus(workoutId, 'scheduled');
        }

        if (action === 'delete') {
            if (!await deleteScheduledWorkoutWithConfirm(workoutId)) {
                return;
            }
        }

        updateTrainings();
    } catch (error) {
        console.error('today training action failed:', error);
        alert(getFriendlyErrorMessage(error, 'Не удалось обновить тренировку.'));
    }
}

async function createTodayTrainingsList() {
    const today = getTodayDate();
    const workouts = (await crmApi.getScheduledWorkouts())
        .filter(workout => workout.date === today)
        .sort((first, second) => String(first.time).localeCompare(String(second.time)));

    if (workouts.length === 0) {
        return createEmptyState({
            title: 'Сегодня тренировок нет',
            description: 'Запланируйте тренировку в календаре или добавьте клиента, чтобы начать работу.',
            marker: '📅',
            primary: {
                label: 'Назначить тренировку',
                attrs: 'data-today-training-empty-add'
            },
            secondary: {
                label: 'Добавить клиента',
                attrs: 'data-today-training-empty-add-client',
                className: 'button button--secondary'
            }
        });
    }

    return workouts.map(createScheduledWorkoutCard).join('');
}

async function createTodayTrainingForm() {
    const editingWorkout = formState?.mode === 'edit'
        ? await crmApi.getScheduledWorkoutById(formState.workoutId)
        : null;
    const clients = await getTodayTrainingFormClients(editingWorkout);

    if (clients.length === 0) {
        return `
            <section class="calendar-form calendar-form--empty">
                ${createEmptyState({
                    title: 'Сначала добавьте клиента',
                    description: 'После этого можно будет назначать тренировки.',
                    marker: '👥',
                    primary: {
                        label: 'Добавить клиента',
                        attrs: 'data-today-training-add-client'
                    },
                    secondary: {
                        label: 'Отмена',
                        attrs: 'data-today-training-form-cancel',
                        className: 'button button--secondary'
                    },
                    className: 'empty-state--compact'
                })}
            </section>
        `;
    }

    const selectedClientId = Number(formState?.clientId || editingWorkout?.clientId || clients[0]?.id);
    const selectedClient = clients.find(client => Number(client.id) === selectedClientId) || clients[0];
    const days = getClientTrainingDays(selectedClient);
    const selectedDayId = Number(editingWorkout?.trainingDayId || days[0]?.id || '');
    const date = editingWorkout?.date || getTodayDate();
    const time = editingWorkout?.time || '10:00';

    return `
        <form class="calendar-form" data-today-training-form>
            <header class="calendar-form__header">
                <div>
                    <h3 class="calendar-form__title">${editingWorkout ? 'Перенести тренировку' : 'Запланировать тренировку'}</h3>
                    <p class="calendar-form__text">Данные сохраняются в общем расписании и сразу видны в календаре.</p>
                </div>
                <button class="button button--text button--sm" type="button" data-today-training-form-cancel>Закрыть</button>
            </header>

            <div class="calendar-form__grid">
                <label class="form__group">
                    <span class="form__label">Клиент</span>
                    <select class="input-field" name="clientId" data-today-training-client-select required>
                        ${clients.map(client => `
                            <option value="${client.id}" ${client.id === selectedClient.id ? 'selected' : ''}>${escapeHtml(client.name)}${client.archivedAt ? ' (в архиве)' : ''}</option>
                        `).join('')}
                    </select>
                </label>
                <label class="form__group">
                    <span class="form__label">Дата</span>
                    <input class="input-field" name="date" type="date" value="${escapeAttribute(date)}" required>
                </label>
                <label class="form__group">
                    <span class="form__label">Время</span>
                    <input class="input-field" name="time" type="time" value="${escapeAttribute(time)}" required>
                </label>
                <label class="form__group">
                    <span class="form__label">Тренировочный день</span>
                    <select class="input-field" name="trainingDayId" ${days.length === 0 ? 'disabled' : ''}>
                        ${days.length === 0
                            ? '<option value="">Нет программы</option>'
                            : days.map(day => `
                                <option value="${day.id}" ${Number(day.id) === selectedDayId ? 'selected' : ''}>${escapeHtml(day.name)}</option>
                            `).join('')}
                    </select>
                </label>
            </div>

            ${days.length === 0 ? createNoProgramState(selectedClient) : ''}

            <label class="form__group">
                <span class="form__label">Заметка</span>
                <textarea class="input-field" name="notes" maxlength="500">${escapeHtml(editingWorkout?.notes || '')}</textarea>
            </label>

            <p class="form__error" id="today-training-form-error" hidden></p>

            <div class="calendar-form__actions">
                <button class="button button--secondary" type="button" data-today-training-form-cancel>Отмена</button>
                <button class="button button--primary" type="submit" ${days.length === 0 || formState?.isSubmitting ? 'disabled' : ''}>
                    ${editingWorkout ? 'Сохранить' : 'Запланировать'}
                </button>
            </div>
        </form>
    `;
}

async function getTodayTrainingFormClients(editingWorkout = null) {
    let clients = await hydrateClientsWithPrograms(await crmApi.getClients());

    if (!editingWorkout || clients.some(client => Number(client.id) === Number(editingWorkout.clientId))) {
        return clients;
    }

    try {
        const archivedClient = await crmApi.getClientById(editingWorkout.clientId);
        if (archivedClient) {
            clients = await hydrateClientsWithPrograms([...clients, archivedClient]);
        }
    } catch (error) {
        console.warn('get archived client for today training form failed:', error);
    }

    return clients;
}

function createNoProgramState(client) {
    return `
        <div class="calendar-form__notice">
            <strong>У клиента нет программы</strong>
            <p>Сначала добавьте тренировочный день и упражнения в карточке клиента.</p>
            <button class="button button--secondary button--sm" type="button" data-today-training-open-client data-client-id="${client.id}">
                Открыть карточку
            </button>
        </div>
    `;
}

function getClientTrainingDays(client) {
    if (!Array.isArray(client?.trainingProgram)) {
        return [];
    }

    return client.trainingProgram;
}

async function hydrateClientsWithPrograms(clients) {
    return Promise.all(clients.map(async client => ({
        ...client,
        trainingProgram: await crmApi.getClientProgram(client.id)
    })));
}

function showTodayTrainingFormError(message) {
    const error = document.getElementById('today-training-form-error');

    if (!error) {
        return;
    }

    error.textContent = message;
    error.hidden = false;
}

function createInlineError(message) {
    return createEmptyState({
        title: 'Не удалось загрузить тренировки',
        description: message,
        marker: '!'
    });
}

function setTodayTrainingFormSubmitting(form, isSubmitting) {
    form.querySelectorAll('button, input, select, textarea').forEach(element => {
        if (element.type === 'submit') {
            element.disabled = isSubmitting;
            return;
        }

        if (isSubmitting) {
            element.dataset.wasDisabled = String(element.disabled);
            element.disabled = true;
        } else if (element.dataset.wasDisabled) {
            element.disabled = element.dataset.wasDisabled === 'true';
            delete element.dataset.wasDisabled;
        }
    });
}

function scrollToTodayTrainingForm() {
    requestAnimationFrame(() => {
        document.getElementById('today-training-form-root')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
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

function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, '&#096;');
}
