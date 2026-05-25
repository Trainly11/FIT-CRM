/**
 * pages/calendar.js
 * ================================
 * Рабочее расписание тренировок тренера.
 */

import { createScheduledWorkoutCard } from '../components/scheduledWorkoutCard.js';
import { createEmptyState } from '../components/emptyState.js';
import { crmApi } from '../api/index.js';
import {
    deleteScheduledWorkoutWithConfirm,
    setScheduledWorkoutStatus,
    startScheduledWorkout
} from '../utils/scheduledWorkoutActions.js';
import { addDaysToDateString, getTodayDate } from '../utils/helpers.js';
import { getFriendlyErrorMessage } from '../utils/messages.js';

let isInitialized = false;
let formState = null;
const PENDING_SCHEDULE_CLIENT_KEY = 'fitcrm_pending_schedule_client_id';

export function renderCalendar() {
    const formRoot = document.getElementById('calendar-form-root');
    const listRoot = document.getElementById('calendar-schedule-list');
    const addButton = document.getElementById('add-scheduled-workout-btn');

    if (!formRoot || !listRoot || !addButton) {
        return;
    }

    if (!isInitialized) {
        addButton.addEventListener('click', () => {
            formState = { mode: 'add' };
            updateCalendar();
        });

        formRoot.addEventListener('submit', handleFormSubmit);
        formRoot.addEventListener('click', handleFormClick);
        formRoot.addEventListener('change', handleFormChange);
        listRoot.addEventListener('click', handleScheduleClick);
        isInitialized = true;
    }

    const pendingClientId = consumePendingScheduleClientId();

    if (pendingClientId) {
        formState = { mode: 'add', clientId: pendingClientId };
    }

    updateCalendar();
}

export async function updateCalendar() {
    const formRoot = document.getElementById('calendar-form-root');
    const listRoot = document.getElementById('calendar-schedule-list');

    if (!formRoot || !listRoot) {
        return;
    }

    try {
        formRoot.innerHTML = formState ? await createScheduleForm() : '';
        listRoot.innerHTML = await createScheduleList();
    } catch (error) {
        console.error('updateCalendar failed:', error);
        if (formState) {
            formRoot.innerHTML = '';
        }
        listRoot.innerHTML = createInlineError(getFriendlyErrorMessage(error, 'Не удалось загрузить календарь.'));
    }
}

async function handleFormSubmit(event) {
    const form = event.target.closest('[data-calendar-form]');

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
        date: formData.get('date'),
        time: formData.get('time'),
        notes: formData.get('notes')
    };

    form.dataset.submitting = 'true';
    formState = { ...formState, isSubmitting: true };
    setFormSubmitting(form, true);

    try {
        if (formState?.mode === 'edit') {
            await crmApi.updateScheduledWorkout(formState.workoutId, workoutData);
        } else {
            await crmApi.createScheduledWorkout(workoutData);
        }

        formState = null;
        updateCalendar();
        document.dispatchEvent(new CustomEvent('data-changed'));
    } catch (error) {
        formState = { ...formState, isSubmitting: false };
        form.dataset.submitting = 'false';
        setFormSubmitting(form, false);
        console.error('saveScheduledWorkout failed:', error);
        const fallback = formState?.mode === 'edit'
            ? 'Не удалось сохранить тренировку.'
            : 'Не удалось создать тренировку.';
        showFormError(getFriendlyErrorMessage(error, fallback));
    }
}

