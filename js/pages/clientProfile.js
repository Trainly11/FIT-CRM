/**
 * pages/clientProfile.js
 * ================================
 * Отдельный экран клиента.
 */

import * as clientStore from '../storage/clientStore.js';
import * as scheduledWorkoutStore from '../storage/scheduledWorkoutStore.js';
import { getClientDashboard } from '../utils/clientSummary.js';
import {
    getExerciseProgressComparison,
    getPreviousExerciseResult,
    getPreviousWorkoutForDay
} from '../utils/workoutLog.js';

let currentClientId = null;
let exerciseFormState = null;
let workoutLogFormState = null;

document.addEventListener('data-changed', () => {
    const page = document.getElementById('client-profile-page');

    if (currentClientId && page?.classList.contains('page--active')) {
        renderClientProfile(currentClientId);
    }
});

export function renderClientProfile(clientId) {
    const root = document.getElementById('client-profile-root');
    const client = clientStore.getClientById(Number(clientId));
    currentClientId = Number(clientId);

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

    hydratePendingScheduledWorkout(client);

    const dashboard = getClientDashboard(client);
    const { status } = dashboard;

    root.innerHTML = `
        <div class="client-profile">
            ${createClientHero(client, dashboard)}
            ${createQuickMetrics(dashboard)}
            ${createQuickActions(dashboard)}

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
                    ${Number(client.trainingsTotal) > 0 ? '' : createInlineEmptyState('Абонемент не заполнен', 'Добавьте количество тренировок и дату окончания.', 'Добавить абонемент', 'renew-subscription')}
                </section>
            </div>

            <div class="client-profile__sections">
                ${createTrainingProgramSection(client)}
                ${createPlaceholderSection('Прогресс', 'Здесь позже появятся замеры и динамика результатов.')}
                ${createWorkoutLogSection(client)}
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

    root.onclick = handleProfileClick;
    root.onsubmit = handleProgramFormSubmit;
    root.onchange = handleProfileChange;
}

function handleProfileClick(event) {
    const profileActionElement = event.target.closest('[data-profile-action]');
    const actionElement = event.target.closest('[data-program-action]');
    const logActionElement = event.target.closest('[data-log-action]');

    if (profileActionElement) {
        handleProfileAction(profileActionElement);
        return;
    }

    if (logActionElement) {
        handleWorkoutLogAction(logActionElement);
        return;
    }

    if (!actionElement) {
        return;
    }

    const action = actionElement.dataset.programAction;
    const dayId = Number(actionElement.dataset.dayId);
    const exerciseId = Number(actionElement.dataset.exerciseId);

    if (action === 'add-day') {
        const newDay = clientStore.addTrainingDay(currentClientId);
        exerciseFormState = { mode: 'add', dayId: newDay.id };
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'rename-day') {
        const currentName = actionElement.dataset.dayName || '';
        const nextName = prompt('Название дня', currentName);

        if (nextName && nextName.trim()) {
            clientStore.updateTrainingDay(currentClientId, dayId, { name: nextName });
            renderClientProfile(currentClientId);
        }
        return;
    }

    if (action === 'delete-day' && confirm('Удалить тренировочный день?')) {
        clientStore.deleteTrainingDay(currentClientId, dayId);
        exerciseFormState = null;
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'show-add-exercise') {
        exerciseFormState = { mode: 'add', dayId };
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'show-edit-exercise') {
        exerciseFormState = { mode: 'edit', dayId, exerciseId };
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'delete-exercise' && confirm('Удалить упражнение?')) {
        clientStore.deleteProgramExercise(currentClientId, dayId, exerciseId);
        exerciseFormState = null;
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'cancel-exercise-form') {
        exerciseFormState = null;
        renderClientProfile(currentClientId);
    }
}

function handleProfileAction(actionElement) {
    const action = actionElement.dataset.profileAction;
    const client = clientStore.getClientById(currentClientId);
    const firstDay = getTrainingProgram(client)[0];
    const firstDayWithExercises = getFirstDayWithExercises(client);

    if (action === 'record-workout') {
        if (firstDayWithExercises) {
            workoutLogFormState = { mode: 'add', dayId: firstDayWithExercises.id };
            renderClientProfile(currentClientId);
            scrollToProfileSection('journal');
        } else {
            scrollToProfileSection('program');
        }
        return;
    }

    if (action === 'edit-program') {
        if (!firstDay) {
            const newDay = clientStore.addTrainingDay(currentClientId);
            exerciseFormState = { mode: 'add', dayId: newDay.id };
            renderClientProfile(currentClientId);
        }
        scrollToProfileSection('program');
        return;
    }

    if (action === 'renew-subscription' || action === 'edit-client') {
        document.dispatchEvent(new CustomEvent('open-modal', {
            detail: {
                type: 'edit-client',
                clientId: currentClientId
            }
        }));
    }
}

function handleProgramFormSubmit(event) {
    if (event.target.matches('[data-log-form]')) {
        handleWorkoutLogFormSubmit(event);
        return;
    }

    if (!event.target.matches('[data-program-exercise-form]')) {
        return;
    }

    event.preventDefault();

    const form = event.target;
    const formData = new FormData(form);
    const dayId = Number(form.dataset.dayId);
    const exerciseId = Number(form.dataset.exerciseId);
    const exerciseData = {
        name: formData.get('name'),
        sets: formData.get('sets'),
        notes: formData.get('notes')
    };

    if (!exerciseData.name.trim()) {
        form.querySelector('[data-program-form-error]').textContent = 'Укажите название упражнения';
        return;
    }

    if (exerciseId) {
        clientStore.updateProgramExercise(currentClientId, dayId, exerciseId, exerciseData);
    } else {
        clientStore.addProgramExercise(currentClientId, dayId, exerciseData);
    }

    exerciseFormState = null;
    renderClientProfile(currentClientId);
}

function handleProfileChange(event) {
    const select = event.target.closest('[data-log-day-select]');

    if (!select || !workoutLogFormState) {
        return;
    }

    workoutLogFormState.dayId = Number(select.value);
    renderClientProfile(currentClientId);
}

function handleWorkoutLogAction(actionElement) {
    const action = actionElement.dataset.logAction;
    const entryId = Number(actionElement.dataset.entryId);
    const client = clientStore.getClientById(currentClientId);
    const firstDay = getFirstDayWithExercises(client) || getTrainingProgram(client)[0];

    if (action === 'show-add-log') {
        workoutLogFormState = {
            mode: 'add',
            dayId: firstDay?.id || null
        };
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'show-edit-log') {
        const entry = getWorkoutLog(client).find(item => item.id === entryId);
        workoutLogFormState = {
            mode: 'edit',
            entryId,
            dayId: entry?.dayId || firstDay?.id || null
        };
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'delete-log' && confirm('Удалить запись тренировки?')) {
        clientStore.deleteWorkoutLogEntry(currentClientId, entryId);
        workoutLogFormState = null;
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'cancel-log-form') {
        workoutLogFormState = null;
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'repeat-last-workout') {
        const previousEntry = getPreviousWorkoutForDay(getWorkoutLog(client), Number(actionElement.dataset.dayId), entryId);

        if (previousEntry && workoutLogFormState) {
            workoutLogFormState.repeatEntryId = previousEntry.id;
            renderClientProfile(currentClientId);
        }
    }
}

function handleWorkoutLogFormSubmit(event) {
    event.preventDefault();

    const form = event.target;
    const client = clientStore.getClientById(currentClientId);
    const scheduledWorkoutId = workoutLogFormState?.scheduledWorkoutId || null;
    const formData = new FormData(form);
    const dayId = Number(formData.get('dayId'));
    const day = getTrainingProgram(client).find(item => item.id === dayId);

    if (!day) {
        form.querySelector('[data-log-form-error]').textContent = 'Выберите тренировочный день';
        return;
    }

    const entryData = {
        date: formData.get('date'),
        dayId: day.id,
        dayName: day.name,
        comment: formData.get('comment'),
        exercises: day.exercises.map(exercise => ({
            programExerciseId: exercise.id,
            name: exercise.name,
            actualSets: formData.get(`sets-${exercise.id}`),
            actualWeight: formData.get(`weight-${exercise.id}`),
            actualReps: formData.get(`reps-${exercise.id}`),
            comment: formData.get(`comment-${exercise.id}`)
        }))
    };

    if (workoutLogFormState?.mode === 'edit') {
        clientStore.updateWorkoutLogEntry(currentClientId, workoutLogFormState.entryId, entryData);
    } else {
        clientStore.addWorkoutLogEntry(currentClientId, entryData);

        if (scheduledWorkoutId) {
            const result = scheduledWorkoutStore.completeScheduledWorkout(scheduledWorkoutId);

            if (result.warning) {
                alert(result.warning);
            }
        }
    }

    workoutLogFormState = null;
    renderClientProfile(currentClientId);
    document.dispatchEvent(new CustomEvent('data-changed'));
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

function createClientHero(client, dashboard) {
    return `
        <header class="client-profile__hero">
            <div class="client-profile__hero-main">
                <button class="client-profile__back" type="button" data-client-profile-back aria-label="Назад к клиентам">
                    ←
                </button>
                <div>
                    <h2 class="client-profile__name">${escapeHtml(client.name)}</h2>
                    <div class="client-profile__tags">
                        ${client.goal ? `<span class="client-profile__tag">${escapeHtml(formatGoal(client.goal))}</span>` : ''}
                        <span class="card__status ${dashboard.status.className}">${dashboard.status.label}</span>
                    </div>
                </div>
            </div>
            <p class="client-profile__summary">${escapeHtml(dashboard.summary)}</p>
        </header>
    `;
}

function createQuickMetrics(dashboard) {
    return `
        <section class="client-profile__quick-metrics" aria-label="Быстрые метрики клиента">
            ${createQuickMetric('Статус', dashboard.status.label, 'Абонемент')}
            ${createQuickMetric('Осталось', dashboard.trainingsLeft, 'тренировок')}
            ${createQuickMetric('Последняя', dashboard.lastTrainingDate ? formatDate(dashboard.lastTrainingDate) : 'Нет записей', 'тренировка')}
            ${createQuickMetric('Журнал', dashboard.workoutLogCount, 'записей')}
            ${createQuickMetric('Программа', dashboard.hasProgram ? 'Есть' : 'Нет', dashboard.hasProgram ? 'активная' : 'создайте')}
        </section>
    `;
}

function createQuickMetric(label, value, hint) {
    return `
        <article class="client-profile__quick-metric">
            <span class="client-profile__quick-label">${label}</span>
            <strong>${escapeHtml(value)}</strong>
            <span>${hint}</span>
        </article>
    `;
}

function createQuickActions(dashboard) {
    return `
        <section class="client-profile__quick-actions" aria-label="Быстрые действия">
            <button class="button button--primary" type="button" data-profile-action="record-workout">
                Записать тренировку
            </button>
            <button class="button button--secondary" type="button" data-profile-action="edit-program">
                Изменить программу
            </button>
            <button class="button button--secondary" type="button" data-profile-action="renew-subscription">
                Продлить абонемент
            </button>
            <button class="button button--secondary" type="button" data-profile-action="edit-client">
                Редактировать клиента
            </button>
        </section>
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

function createTrainingProgramSection(client) {
    const days = Array.isArray(client.trainingProgram) ? client.trainingProgram : [];

    return `
        <section class="client-profile__panel client-profile__panel--program" data-profile-section="program">
            <div class="program-section__header">
                <div>
                    <h3 class="client-profile__section-title">Программа тренировок</h3>
                    <p class="program-section__subtitle">Дни и упражнения клиента</p>
                </div>
                <button class="button button--secondary button--sm" type="button" data-program-action="add-day">
                    Добавить день
                </button>
            </div>
            ${days.length === 0 ? createProgramEmptyState() : createTrainingDays(days)}
        </section>
    `;
}

function createWorkoutLogSection(client) {
    const log = getWorkoutLog(client);
    const days = getTrainingProgram(client);
    const hasProgram = days.length > 0;
    const hasExercises = days.some(day => Array.isArray(day.exercises) && day.exercises.length > 0);

    return `
        <section class="client-profile__panel client-profile__panel--journal" data-profile-section="journal">
            <div class="program-section__header">
                <div>
                    <h3 class="client-profile__section-title">Журнал тренировок</h3>
                    <p class="program-section__subtitle">Фактические подходы, повторы, веса и заметки</p>
                </div>
                <button class="button button--secondary button--sm" type="button" data-log-action="show-add-log" ${hasExercises ? '' : 'disabled'}>
                    Добавить запись
                </button>
            </div>
            ${workoutLogFormState ? createWorkoutLogForm(client) : ''}
            ${log.length === 0 ? createWorkoutLogEmptyState(client) : createWorkoutLogEntries(log)}
        </section>
    `;
}

function createWorkoutLogEmptyState(client) {
    const days = getTrainingProgram(client);
    const hasProgram = days.length > 0;
    const hasExercises = days.some(day => Array.isArray(day.exercises) && day.exercises.length > 0);

    return `
        ${!hasProgram
            ? createInlineEmptyState('Нужна программа', 'Сначала создайте тренировочный день и упражнения.', 'Создать первую программу', 'edit-program')
            : !hasExercises
                ? createInlineEmptyState('В программе нет упражнений', 'Добавьте упражнения в тренировочный день, затем записывайте результаты.', 'Добавить упражнения', 'edit-program')
                : createInlineEmptyState('Тренировок пока нет', 'Запишите первую тренировку, чтобы видеть историю работы клиента.', 'Записать первую тренировку', 'record-workout')}
    `;
}

function createWorkoutLogForm(client) {
    const days = getTrainingProgram(client);
    const log = getWorkoutLog(client);
    const editingEntry = workoutLogFormState.mode === 'edit'
        ? log.find(entry => entry.id === workoutLogFormState.entryId)
        : null;
    const selectedDay = days.find(day => day.id === Number(workoutLogFormState.dayId)) || days[0];
    const repeatEntry = workoutLogFormState.repeatEntryId
        ? log.find(entry => entry.id === workoutLogFormState.repeatEntryId)
        : null;
    const previousDayEntry = getPreviousWorkoutForDay(log, selectedDay?.id, editingEntry?.id);

    if (!selectedDay) {
        return '';
    }

    return `
        <form class="program-form journal-form" data-log-form>
            <div class="program-form__grid journal-form__top">
                <label class="form__group">
                    <span class="form__label">Дата</span>
                    <input class="input-field" name="date" type="date" value="${escapeAttribute(editingEntry?.date || workoutLogFormState.date || getTodayDate())}" required>
                </label>
                <label class="form__group">
                    <span class="form__label">Тренировочный день</span>
                    <select class="input-field" name="dayId" data-log-day-select>
                        ${days.map(day => `
                            <option value="${day.id}" ${day.id === selectedDay.id ? 'selected' : ''}>${escapeHtml(day.name)}</option>
                        `).join('')}
                    </select>
                </label>
            </div>
            <div class="journal-form__exercises">
                ${selectedDay.exercises.length === 0
                    ? '<p class="program-day__empty">В выбранном дне нет упражнений.</p>'
                    : selectedDay.exercises.map(exercise => createWorkoutLogExerciseFields(exercise, selectedDay.id, editingEntry, log, repeatEntry)).join('')}
            </div>
            <label class="form__group">
                <span class="form__label">Комментарий к тренировке</span>
                <textarea class="input-field" name="comment" maxlength="500">${escapeHtml(editingEntry?.comment || '')}</textarea>
            </label>
            <p class="form__error" data-log-form-error></p>
            <div class="program-form__actions">
                ${previousDayEntry && workoutLogFormState.mode !== 'edit' ? `
                    <button class="button button--secondary" type="button" data-log-action="repeat-last-workout" data-day-id="${selectedDay.id}">
                        Повторить прошлую тренировку
                    </button>
                ` : ''}
                <button class="button button--secondary" type="button" data-log-action="cancel-log-form">
                    Отмена
                </button>
                <button class="button button--primary" type="submit" ${selectedDay.exercises.length === 0 ? 'disabled' : ''}>
                    Сохранить запись
                </button>
            </div>
        </form>
    `;
}

function createWorkoutLogExerciseFields(exercise, dayId, editingEntry, log, repeatEntry = null) {
    const result = editingEntry?.exercises?.find(item => item.programExerciseId === exercise.id) || {};
    const repeatedResult = repeatEntry?.exercises?.find(item => isProgramExerciseMatch(item, exercise)) || null;
    const previousResult = getPreviousExerciseResult(log, exercise, editingEntry?.id, { dayId });
    const planResult = createPlanResult(exercise);
    const defaults = {
        actualSets: result.actualSets || repeatedResult?.actualSets || previousResult?.actualSets || planResult.actualSets,
        actualReps: result.actualReps || repeatedResult?.actualReps || previousResult?.actualReps || planResult.actualReps,
        actualWeight: result.actualWeight || repeatedResult?.actualWeight || previousResult?.actualWeight || planResult.actualWeight,
        comment: result.comment || repeatedResult?.comment || ''
    };
    const hint = previousResult
        ? `Прошлый раз: ${formatWorkoutResult(previousResult)}`
        : formatPlanHint(planResult);

    return `
        <div class="journal-exercise-form">
            <div class="journal-exercise-form__header">
                <strong>${escapeHtml(exercise.name)}</strong>
                ${hint ? `<span>${escapeHtml(hint)}</span>` : ''}
            </div>
            <div class="program-form__grid journal-form__exercise-grid">
                <label class="form__group">
                    <span class="form__label">Подходы</span>
                    <input class="input-field" name="sets-${exercise.id}" type="text" inputmode="numeric" value="${escapeAttribute(defaults.actualSets)}">
                </label>
                <label class="form__group">
                    <span class="form__label">Повторы</span>
                    <input class="input-field" name="reps-${exercise.id}" type="text" placeholder="12, 12, 10" value="${escapeAttribute(defaults.actualReps)}">
                </label>
                <label class="form__group">
                    <span class="form__label">Вес</span>
                    <input class="input-field" name="weight-${exercise.id}" type="text" inputmode="decimal" value="${escapeAttribute(defaults.actualWeight)}">
                </label>
                <label class="form__group journal-form__comment">
                    <span class="form__label">Заметка</span>
                    <input class="input-field" name="comment-${exercise.id}" type="text" value="${escapeAttribute(defaults.comment)}">
                </label>
            </div>
        </div>
    `;
}

function createWorkoutLogEntries(log) {
    return `
        <div class="journal-entries">
            ${log.map((entry, index) => createWorkoutLogEntry(entry, log.slice(index + 1))).join('')}
        </div>
    `;
}

function createWorkoutLogEntry(entry, previousEntries = []) {
    return `
        <article class="journal-entry">
            <header class="journal-entry__header">
                <div>
                    <time datetime="${escapeAttribute(entry.date)}">${formatDate(entry.date)}</time>
                    <h4 class="program-day__title">${escapeHtml(entry.dayName)}</h4>
                </div>
                <div class="program-day__actions">
                    <button class="button button--text button--sm" type="button" data-log-action="show-edit-log" data-entry-id="${entry.id}">
                        Изменить
                    </button>
                    <button class="button button--text button--sm program-action--danger" type="button" data-log-action="delete-log" data-entry-id="${entry.id}">
                        Удалить
                    </button>
                </div>
            </header>
            ${entry.exercises.map(exercise => createWorkoutLogExerciseResult(exercise, previousEntries, entry.dayId)).join('')}
            ${entry.comment ? `<p class="journal-entry__comment">${escapeHtml(entry.comment)}</p>` : ''}
        </article>
    `;
}

function createWorkoutLogExerciseResult(exercise, previousEntries, dayId) {
    const previousResult = getPreviousExerciseResult(previousEntries, exercise, null, { dayId });
    const comparison = getExerciseProgressComparison(exercise, previousResult);

    return `
        <div class="journal-result">
            <strong>${escapeHtml(exercise.name)}</strong>
            <span>${escapeHtml(formatWorkoutResult(exercise))}</span>
            ${comparison ? `<small class="journal-result__progress">${escapeHtml(comparison)}</small>` : ''}
            ${exercise.comment ? `<p>${escapeHtml(exercise.comment)}</p>` : ''}
        </div>
    `;
}

function createProgramEmptyState() {
    return `
        <div class="program-empty program-empty--action">
            <div>
                <strong>Создайте первую программу</strong>
                <p>Добавьте тренировочный день и упражнения клиента.</p>
            </div>
            <button class="button button--primary button--sm" type="button" data-program-action="add-day">
                Создать первую программу
            </button>
        </div>
    `;
}

function createInlineEmptyState(title, text, actionText, action) {
    return `
        <div class="profile-empty">
            <div>
                <strong>${escapeHtml(title)}</strong>
                <p>${escapeHtml(text)}</p>
            </div>
            <button class="button button--secondary button--sm" type="button" data-profile-action="${action}">
                ${escapeHtml(actionText)}
            </button>
        </div>
    `;
}

function scrollToProfileSection(sectionName) {
    requestAnimationFrame(() => {
        const section = document.querySelector(`[data-profile-section="${sectionName}"]`);
        section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
}

function hydratePendingScheduledWorkout(client) {
    if (workoutLogFormState) {
        return;
    }

    const scheduledWorkout = scheduledWorkoutStore.consumePendingScheduledWorkout();

    if (!scheduledWorkout || Number(scheduledWorkout.clientId) !== Number(client.id)) {
        return;
    }

    const fallbackDay = getFirstDayWithExercises(client);
    workoutLogFormState = {
        mode: 'add',
        dayId: scheduledWorkout.trainingDayId || fallbackDay?.id || null,
        date: scheduledWorkout.date,
        scheduledWorkoutId: scheduledWorkout.id
    };

    scrollToProfileSection('journal');
}

function createTrainingDays(days) {
    return `
        <div class="program-days">
            ${days.map(createTrainingDay).join('')}
        </div>
    `;
}

function createTrainingDay(day) {
    return `
        <article class="program-day">
            <header class="program-day__header">
                <h4 class="program-day__title">${escapeHtml(day.name)}</h4>
                <div class="program-day__actions">
                    <button class="button button--text button--sm" type="button" data-program-action="rename-day" data-day-id="${day.id}" data-day-name="${escapeAttribute(day.name)}">
                        Переименовать
                    </button>
                    <button class="button button--secondary button--sm" type="button" data-program-action="show-add-exercise" data-day-id="${day.id}">
                        + Упражнение
                    </button>
                    <button class="button button--text button--sm program-action--danger" type="button" data-program-action="delete-day" data-day-id="${day.id}">
                        Удалить
                    </button>
                </div>
            </header>
            ${createExercisesList(day)}
            ${createExerciseForm(day)}
        </article>
    `;
}

function createExercisesList(day) {
    if (!day.exercises || day.exercises.length === 0) {
        return '<p class="program-day__empty">Упражнений пока нет.</p>';
    }

    return `
        <div class="program-exercises">
            ${day.exercises.map(exercise => createExerciseRow(day, exercise)).join('')}
        </div>
    `;
}

function createExerciseRow(day, exercise) {
    return `
        <article class="program-exercise">
            <strong>${escapeHtml(exercise.name)}</strong>
            <span>${escapeHtml(formatExerciseMeta(exercise))}</span>
            ${exercise.notes ? `<p>${escapeHtml(exercise.notes)}</p>` : ''}
            <div class="program-exercise__actions">
                <button class="button button--text button--sm" type="button" data-program-action="show-edit-exercise" data-day-id="${day.id}" data-exercise-id="${exercise.id}">
                    Изменить
                </button>
                <button class="button button--text button--sm program-action--danger" type="button" data-program-action="delete-exercise" data-day-id="${day.id}" data-exercise-id="${exercise.id}">
                    Удалить
                </button>
            </div>
        </article>
    `;
}

function createExerciseForm(day) {
    if (!exerciseFormState || exerciseFormState.dayId !== day.id) {
        return '';
    }

    const exercise = exerciseFormState.mode === 'edit'
        ? day.exercises.find(item => item.id === exerciseFormState.exerciseId)
        : null;

    return `
        <form class="program-form" data-program-exercise-form data-day-id="${day.id}" data-exercise-id="${exercise?.id || ''}">
            <div class="program-form__grid">
                <label class="form__group">
                    <span class="form__label">Упражнение</span>
                    <input class="input-field" name="name" type="text" value="${escapeAttribute(exercise?.name || '')}" required>
                </label>
                <label class="form__group">
                    <span class="form__label">Подходы</span>
                    <input class="input-field" name="sets" type="number" min="0" step="1" value="${escapeAttribute(exercise?.sets ?? '')}">
                </label>
            </div>
            <label class="form__group">
                <span class="form__label">Заметки</span>
                <textarea class="input-field" name="notes" maxlength="500">${escapeHtml(exercise?.notes || '')}</textarea>
            </label>
            <p class="form__error" data-program-form-error></p>
            <div class="program-form__actions">
                <button class="button button--secondary" type="button" data-program-action="cancel-exercise-form">
                    Отмена
                </button>
                <button class="button button--primary" type="submit">
                    ${exercise ? 'Сохранить' : 'Добавить упражнение'}
                </button>
            </div>
        </form>
    `;
}

function formatExerciseMeta(exercise) {
    const parts = [];

    if (exercise.sets) {
        parts.push(`${exercise.sets} ${getPlural(Number(exercise.sets), 'подход', 'подхода', 'подходов')}`);
    }

    return parts.length > 0 ? parts.join(' · ') : 'Подходы не указаны';
}

function formatWorkoutResult(exercise) {
    const parts = [];
    const sets = exercise.actualSets?.toString().trim() || '';
    const reps = exercise.actualReps?.toString().trim() || '';
    const weight = exercise.actualWeight?.toString().trim() || '';

    if (sets && reps && weight) {
        return `${sets} подх. × ${reps} повт. × ${weight} кг`;
    }

    if (sets && reps) {
        return `${sets} подх. × ${reps} повт.`;
    }

    if (reps && weight) {
        return `${reps} повт. × ${weight} кг`;
    }

    if (sets) {
        parts.push(`${sets} подх.`);
    }
    if (reps) {
        parts.push(`${reps} повт.`);
    }
    if (weight) {
        parts.push(`${weight} кг`);
    }

    return parts.length > 0 ? parts.join(' · ') : 'Фактические данные не указаны';
}

function createPlanResult(exercise) {
    return {
        actualSets: exercise.sets ? String(exercise.sets) : '',
        actualReps: exercise.reps?.toString().trim() || '',
        actualWeight: exercise.weight?.toString().trim() || ''
    };
}

function formatPlanHint(planResult) {
    const formattedPlan = formatWorkoutResult(planResult);
    return formattedPlan === 'Фактические данные не указаны' ? '' : `План: ${formattedPlan}`;
}

function isProgramExerciseMatch(result, exercise) {
    return Number(result?.programExerciseId) === Number(exercise?.id)
        || String(result?.name || '').trim().toLowerCase() === String(exercise?.name || '').trim().toLowerCase();
}

function getTrainingProgram(client) {
    return Array.isArray(client?.trainingProgram) ? client.trainingProgram : [];
}

function getFirstDayWithExercises(client) {
    return getTrainingProgram(client).find(day => Array.isArray(day.exercises) && day.exercises.length > 0) || null;
}

function getWorkoutLog(client) {
    return Array.isArray(client?.workoutLog) ? client.workoutLog : [];
}

function getTodayDate() {
    return new Date().toISOString().split('T')[0];
}

function getPlural(number, one, few, many) {
    const mod10 = number % 10;
    const mod100 = number % 100;

    if (mod10 === 1 && mod100 !== 11) {
        return one;
    }
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return few;
    }
    return many;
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

function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, '&#096;');
}