function handleFormClick(event) {
    const cancelButton = event.target.closest('[data-calendar-form-cancel]');
    const addClientButton = event.target.closest('[data-calendar-add-client]');
    const openClientButton = event.target.closest('[data-calendar-open-client]');

    if (cancelButton) {
        formState = null;
        updateCalendar();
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

function handleFormChange(event) {
    const clientSelect = event.target.closest('[data-calendar-client-select]');

    if (!clientSelect || !formState) {
        return;
    }

    formState.clientId = Number(clientSelect.value);
    updateCalendar();
}

async function handleScheduleClick(event) {
    const actionButton = event.target.closest('[data-calendar-action]');
    const emptyAddButton = event.target.closest('[data-calendar-empty-add]');

    if (emptyAddButton) {
        formState = { mode: 'add' };
        updateCalendar();
        scrollToCalendarForm();
        return;
    }

    if (!actionButton) {
        return;
    }

    try {
        const workoutId = Number(actionButton.dataset.workoutId);
        const action = actionButton.dataset.calendarAction;
        const workout = await crmApi.getScheduledWorkoutById(workoutId);

        if (!workout) {
            alert('Тренировка не найдена');
            return;
        }

        if (action === 'start') {
            await startScheduledWorkout(workoutId);
            return;
        }

        if (action === 'edit') {
            formState = { mode: 'edit', workoutId };
            updateCalendar();
            scrollToCalendarForm();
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

        updateCalendar();
    } catch (error) {
        console.error('calendar action failed:', error);
        alert(getFriendlyErrorMessage(error, 'Не удалось обновить тренировку.'));
    }
}

async function createScheduleForm() {
    const editingWorkout = formState?.mode === 'edit'
        ? await crmApi.getScheduledWorkoutById(formState.workoutId)
        : null;
    const clients = await getScheduleFormClients(editingWorkout);

    if (clients.length === 0) {
        return `
            <section class="calendar-form calendar-form--empty">
                ${createEmptyState({
                    title: 'Сначала добавьте клиента',
                    description: 'После этого можно будет назначать тренировки.',
                    marker: '👥',
                    primary: {
                        label: 'Добавить клиента',
                        attrs: 'data-calendar-add-client'
                    },
                    secondary: {
                        label: 'Отмена',
                        attrs: 'data-calendar-form-cancel',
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
        <form class="calendar-form" data-calendar-form>
            <header class="calendar-form__header">
                <div>
                    <h3 class="calendar-form__title">${editingWorkout ? 'Перенести тренировку' : 'Запланировать тренировку'}</h3>
                    <p class="calendar-form__text">Выберите клиента, дату, время и день из программы.</p>
                </div>
                <button class="button button--text button--sm" type="button" data-calendar-form-cancel>Закрыть</button>
            </header>

            <div class="calendar-form__grid">
                <label class="form__group">
                    <span class="form__label">Клиент</span>
                    <select class="input-field" name="clientId" data-calendar-client-select required>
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

            <p class="form__error" id="calendar-form-error" hidden></p>

            <div class="calendar-form__actions">
                <button class="button button--secondary" type="button" data-calendar-form-cancel>Отмена</button>
                <button class="button button--primary" type="submit" ${days.length === 0 || formState?.isSubmitting ? 'disabled' : ''}>
                    ${editingWorkout ? 'Сохранить' : 'Запланировать'}
                </button>
            </div>
        </form>
    `;
}

async function getScheduleFormClients(editingWorkout = null) {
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
        console.warn('get archived client for schedule form failed:', error);
    }

    return clients;
}

async function createScheduleList() {
    const workouts = (await crmApi.getScheduledWorkouts())
        .sort(sortWorkouts);

    if (workouts.length === 0) {
        return createEmptyState({
            title: 'Тренировок нет',
            description: 'Назначьте тренировку клиенту, чтобы она появилась в календаре.',
            marker: '📅',
            primary: {
                label: 'Назначить тренировку',
                attrs: 'data-calendar-empty-add'
            },
            className: 'calendar-empty'
        });
    }

    const groups = createWorkoutGroups(workouts);

    return groups.map(group => `
        <section class="schedule-section">
            <h3 class="schedule-section__title">${group.title}</h3>
            <div class="schedule-section__list">
                ${group.items.map(createScheduledWorkoutCard).join('')}
            </div>
        </section>
    `).join('');
}

function createWorkoutGroups(workouts) {
    const today = getTodayDate();
    const tomorrow = addDaysToDateString(today, 1);
    const todayItems = workouts.filter(workout => workout.date === today);
    const tomorrowItems = workouts.filter(workout => workout.date === tomorrow);
    const upcomingItems = workouts.filter(workout => workout.date > tomorrow);
    const pastItems = workouts.filter(workout => workout.date < today);
    const groups = [];

    if (todayItems.length > 0) {
        groups.push({ title: 'Сегодня', items: todayItems });
    }
    if (tomorrowItems.length > 0) {
        groups.push({ title: 'Завтра', items: tomorrowItems });
    }
    if (upcomingItems.length > 0) {
        groups.push({ title: 'Ближайшие', items: upcomingItems });
    }
    if (pastItems.length > 0) {
        groups.push({ title: 'История', items: pastItems });
    }

    return groups;
}

function createNoProgramState(client) {
    return `
        <div class="calendar-form__notice">
            <strong>У клиента нет программы</strong>
            <p>Сначала добавьте тренировочный день и упражнения в карточке клиента.</p>
            <button class="button button--secondary button--sm" type="button" data-calendar-open-client data-client-id="${client.id}">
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

function showFormError(message) {
    const error = document.getElementById('calendar-form-error');

    if (!error) {
        return;
    }

    error.textContent = message;
    error.hidden = false;
}

function createInlineError(message) {
    return createEmptyState({
        title: 'Не удалось загрузить календарь',
        description: message,
        marker: '!'
    });
}

function setFormSubmitting(form, isSubmitting) {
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

function consumePendingScheduleClientId() {
    const clientId = Number(sessionStorage.getItem(PENDING_SCHEDULE_CLIENT_KEY));
    sessionStorage.removeItem(PENDING_SCHEDULE_CLIENT_KEY);
    return clientId || null;
}

function scrollToCalendarForm() {
    requestAnimationFrame(() => {
        document.getElementById('calendar-form-root')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
}

function sortWorkouts(first, second) {
    const firstKey = `${first.date} ${first.time}`;
    const secondKey = `${second.date} ${second.time}`;
    return firstKey.localeCompare(secondKey);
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
