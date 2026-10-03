/**
 * pages/clientProfile.js
 * ================================
 * Отдельный экран клиента.
 */

import * as scheduledWorkoutStore from '../storage/scheduledWorkoutStore.js';
import { crmApi } from '../api/index.js';
import { createEmptyState } from '../components/emptyState.js';
import { createAvatar } from '../components/dashboardWidget.js';
import { getClientDashboard } from '../utils/clientSummary.js';
import {
    getExerciseProgressComparison,
    getPreviousExerciseResult,
    getPreviousWorkoutForDay
} from '../utils/workoutLog.js';
import { formatScheduledWorkoutDateTime, getTodayDate } from '../utils/helpers.js';
import { getFriendlyErrorMessage } from '../utils/messages.js';
import { attachExerciseAutocomplete } from '../utils/exerciseAutocomplete.js';
import {
    formatPackageSummary,
    getPackageEndDate,
    getPackageProgress,
    getPackageRemainingSessions,
    getPackageTotalSessions,
    packageHasDateLimit,
    packageHasSessionLimit
} from '../utils/packageUtils.js';

let currentClientId = null;
let activeProfileTab = 'overview';
let exerciseFormState = null;
let workoutLogFormState = null;
let progressFormState = null;
let programTemplatePickerState = null;

const PROFILE_TABS = ['overview', 'program', 'journal', 'payments', 'progress'];
const PROGRESS_FIELDS = [
    { key: 'weight', label: 'Вес', unit: 'кг' },
    { key: 'chest', label: 'Грудь', unit: 'см' },
    { key: 'waist', label: 'Талия', unit: 'см' },
    { key: 'hips', label: 'Бёдра', unit: 'см' },
    { key: 'arm', label: 'Рука', unit: 'см' },
    { key: 'thigh', label: 'Бедро', unit: 'см' },
    { key: 'bodyFat', label: 'Жир', unit: '%' }
];

document.addEventListener('crm-state-reset', () => {
    currentClientId = null;
    activeProfileTab = 'overview';
    exerciseFormState = null;
    workoutLogFormState = null;
    progressFormState = null;
    programTemplatePickerState = null;
});

document.addEventListener('data-changed', () => {
    const page = document.getElementById('client-profile-page');

    if (currentClientId && page?.classList.contains('page--active')) {
        renderClientProfile(currentClientId, activeProfileTab);
    }
});

export async function renderClientProfile(clientId, tab = activeProfileTab) {
    const root = document.getElementById('client-profile-root');

    if (!root) {
        return;
    }

    let client = null;

    try {
        client = await getClientProfileData(Number(clientId));
    } catch (error) {
        console.error('getClientProfileData failed:', error);
        root.innerHTML = createEmptyState({
            title: 'Не удалось загрузить карточку клиента',
            description: getFriendlyErrorMessage(error, 'Попробуйте вернуться к списку клиентов.'),
            marker: '!',
            secondary: {
                label: 'Вернуться к клиентам',
                attrs: 'data-client-profile-back',
                className: 'button button--secondary'
            }
        });
        bindProfileActions(root);
        return;
    }

    if (currentClientId && Number(clientId) !== currentClientId) {
        programTemplatePickerState = null;
    }

    currentClientId = Number(clientId);
    const normalizedTab = normalizeProfileTab(tab);
    const shouldNormalizeHash = tab !== normalizedTab;
    activeProfileTab = normalizedTab;

    if (!client) {
        root.innerHTML = createEmptyState({
            title: 'Клиент не найден',
            description: 'Возможно, он удалён или находится в другом аккаунте.',
            marker: '⌕',
            secondary: {
                label: 'Вернуться к клиентам',
                attrs: 'data-client-profile-back',
                className: 'button button--secondary'
            }
        });
        bindProfileActions(root);
        return;
    }

    try {
        if (shouldNormalizeHash) {
            updateProfileHash();
        }

        await hydratePendingScheduledWorkout(client);

        const dashboard = getClientDashboard(client);
        const tabContent = await createProfileTabContent(client, dashboard);

        root.innerHTML = `
            <div class="client-profile">
                ${createClientHero(client, dashboard)}
                <div class="client-profile__body">
                    <div class="client-profile__main">
                        ${createProfileTabs(activeProfileTab)}
                        ${tabContent}
                    </div>
                    <aside class="client-profile__aside">
                        ${createQuickMetrics(client, dashboard)}
                        ${createQuickActions(client, dashboard)}
                    </aside>
                </div>
            </div>
        `;
    } catch (error) {
        console.error('renderClientProfile failed:', error);
        root.innerHTML = createEmptyState({
            title: 'Не удалось загрузить карточку клиента',
            description: getFriendlyErrorMessage(error, 'Попробуйте вернуться к списку клиентов.'),
            marker: '!',
            secondary: {
                label: 'Вернуться к клиентам',
                attrs: 'data-client-profile-back',
                className: 'button button--secondary'
            }
        });
    }

    bindProfileActions(root);
    attachExerciseAutocomplete(root);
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

async function handleProfileClick(event) {
    const tabElement = event.target.closest('[data-profile-tab]');
    const profileActionElement = event.target.closest('[data-profile-action]');
    const actionElement = event.target.closest('[data-program-action]');
    const logActionElement = event.target.closest('[data-log-action]');
    const progressActionElement = event.target.closest('[data-progress-action]');

    if (tabElement) {
        activeProfileTab = normalizeProfileTab(tabElement.dataset.profileTab);
        updateProfileHash();
        renderClientProfile(currentClientId, activeProfileTab);
        return;
    }

    if (profileActionElement) {
        handleProfileAction(profileActionElement);
        return;
    }

    if (logActionElement) {
        handleWorkoutLogAction(logActionElement);
        return;
    }

    if (progressActionElement) {
        handleProgressAction(progressActionElement);
        return;
    }

    if (!actionElement) {
        return;
    }

    const action = actionElement.dataset.programAction;
    const dayId = Number(actionElement.dataset.dayId);
    const exerciseId = Number(actionElement.dataset.exerciseId);
    const templateId = Number(actionElement.dataset.templateId);

    if (action === 'show-template-picker') {
        await openProgramTemplatePicker();
        return;
    }

    if (action === 'cancel-template-picker') {
        programTemplatePickerState = null;
        renderClientProfile(currentClientId, 'program');
        return;
    }

    if (action === 'apply-template') {
        if (!templateId) {
            return;
        }

        if (!confirm('Шаблон будет добавлен в программу клиента. Уже существующие дни не удалятся.')) {
            return;
        }

        try {
            await crmApi.applyProgramTemplateToClient(currentClientId, templateId);
            programTemplatePickerState = null;
            exerciseFormState = null;
            alert('Шаблон добавлен в программу клиента.');
            await renderClientProfile(currentClientId, 'program');
            document.dispatchEvent(new CustomEvent('data-changed'));
        } catch (error) {
            console.error('applyProgramTemplateToClient failed:', error);
            programTemplatePickerState = {
                ...programTemplatePickerState,
                error: getFriendlyErrorMessage(error, 'Не удалось добавить шаблон в программу клиента.')
            };
            await renderClientProfile(currentClientId, 'program');
        }
        return;
    }

    if (action === 'add-day') {
        try {
            const client = await getClientProfileData(currentClientId);
            const trainingDays = getTrainingProgram(client);
            const newDay = await crmApi.createTrainingDay(currentClientId, {
                name: getDefaultTrainingDayName(trainingDays)
            });
            exerciseFormState = { mode: 'add', dayId: newDay.id };
            activeProfileTab = 'program';
            await renderClientProfile(currentClientId, activeProfileTab);
        } catch (error) {
            console.error('createTrainingDay failed:', error);
            alert(getFriendlyErrorMessage(error, 'Не удалось сохранить программу.'));
        }
        return;
    }

    if (action === 'rename-day') {
        const currentName = actionElement.dataset.dayName || '';
        const nextName = prompt('Название дня', currentName);

        if (nextName && nextName.trim()) {
            try {
                await crmApi.updateTrainingDay(dayId, { name: nextName });
                renderClientProfile(currentClientId);
            } catch (error) {
                console.error('updateTrainingDay failed:', error);
                alert(getFriendlyErrorMessage(error, 'Не удалось сохранить программу.'));
            }
        }
        return;
    }

    if (action === 'delete-day' && confirm('Удалить тренировочный день?')) {
        try {
            await crmApi.deleteTrainingDay(dayId);
            exerciseFormState = null;
            renderClientProfile(currentClientId);
        } catch (error) {
            console.error('deleteTrainingDay failed:', error);
            alert(getFriendlyErrorMessage(error, 'Не удалось сохранить программу.'));
        }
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
        try {
            await crmApi.deleteProgramExercise(exerciseId);
            exerciseFormState = null;
            renderClientProfile(currentClientId);
        } catch (error) {
            console.error('deleteProgramExercise failed:', error);
            alert(getFriendlyErrorMessage(error, 'Не удалось сохранить программу.'));
        }
        return;
    }

    if (action === 'cancel-exercise-form') {
        exerciseFormState = null;
        renderClientProfile(currentClientId);
    }
}

async function handleProfileAction(actionElement) {
    const action = actionElement.dataset.profileAction;
    let client = null;

    try {
        client = await getClientProfileData(currentClientId);
    } catch (error) {
        console.error('getClientProfileData failed:', error);
        alert(getFriendlyErrorMessage(error, 'Не удалось загрузить карточку клиента.'));
        return;
    }

    const firstDay = getTrainingProgram(client)[0];
    const firstDayWithExercises = getFirstDayWithExercises(client);

    if (action === 'archive-client') {
        if (!confirm('Отправить клиента в архив? Данные клиента сохранятся.')) {
            return;
        }

        try {
            await crmApi.archiveClient(currentClientId);
            alert('Клиент отправлен в архив.');
            document.dispatchEvent(new CustomEvent('data-changed'));
            renderClientProfile(currentClientId, activeProfileTab);
        } catch (error) {
            console.error('archiveClient failed:', error);
            alert(getFriendlyErrorMessage(error, 'Не удалось отправить клиента в архив.'));
        }
        return;
    }

    if (action === 'unarchive-client') {
        try {
            await crmApi.unarchiveClient(currentClientId);
            alert('Клиент возвращён из архива.');
            document.dispatchEvent(new CustomEvent('data-changed'));
            renderClientProfile(currentClientId, activeProfileTab);
        } catch (error) {
            console.error('unarchiveClient failed:', error);
            alert(getFriendlyErrorMessage(error, 'Не удалось вернуть клиента из архива.'));
        }
        return;
    }

    if (action === 'record-workout') {
        if (firstDayWithExercises) {
            activeProfileTab = 'journal';
            updateProfileHash();
            workoutLogFormState = { mode: 'add', dayId: firstDayWithExercises.id };
            renderClientProfile(currentClientId, activeProfileTab);
            scrollToProfileSection('journal');
        } else {
            activeProfileTab = 'program';
            updateProfileHash();
            renderClientProfile(currentClientId, activeProfileTab);
            scrollToProfileSection('program');
        }
        return;
    }

    if (action === 'show-template-picker') {
        await openProgramTemplatePicker();
        return;
    }

    if (action === 'add-measurement') {
        activeProfileTab = 'progress';
        updateProfileHash();
        progressFormState = { mode: 'add' };
        await renderClientProfile(currentClientId, activeProfileTab);
        scrollToProfileSection('progress');
        return;
    }

    if (action === 'edit-program') {
        activeProfileTab = 'program';
        updateProfileHash();
        if (!firstDay) {
            try {
                const newDay = await crmApi.createTrainingDay(currentClientId);
                exerciseFormState = { mode: 'add', dayId: newDay.id };
                renderClientProfile(currentClientId, activeProfileTab);
            } catch (error) {
                console.error('createTrainingDay failed:', error);
                alert(getFriendlyErrorMessage(error, 'Не удалось сохранить программу.'));
                return;
            }
        }
        scrollToProfileSection('program');
        return;
    }

    if (action === 'schedule-training') {
        sessionStorage.setItem('fitcrm_pending_schedule_client_id', String(currentClientId));
        window.location.hash = '#calendar';
        return;
    }

    if (action === 'add-payment') {
        activeProfileTab = 'payments';
        updateProfileHash();
        renderClientProfile(currentClientId, activeProfileTab);
        return;
    }

    if (action === 'renew-subscription') {
        document.dispatchEvent(new CustomEvent('open-modal', {
            detail: {
                type: 'renew-subscription',
                clientId: currentClientId
            }
        }));
        return;
    }

    if (action === 'edit-client') {
        document.dispatchEvent(new CustomEvent('open-modal', {
            detail: {
                type: 'edit-client',
                clientId: currentClientId
            }
        }));
        return;
    }
}

async function openProgramTemplatePicker() {
    try {
        const templates = await crmApi.getProgramTemplates();
        programTemplatePickerState = { templates, error: '' };
        activeProfileTab = 'program';
        updateProfileHash();
        await renderClientProfile(currentClientId, activeProfileTab);
        scrollToProfileSection('program');
    } catch (error) {
        console.error('getProgramTemplates failed:', error);
        programTemplatePickerState = {
            templates: [],
            error: getFriendlyErrorMessage(error, 'Не удалось загрузить шаблоны программ.')
        };
        activeProfileTab = 'program';
        updateProfileHash();
        await renderClientProfile(currentClientId, activeProfileTab);
    }
}

async function handleProgramFormSubmit(event) {
    if (event.target.matches('[data-progress-form]')) {
        handleProgressFormSubmit(event);
        return;
    }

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

    try {
        if (exerciseId) {
            await crmApi.updateProgramExercise(exerciseId, exerciseData);
        } else {
            await crmApi.createProgramExercise(dayId, exerciseData);
        }

        exerciseFormState = null;
        renderClientProfile(currentClientId);
    } catch (error) {
        console.error('saveProgramExercise failed:', error);
        form.querySelector('[data-program-form-error]').textContent = getFriendlyErrorMessage(error, 'Не удалось сохранить программу.');
    }
}

function handleProfileChange(event) {
    const select = event.target.closest('[data-log-day-select]');

    if (!select || !workoutLogFormState) {
        return;
    }

    workoutLogFormState.dayId = Number(select.value);
    workoutLogFormState.selectedExerciseId = null;
    workoutLogFormState.exerciseEntries = null;
    workoutLogFormState.repeatEntryId = null;
    renderClientProfile(currentClientId);
}

async function handleWorkoutLogAction(actionElement) {
    const action = actionElement.dataset.logAction;
    const entryId = Number(actionElement.dataset.entryId);
    let client = null;

    try {
        client = await getClientProfileData(currentClientId);
    } catch (error) {
        console.error('getClientProfileData failed:', error);
        alert(getFriendlyErrorMessage(error, 'Не удалось загрузить карточку клиента.'));
        return;
    }

    const firstDay = getFirstDayWithExercises(client) || getTrainingProgram(client)[0];

    if (action === 'show-add-log') {
        workoutLogFormState = {
            mode: 'add',
            dayId: firstDay?.id || null,
            selectedExerciseId: null
        };
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'show-edit-log') {
        const entry = getWorkoutLog(client).find(item => item.id === entryId);
        workoutLogFormState = {
            mode: 'edit',
            entryId,
            dayId: entry?.dayId || firstDay?.id || null,
            selectedExerciseId: null
        };
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'delete-log' && confirm('Удалить запись тренировки?')) {
        try {
            await crmApi.deleteWorkoutLog(entryId);
            workoutLogFormState = null;
            renderClientProfile(currentClientId);
            document.dispatchEvent(new CustomEvent('data-changed'));
        } catch (error) {
            console.error('deleteWorkoutLog failed:', error);
            alert(getFriendlyErrorMessage(error, 'Не удалось удалить запись тренировки.'));
        }
        return;
    }

    if (action === 'cancel-log-form') {
        workoutLogFormState = null;
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'open-exercise') {
        workoutLogFormState.selectedExerciseId = Number(actionElement.dataset.exerciseId);
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'back-to-exercises') {
        syncWorkoutDraftCommentFromPanel(actionElement.closest('[data-log-exercise-panel]'));
        workoutLogFormState.selectedExerciseId = null;
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'add-set') {
        const exerciseId = Number(actionElement.dataset.exerciseId);
        const panel = actionElement.closest('[data-log-exercise-panel]');
        const weightInput = panel?.querySelector('[data-set-weight]');
        const repsInput = panel?.querySelector('[data-set-reps]');
        const errorElement = panel?.querySelector('[data-set-error]');
        const weight = normalizeWorkoutSetValue(weightInput?.value);
        const reps = normalizeWorkoutSetValue(repsInput?.value);

        syncWorkoutDraftCommentFromPanel(panel);

        if (!weight && !reps) {
            if (errorElement) {
                errorElement.textContent = 'Укажите вес или повторы';
            }
            return;
        }

        addWorkoutDraftSet(exerciseId, { weight, reps });
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'delete-set') {
        syncWorkoutDraftCommentFromPanel(actionElement.closest('[data-log-exercise-panel]'));
        removeWorkoutDraftSet(Number(actionElement.dataset.exerciseId), Number(actionElement.dataset.setIndex));
        renderClientProfile(currentClientId);
        return;
    }

    if (action === 'repeat-last-workout') {
        const previousEntry = getPreviousWorkoutForDay(getWorkoutLog(client), Number(actionElement.dataset.dayId), entryId);

        if (previousEntry && workoutLogFormState) {
            workoutLogFormState.repeatEntryId = previousEntry.id;
            workoutLogFormState.exerciseEntries = null;
            workoutLogFormState.selectedExerciseId = null;
            renderClientProfile(currentClientId);
        }
    }
}

async function handleWorkoutLogFormSubmit(event) {
    event.preventDefault();

    const form = event.target;
    let client = null;

    try {
        client = await getClientProfileData(currentClientId);
    } catch (error) {
        console.error('getClientProfileData failed:', error);
        form.querySelector('[data-log-form-error]').textContent = getFriendlyErrorMessage(error, 'Не удалось загрузить карточку клиента.');
        return;
    }

    const scheduledWorkoutId = workoutLogFormState?.scheduledWorkoutId || null;
    const formData = new FormData(form);
    const dayId = Number(formData.get('dayId'));
    const day = getTrainingProgram(client).find(item => item.id === dayId);

    if (!day) {
        form.querySelector('[data-log-form-error]').textContent = 'Выберите тренировочный день';
        return;
    }

    collectPendingWorkoutSet(form);
    const draftEntries = ensureWorkoutLogDraftEntries(day);

    const entryData = {
        date: formData.get('date'),
        dayId: day.id,
        dayName: day.name,
        comment: formData.get('comment'),
        exercises: day.exercises.map(exercise => {
            const draftEntry = draftEntries[getWorkoutDraftExerciseKey(exercise.id)] || createEmptyWorkoutDraftEntry();
            const liveComment = formData.get(`comment-${exercise.id}`);
            return createWorkoutLogExercisePayload(exercise, {
                ...draftEntry,
                comment: liveComment === null ? draftEntry.comment : liveComment
            });
        })
    };

    try {
        if (workoutLogFormState?.mode === 'edit') {
            await crmApi.updateWorkoutLog(workoutLogFormState.entryId, entryData);
        } else {
            await crmApi.createWorkoutLog(currentClientId, entryData);

            if (scheduledWorkoutId) {
                const result = await crmApi.completeScheduledWorkout(scheduledWorkoutId);

                if (result.warning) {
                    alert(result.warning);
                }
            }
        }

        workoutLogFormState = null;
        renderClientProfile(currentClientId);
        document.dispatchEvent(new CustomEvent('data-changed'));
    } catch (error) {
        console.error('saveWorkoutLog failed:', error);
        form.querySelector('[data-log-form-error]').textContent = getFriendlyErrorMessage(error, 'Не удалось сохранить запись тренировки.');
    }
}

async function handleProgressAction(actionElement) {
    const action = actionElement.dataset.progressAction;
    const measurementId = Number(actionElement.dataset.measurementId);

    if (action === 'show-add-measurement') {
        progressFormState = { mode: 'add' };
        renderClientProfile(currentClientId, 'progress');
        return;
    }

    if (action === 'show-edit-measurement') {
        progressFormState = { mode: 'edit', measurementId };
        renderClientProfile(currentClientId, 'progress');
        return;
    }

    if (action === 'delete-measurement' && confirm('Удалить замер прогресса?')) {
        try {
            await crmApi.deleteProgressMeasurement(measurementId);
            progressFormState = null;
            renderClientProfile(currentClientId, 'progress');
            document.dispatchEvent(new CustomEvent('data-changed'));
        } catch (error) {
            console.error('deleteProgressMeasurement failed:', error);
            alert(getFriendlyErrorMessage(error, 'Не удалось удалить замер.'));
        }
        return;
    }

    if (action === 'cancel-progress-form') {
        progressFormState = null;
        renderClientProfile(currentClientId, 'progress');
    }
}

async function handleProgressFormSubmit(event) {
    event.preventDefault();

    const form = event.target;
    const formData = new FormData(form);
    const measurementData = {
        clientId: currentClientId,
        date: formData.get('date'),
        weight: formData.get('weight'),
        chest: formData.get('chest'),
        waist: formData.get('waist'),
        hips: formData.get('hips'),
        arm: formData.get('arm'),
        thigh: formData.get('thigh'),
        bodyFat: formData.get('bodyFat'),
        notes: formData.get('notes')
    };

    try {
        if (progressFormState?.mode === 'edit') {
            await crmApi.updateProgressMeasurement(progressFormState.measurementId, measurementData);
        } else {
            await crmApi.createProgressMeasurement(measurementData);
        }

        progressFormState = null;
        renderClientProfile(currentClientId, 'progress');
        document.dispatchEvent(new CustomEvent('data-changed'));
    } catch (error) {
        console.error('saveProgressMeasurement failed:', error);
        form.querySelector('[data-progress-form-error]').textContent = getFriendlyErrorMessage(error, 'Не удалось сохранить замер.');
    }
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

function createProfileTabs(activeTab) {
    const tabs = [
        { id: 'overview', label: 'Обзор' },
        { id: 'program', label: 'Программа' },
        { id: 'journal', label: 'Журнал' },
        { id: 'payments', label: 'Пакеты' },
        { id: 'progress', label: 'Прогресс' }
    ];

    return `
        <nav class="client-profile__tabs" aria-label="Разделы карточки клиента">
            ${tabs.map(tab => `
                <button class="client-profile__tab ${tab.id === activeTab ? 'client-profile__tab--active' : ''}" type="button" data-profile-tab="${tab.id}">
                    ${tab.label}
                </button>
            `).join('')}
        </nav>
    `;
}

async function createProfileTabContent(client, dashboard) {
    if (activeProfileTab === 'program') {
        return createTrainingProgramSection(client);
    }

    if (activeProfileTab === 'journal') {
        return createWorkoutLogSection(client);
    }

    if (activeProfileTab === 'payments') {
        return createPaymentsTab(client, dashboard);
    }

    if (activeProfileTab === 'progress') {
        return await createProgressTab(client);
    }

    return await createOverviewTab(client, dashboard);
}

async function createOverviewTab(client, dashboard) {
    const nextWorkout = await getNextScheduledWorkout(client.id);
    const status = dashboard.status;
    const packageProgress = getPackageProgress(client);

    return `
        <section class="client-profile__tab-panel">
            <div class="client-profile__grid">
                <section class="client-profile__panel client-profile__panel--main">
                    <h3 class="client-profile__section-title">Обзор</h3>
                    <div class="client-profile__fields">
                        ${createField('Цель', formatGoal(client.goal))}
                        ${createField('Телефон', client.phone || 'Не указан')}
                        ${createField('Заметки', client.notes || 'Нет заметок', true)}
                    </div>
                </section>

                <section class="client-profile__panel">
                    <h3 class="client-profile__section-title">Пакет</h3>
                    ${packageProgress ? `
                        <div class="client-profile__metrics">
                            ${createMetric('Осталось', packageProgress.remaining)}
                            ${createMetric('Всего', packageProgress.total)}
                        </div>
                        <div class="card__progress">
                            <div class="card__progress-bar" style="width: ${packageProgress.percent}%;"></div>
                        </div>
                    ` : ''}
                    <div class="client-profile__fields">
                        ${createField('Описание', formatPackageSummary(client))}
                        ${packageHasDateLimit(client) ? createField('Дата окончания', formatDate(getPackageEndDate(client))) : ''}
                        ${createField('Статус', status.label)}
                    </div>
                    ${status.status === 'none' ? createInlineEmptyState('Пакет не заполнен', 'Выберите тип пакета и заполните нужные поля.', 'Добавить пакет', 'renew-subscription') : ''}
                </section>

                <section class="client-profile__panel">
                    <h3 class="client-profile__section-title">Ближайшая тренировка</h3>
                    ${nextWorkout ? createNextWorkout(nextWorkout) : '<p class="client-profile__muted">Ближайших тренировок нет.</p>'}
                </section>
            </div>
        </section>
    `;
}

function createPaymentsTab(client, dashboard) {
    const packageProgress = getPackageProgress(client);
    const hasPackage = dashboard.status.status !== 'none';

    return `
        <section class="client-profile__panel client-profile__tab-panel">
            <div class="program-section__header">
                <div>
                    <h3 class="client-profile__section-title">Пакет клиента</h3>
                    <p class="program-section__subtitle">Тренировки, срок действия и статус</p>
                </div>
                <button class="button button--primary button--sm" type="button" data-profile-action="renew-subscription">
                    Добавить пакет
                </button>
            </div>
            ${hasPackage ? `
                <div class="client-profile__fields">
                    ${createField('Описание', formatPackageSummary(client))}
                    ${packageProgress ? createField('Осталось', `${packageProgress.remaining} из ${packageProgress.total}`) : ''}
                    ${packageHasDateLimit(client) ? createField('Дата окончания', formatDate(getPackageEndDate(client))) : createField('Срок', 'Без срока')}
                    ${createField('Статус', dashboard.status.label)}
                </div>
                ${packageProgress ? `
                    <div class="card__progress">
                        <div class="card__progress-bar" style="width: ${packageProgress.percent}%;"></div>
                    </div>
                ` : ''}
            ` : createEmptyState({
                title: 'У клиента пока нет пакета',
                description: 'Добавьте пакет тренировок, период или пакет со сроком.',
                marker: '▣',
                primary: {
                    label: 'Добавить пакет',
                    attrs: 'data-profile-action="renew-subscription"'
                },
                className: 'empty-state--compact'
            })}
        </section>
    `;
}

async function createProgressTab(client) {
    const measurements = await crmApi.getClientProgressMeasurements(client.id);
    const latest = measurements[0] || null;
    const oldest = measurements[measurements.length - 1] || null;

    return `
        <section class="client-profile__panel client-profile__tab-panel client-profile__panel--progress" data-profile-section="progress">
            <div class="program-section__header">
                <div>
                    <h3 class="client-profile__section-title">Прогресс</h3>
                    <p class="program-section__subtitle">Замеры тела и динамика клиента</p>
                </div>
                <button class="button button--primary button--sm" type="button" data-progress-action="show-add-measurement">
                    Добавить замер
                </button>
            </div>

            ${progressFormState ? createProgressForm(measurements) : ''}

            ${measurements.length === 0
                ? createProgressEmptyState()
                : `
                    ${createCurrentProgress(latest)}
                    ${createProgressDynamics(latest, oldest, measurements.length)}
                    ${createProgressHistory(measurements)}
                `}
        </section>
    `;
}

function createProgressEmptyState() {
    return `
        <div class="profile-empty">
            <div>
                <strong>Замеров пока нет</strong>
                <p>Добавьте первый замер, чтобы видеть динамику веса и объёмов клиента.</p>
            </div>
            <button class="button button--primary" type="button" data-progress-action="show-add-measurement">
                Добавить замер
            </button>
        </div>
    `;
}

function createCurrentProgress(latest) {
    const metrics = getFilledProgressMetrics(latest);

    return `
        <section class="progress-latest">
            <div class="progress-section-heading">
                <h4>Последний замер</h4>
                <time datetime="${escapeAttribute(latest.date)}">${formatDate(latest.date)}</time>
            </div>
            ${metrics.length
                ? createProgressMetricsGrid(metrics, 'progress-latest__grid')
                : '<p class="progress-empty-note">В этом замере нет числовых показателей.</p>'}
            ${latest.notes ? createProgressNotes(latest.notes) : ''}
        </section>
    `;
}

function createProgressStatCard(label, value, className = '') {
    return `
        <article class="progress-stat ${className}">
            <span>${label}</span>
            <strong>${escapeHtml(value)}</strong>
        </article>
    `;
}

function createProgressDynamics(latest, oldest, measurementsCount) {
    const comparableMetrics = measurementsCount >= 2
        ? getComparableProgressMetrics(latest, oldest)
        : [];

    if (!comparableMetrics.length) {
        return `
            <section class="progress-dynamics progress-dynamics--empty">
                <h4>Динамика</h4>
                <p>Добавьте одинаковые показатели в нескольких замерах, чтобы увидеть динамику.</p>
            </section>
        `;
    }

    return `
        <section class="progress-dynamics">
            <h4>Динамика</h4>
            <div class="progress-stats" aria-label="Динамика прогресса">
                ${comparableMetrics.map(metric => createProgressStatCard(
                    metric.label,
                    formatDelta(metric.delta, metric.unit),
                    getDeltaClass(metric.delta)
                )).join('')}
            </div>
        </section>
    `;
}

function createProgressHistory(measurements) {
    return `
        <section class="progress-history">
            <div class="progress-section-heading">
                <h4>История замеров</h4>
                <span>${measurements.length}</span>
            </div>
            <div class="progress-measurements">
                ${measurements.map(createProgressMeasurementCard).join('')}
            </div>
        </section>
    `;
}

function createProgressMetric(label, value, unit) {
    return `
        <div class="progress-metric">
            <span>${label}</span>
            <strong>${formatMeasurementValue(value, unit)}</strong>
        </div>
    `;
}

function createProgressMetricsGrid(metrics, className) {
    return `
        <div class="${className}">
            ${metrics.map(metric => createProgressMetric(metric.label, metric.value, metric.unit)).join('')}
        </div>
    `;
}

function createProgressNotes(notes) {
    return `
        <div class="progress-measurement__notes">
            <span>Заметки</span>
            <p>${escapeHtml(notes)}</p>
        </div>
    `;
}

function getFilledProgressMetrics(measurement = {}) {
    return PROGRESS_FIELDS
        .filter(field => hasMeasurementValue(measurement[field.key]))
        .map(field => ({
            ...field,
            value: measurement[field.key]
        }));
}

function getComparableProgressMetrics(latest = {}, oldest = {}) {
    return PROGRESS_FIELDS
        .filter(field => hasMeasurementValue(latest[field.key]) && hasMeasurementValue(oldest[field.key]))
        .map(field => ({
            ...field,
            delta: getDelta(latest[field.key], oldest[field.key])
        }))
        .filter(metric => metric.delta !== null);
}

function createProgressMeasurementCard(measurement) {
    const metrics = getFilledProgressMetrics(measurement);

    return `
        <details class="progress-measurement">
            <summary class="progress-measurement__summary">
                <time datetime="${escapeAttribute(measurement.date)}">${formatDate(measurement.date)}</time>
                <span class="progress-measurement__chevron" aria-hidden="true">›</span>
            </summary>
            <div class="progress-measurement__body">
                ${metrics.length
                    ? createProgressMetricsGrid(metrics, 'progress-measurement__grid')
                    : '<p class="progress-empty-note">В этом замере нет числовых показателей.</p>'}
                ${measurement.notes ? createProgressNotes(measurement.notes) : ''}
                <div class="program-day__actions progress-measurement__actions">
                    <button class="button button--text button--sm" type="button" data-progress-action="show-edit-measurement" data-measurement-id="${measurement.id}">
                        Изменить
                    </button>
                    <button class="button button--text button--sm program-action--danger" type="button" data-progress-action="delete-measurement" data-measurement-id="${measurement.id}">
                        Удалить
                    </button>
                </div>
            </div>
        </details>
    `;
}

function createProgressForm(measurements) {
    const editingMeasurement = progressFormState?.mode === 'edit'
        ? measurements.find(measurement => measurement.id === progressFormState.measurementId)
        : null;

    return `
        <form class="program-form progress-form" data-progress-form>
            <div class="program-form__grid progress-form__grid">
                ${createProgressInput('Дата', 'date', 'date', editingMeasurement?.date || getTodayDate(), true)}
                ${createProgressInput('Вес, кг', 'weight', 'number', editingMeasurement?.weight)}
                ${createProgressInput('Грудь, см', 'chest', 'number', editingMeasurement?.chest)}
                ${createProgressInput('Талия, см', 'waist', 'number', editingMeasurement?.waist)}
                ${createProgressInput('Бёдра, см', 'hips', 'number', editingMeasurement?.hips)}
                ${createProgressInput('Рука, см', 'arm', 'number', editingMeasurement?.arm)}
                ${createProgressInput('Бедро, см', 'thigh', 'number', editingMeasurement?.thigh)}
                ${createProgressInput('Процент жира, %', 'bodyFat', 'number', editingMeasurement?.bodyFat)}
            </div>
            <label class="form__group">
                <span class="form__label">Заметки</span>
                <textarea class="input-field" name="notes" maxlength="500">${escapeHtml(editingMeasurement?.notes || '')}</textarea>
            </label>
            <p class="form__error" data-progress-form-error></p>
            <div class="program-form__actions">
                <button class="button button--secondary" type="button" data-progress-action="cancel-progress-form">
                    Отмена
                </button>
                <button class="button button--primary" type="submit">
                    ${progressFormState?.mode === 'edit' ? 'Сохранить замер' : 'Добавить замер'}
                </button>
            </div>
        </form>
    `;
}

function createProgressInput(label, name, type, value = '', required = false) {
    const numberAttrs = type === 'number' ? 'step="0.1" min="0"' : '';

    return `
        <label class="form__group">
            <span class="form__label">${label}</span>
            <input class="input-field" name="${name}" type="${type}" value="${escapeAttribute(formatInputValue(value))}" ${numberAttrs} ${required ? 'required' : ''}>
        </label>
    `;
}

function getDelta(currentValue, previousValue) {
    if (!hasMeasurementValue(currentValue) || !hasMeasurementValue(previousValue)) {
        return null;
    }

    const delta = Number(currentValue) - Number(previousValue);
    return Number.isFinite(delta) ? delta : null;
}

function hasMeasurementValue(value) {
    if (value == null || value === '') {
        return false;
    }

    return Number.isFinite(Number(value));
}

function formatMeasurementValue(value, unit) {
    if (value == null || value === '') {
        return '—';
    }

    return `${formatNumber(value)} ${unit}`;
}

function formatDelta(value, unit) {
    if (value == null) {
        return '—';
    }

    if (Number(value) === 0) {
        return `0 ${unit}`;
    }

    return `${value > 0 ? '+' : ''}${formatNumber(value)} ${unit}`;
}

function getDeltaClass(value) {
    if (value == null || Number(value) === 0) {
        return '';
    }

    return value > 0 ? 'progress-stat--up' : 'progress-stat--down';
}

function formatNumber(value) {
    const number = Number(value);

    if (!Number.isFinite(number)) {
        return '—';
    }

    return Number.isInteger(number) ? String(number) : String(Number(number.toFixed(1)));
}

function formatInputValue(value) {
    return value == null ? '' : value;
}

function createNextWorkout(workout) {
    return `
        <div class="client-profile__next-workout">
            <strong>${escapeHtml(workout.trainingDayName)}</strong>
            <span>${escapeHtml(formatScheduledWorkoutDateTime(workout.date, workout.time))}</span>
            ${workout.notes ? `<p>${escapeHtml(workout.notes)}</p>` : ''}
        </div>
    `;
}

function createClientHero(client, dashboard) {
    return `
        <header class="client-profile__hero">
            <button class="client-profile__back" type="button" data-client-profile-back aria-label="Назад к клиентам">
                ←
            </button>
            ${createAvatar(client.name, client.id)}
            <div class="client-profile__ident">
                <h2 class="client-profile__name">${escapeHtml(client.name)}</h2>
                <div class="client-profile__tags">
                    ${client.goal ? `<span class="client-profile__tag">${escapeHtml(formatGoal(client.goal))}</span>` : ''}
                    ${client.phone ? `<span class="client-profile__tag">${escapeHtml(client.phone)}</span>` : ''}
                    <span class="card__status ${dashboard.status.className}">${dashboard.status.label}</span>
                    ${client.archivedAt ? '<span class="client-profile__tag client-profile__tag--archived">В архиве</span>' : ''}
                </div>
            </div>
        </header>
    `;
}

function createQuickMetrics(client, dashboard) {
    const packageProgress = getPackageProgress(client);
    const hasPackage = dashboard.status.status !== 'none';
    const packageEndDate = getPackageEndDate(client);
    const hasDateLimit = packageHasDateLimit(client);
    const packageHint = hasPackage ? '' : 'Добавьте пакет клиенту';

    return `
        <section class="client-profile__quick-metrics client-profile__snapshot" aria-label="Краткая информация по клиенту">
            <div class="client-profile__package-summary">
                <span class="client-profile__quick-label">Пакет</span>
                <strong>${escapeHtml(getProfilePackageTitle(client, hasPackage))}</strong>
                <div class="client-profile__package-lines">
                    ${packageProgress ? `<span>Осталось: ${escapeHtml(packageProgress.remaining)} из ${escapeHtml(packageProgress.total)}</span>` : ''}
                    ${hasPackage ? `<span>Срок: ${hasDateLimit ? escapeHtml(packageEndDate ? formatDate(packageEndDate) : 'не указан') : 'без срока'}</span>` : ''}
                    ${packageHint ? `<span>${escapeHtml(packageHint)}</span>` : ''}
                </div>
                ${packageProgress ? `
                    <div class="card__progress" aria-hidden="true">
                        <div class="card__progress-bar" style="width: ${packageProgress.percent}%;"></div>
                    </div>
                ` : ''}
            </div>
            <div class="client-profile__mini-stats">
                ${createQuickMetric('Последняя тренировка', dashboard.lastTrainingDate ? formatDate(dashboard.lastTrainingDate) : 'Нет записей')}
                ${createQuickMetric('Записей в журнале', dashboard.workoutLogCount)}
            </div>
        </section>
    `;
}

function getProfilePackageTitle(client, hasPackage) {
    if (!hasPackage) {
        return 'Пакет не заполнен';
    }

    if (client.packageType === 'period') {
        return 'Период';
    }

    const total = getPackageTotalSessions(client);

    if (total) {
        return `${total} ${getPlural(total, 'тренировка', 'тренировки', 'тренировок')}`;
    }

    return formatPackageSummary(client);
}

function createQuickMetric(label, value, hint = '') {
    return `
        <article class="client-profile__quick-metric">
            <span class="client-profile__quick-label">${label}</span>
            <strong>${escapeHtml(value)}</strong>
            ${hint ? `<span>${hint}</span>` : ''}
        </article>
    `;
}

function createQuickActions(client, dashboard) {
    if (client.archivedAt) {
        return `
            <section class="client-profile__quick-actions" aria-label="Быстрые действия">
                <button class="button button--primary" type="button" data-profile-action="unarchive-client">
                    Вернуть из архива
                </button>
                <button class="button button--secondary" type="button" data-profile-action="edit-client">
                    Редакт.
                </button>
            </section>
        `;
    }

    return `
        <section class="client-profile__quick-actions" aria-label="Быстрые действия">
            <button class="button button--primary" type="button" data-profile-action="schedule-training">
                Назначить тренировку
            </button>
            <button class="button button--secondary" type="button" data-profile-action="edit-client">
                Редакт.
            </button>
            <button class="button button--secondary" type="button" data-profile-action="archive-client">
                В архив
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
                <div class="program-section__actions">
                    <button class="button button--secondary button--sm" type="button" data-program-action="show-template-picker">
                        Вставить из шаблона
                    </button>
                    <button class="button button--secondary button--sm" type="button" data-program-action="add-day">
                        Добавить день
                    </button>
                </div>
            </div>
            ${createProgramTemplatePicker()}
            ${days.length === 0 ? createProgramEmptyState() : createTrainingDays(days)}
        </section>
    `;
}

function createProgramTemplatePicker() {
    if (!programTemplatePickerState) {
        return '';
    }

    const templates = Array.isArray(programTemplatePickerState.templates)
        ? programTemplatePickerState.templates
        : [];

    if (programTemplatePickerState.error) {
        return `
            <div class="program-template-picker">
                <p class="form__error">${escapeHtml(programTemplatePickerState.error)}</p>
                <div class="program-form__actions">
                    <button class="button button--secondary button--sm" type="button" data-program-action="cancel-template-picker">
                        Закрыть
                    </button>
                </div>
            </div>
        `;
    }

    if (templates.length === 0) {
        return `
            <div class="program-template-picker">
                <div>
                    <strong>Шаблонов пока нет</strong>
                    <p>Создайте шаблон в разделе “Ещё”, затем вернитесь к клиенту.</p>
                </div>
                <div class="program-form__actions">
                    <a class="button button--secondary button--sm" href="#program-templates">Открыть шаблоны</a>
                    <button class="button button--text button--sm" type="button" data-program-action="cancel-template-picker">
                        Закрыть
                    </button>
                </div>
            </div>
        `;
    }

    return `
        <div class="program-template-picker">
            <div>
                <strong>Выберите шаблон</strong>
                <p>Дни из шаблона добавятся к текущей программе клиента.</p>
            </div>
            <div class="program-template-picker__list">
                ${templates.map(template => `
                    <article class="program-template-picker__item">
                        <div>
                            <strong>${escapeHtml(template.title)}</strong>
                            <span>${escapeHtml(createTemplateMeta(template))}</span>
                        </div>
                        <button class="button button--primary button--sm" type="button" data-program-action="apply-template" data-template-id="${template.id}">
                            Вставить
                        </button>
                    </article>
                `).join('')}
            </div>
            <div class="program-form__actions">
                <button class="button button--text button--sm" type="button" data-program-action="cancel-template-picker">
                    Закрыть
                </button>
            </div>
        </div>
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
                : createInlineEmptyState('В журнале пока нет тренировок', 'После завершения тренировки записи появятся здесь.', 'Назначить тренировку', 'schedule-training')}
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

    const draftEntries = ensureWorkoutLogDraftEntries(selectedDay, editingEntry, repeatEntry);
    const selectedExercise = selectedDay.exercises.find(exercise => Number(exercise.id) === Number(workoutLogFormState.selectedExerciseId));

    return `
        <form class="program-form journal-form" data-log-form>
            <div class="program-form__grid journal-form__top">
                <label class="form__group">
                    <span class="form__label">Дата</span>
                    <input class="input-field" name="date" type="date" value="${escapeAttribute(editingEntry?.date || workoutLogFormState.date || getTodayDate())}" required>
                </label>
                <label class="form__group">
                    <span class="form__label">Выберите тренировочный день</span>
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
                    : selectedExercise
                        ? createWorkoutLogExercisePanel(selectedExercise, selectedDay.id, editingEntry, log, draftEntries)
                        : createWorkoutLogExerciseList(selectedDay, draftEntries)}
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

function createWorkoutLogExerciseList(day, draftEntries) {
    return `
        <section class="journal-exercise-picker" aria-label="Упражнения">
            <div class="journal-exercise-picker__header">
                <h4>Упражнения</h4>
                <span>${day.exercises.length} ${getPlural(day.exercises.length, 'упражнение', 'упражнения', 'упражнений')}</span>
            </div>
            <div class="journal-exercise-list">
                ${day.exercises.map(exercise => createWorkoutLogExerciseCard(exercise, draftEntries)).join('')}
            </div>
        </section>
    `;
}

function createWorkoutLogExerciseCard(exercise, draftEntries) {
    const draftEntry = draftEntries[getWorkoutDraftExerciseKey(exercise.id)] || createEmptyWorkoutDraftEntry();
    const setsCount = draftEntry.sets.length;

    return `
        <button class="journal-exercise-card" type="button" data-log-action="open-exercise" data-exercise-id="${exercise.id}">
            <span>
                <strong>${escapeHtml(exercise.name)}</strong>
                <small>${setsCount > 0
                    ? `${setsCount} ${getPlural(setsCount, 'подход', 'подхода', 'подходов')} сегодня`
                    : 'Нажмите, чтобы записать подходы'}</small>
            </span>
            <span class="journal-exercise-card__chevron" aria-hidden="true">›</span>
        </button>
    `;
}

function createWorkoutLogExercisePanel(exercise, dayId, editingEntry, log, draftEntries) {
    const draftEntry = draftEntries[getWorkoutDraftExerciseKey(exercise.id)] || createEmptyWorkoutDraftEntry();
    const previousResult = getPreviousExerciseResult(log, exercise, editingEntry?.id, { dayId });
    const previousSets = parseWorkoutResultSets(previousResult);

    return `
        <section class="journal-exercise-panel" data-log-exercise-panel data-exercise-id="${exercise.id}">
            <button class="button button--text button--sm journal-exercise-panel__back" type="button" data-log-action="back-to-exercises">
                Назад к упражнениям
            </button>
            <div class="journal-exercise-panel__header">
                <h4>${escapeHtml(exercise.name)}</h4>
                ${exercise.sets ? `<span>План: ${exercise.sets} ${getPlural(Number(exercise.sets), 'подход', 'подхода', 'подходов')}</span>` : ''}
            </div>

            <div class="journal-sets-block">
                <h5>Сегодня</h5>
                ${draftEntry.sets.length > 0
                    ? createWorkoutSetList(draftEntry.sets, exercise.id, { editable: true })
                    : '<p class="journal-sets-block__empty">Добавленные подходы появятся здесь.</p>'}
            </div>

            <div class="journal-set-entry">
                <label class="form__group">
                    <span class="form__label">Вес, кг</span>
                    <input class="input-field" type="text" inputmode="decimal" placeholder="17.5" data-set-weight>
                </label>
                <label class="form__group">
                    <span class="form__label">Повторы</span>
                    <input class="input-field" type="text" inputmode="numeric" placeholder="6" data-set-reps>
                </label>
                <button class="button button--primary journal-set-entry__button" type="button" data-log-action="add-set" data-exercise-id="${exercise.id}" aria-label="Добавить подход">
                    <span aria-hidden="true">+</span>
                    <span>Добавить подход</span>
                </button>
                <p class="form__error journal-set-entry__error" data-set-error></p>
            </div>

            <label class="form__group">
                <span class="form__label">Заметка к упражнению</span>
                <input class="input-field" name="comment-${exercise.id}" type="text" value="${escapeAttribute(draftEntry.comment)}">
            </label>

            <div class="journal-sets-block journal-sets-block--previous">
                <h5>В прошлый раз</h5>
                ${previousSets.length > 0
                    ? createWorkoutSetList(previousSets, exercise.id)
                    : '<p class="journal-sets-block__empty">По этому упражнению ещё нет прошлых записей.</p>'}
            </div>
        </section>
    `;
}

function createWorkoutSetList(sets, exerciseId, options = {}) {
    return `
        <ol class="journal-set-list">
            ${sets.map((set, index) => `
                <li class="journal-set-list__item">
                    <span>${index + 1} подход — ${escapeHtml(formatWorkoutSet(set))}</span>
                    ${options.editable ? `
                        <button class="button button--text button--sm program-action--danger" type="button" data-log-action="delete-set" data-exercise-id="${exerciseId}" data-set-index="${index}">
                            Удалить
                        </button>
                    ` : ''}
                </li>
            `).join('')}
        </ol>
    `;
}

function ensureWorkoutLogDraftEntries(selectedDay, editingEntry = null, repeatEntry = null) {
    if (!workoutLogFormState || !selectedDay) {
        return {};
    }

    const draftKey = [
        workoutLogFormState.mode || 'add',
        editingEntry?.id || '',
        selectedDay.id,
        repeatEntry?.id || ''
    ].join(':');

    if (workoutLogFormState.draftKey !== draftKey || !workoutLogFormState.exerciseEntries) {
        workoutLogFormState.draftKey = draftKey;
        workoutLogFormState.exerciseEntries = {};

        selectedDay.exercises.forEach(exercise => {
            const result = editingEntry?.exercises?.find(item => item.programExerciseId === exercise.id) || null;
            const repeatedResult = repeatEntry?.exercises?.find(item => isProgramExerciseMatch(item, exercise)) || null;
            const sourceResult = result || repeatedResult;

            workoutLogFormState.exerciseEntries[getWorkoutDraftExerciseKey(exercise.id)] = {
                sets: parseWorkoutResultSets(sourceResult),
                comment: sourceResult?.comment || ''
            };
        });
    }

    return workoutLogFormState.exerciseEntries;
}

function addWorkoutDraftSet(exerciseId, set) {
    if (!workoutLogFormState) {
        return;
    }

    const key = getWorkoutDraftExerciseKey(exerciseId);
    const entries = workoutLogFormState.exerciseEntries || {};
    const entry = entries[key] || createEmptyWorkoutDraftEntry();

    entries[key] = {
        ...entry,
        sets: [
            ...entry.sets,
            {
                weight: normalizeWorkoutSetValue(set.weight),
                reps: normalizeWorkoutSetValue(set.reps)
            }
        ]
    };
    workoutLogFormState.exerciseEntries = entries;
}

function removeWorkoutDraftSet(exerciseId, setIndex) {
    if (!workoutLogFormState?.exerciseEntries) {
        return;
    }

    const key = getWorkoutDraftExerciseKey(exerciseId);
    const entry = workoutLogFormState.exerciseEntries[key];

    if (!entry) {
        return;
    }

    workoutLogFormState.exerciseEntries[key] = {
        ...entry,
        sets: entry.sets.filter((_, index) => index !== setIndex)
    };
}

function collectPendingWorkoutSet(form) {
    const panel = form.querySelector('[data-log-exercise-panel]');

    if (!panel) {
        return;
    }

    syncWorkoutDraftCommentFromPanel(panel);

    const exerciseId = Number(panel.dataset.exerciseId);
    const weight = normalizeWorkoutSetValue(panel.querySelector('[data-set-weight]')?.value);
    const reps = normalizeWorkoutSetValue(panel.querySelector('[data-set-reps]')?.value);

    if (!exerciseId || (!weight && !reps)) {
        return;
    }

    addWorkoutDraftSet(exerciseId, { weight, reps });
}

function syncWorkoutDraftCommentFromPanel(panel) {
    const exerciseId = Number(panel?.dataset.exerciseId);

    if (!exerciseId || !workoutLogFormState?.exerciseEntries) {
        return;
    }

    const key = getWorkoutDraftExerciseKey(exerciseId);
    const entry = workoutLogFormState.exerciseEntries[key] || createEmptyWorkoutDraftEntry();
    const commentInput = panel.querySelector(`[name="comment-${exerciseId}"]`);

    workoutLogFormState.exerciseEntries[key] = {
        ...entry,
        comment: normalizeWorkoutSetValue(commentInput?.value)
    };
}

function createWorkoutLogExercisePayload(exercise, draftEntry = createEmptyWorkoutDraftEntry()) {
    const sets = Array.isArray(draftEntry.sets) ? draftEntry.sets : [];

    return {
        programExerciseId: exercise.id,
        name: exercise.name,
        actualSets: sets.length > 0 ? String(sets.length) : '',
        actualWeight: sets.map(set => set.weight).filter(Boolean).join(', '),
        actualReps: sets.map(set => set.reps).filter(Boolean).join(', '),
        comment: draftEntry.comment || ''
    };
}

function parseWorkoutResultSets(result) {
    if (!result) {
        return [];
    }

    const weights = splitWorkoutResultValues(result.actualWeight);
    const reps = splitWorkoutResultValues(result.actualReps);
    const setCount = getWorkoutSetCount(result.actualSets, weights, reps);

    return Array.from({ length: setCount }, (_, index) => ({
        weight: weights[index] || (weights.length === 1 ? weights[0] : ''),
        reps: reps[index] || (reps.length === 1 ? reps[0] : '')
    })).filter(set => set.weight || set.reps);
}

function splitWorkoutResultValues(value) {
    return String(value || '')
        .split(/[,;\n]+/)
        .map(item => item.trim())
        .filter(Boolean);
}

function getWorkoutSetCount(rawSets, weights, reps) {
    const parsedSets = String(rawSets || '').match(/\d+/);
    const countFromSets = parsedSets ? Number(parsedSets[0]) : 0;
    const count = Math.max(countFromSets, weights.length, reps.length);

    if (count > 0) {
        return count;
    }

    return weights.length > 0 || reps.length > 0 ? 1 : 0;
}

function formatWorkoutSet(set) {
    const weight = normalizeWorkoutSetValue(set.weight);
    const reps = normalizeWorkoutSetValue(set.reps);

    if (weight && reps) {
        return `${weight} кг × ${reps}`;
    }

    if (weight) {
        return `${weight} кг`;
    }

    if (reps) {
        return `${reps} повторов`;
    }

    return 'данные не указаны';
}

function createEmptyWorkoutDraftEntry() {
    return {
        sets: [],
        comment: ''
    };
}

function getWorkoutDraftExerciseKey(exerciseId) {
    return String(Number(exerciseId) || exerciseId || '');
}

function normalizeWorkoutSetValue(value) {
    return String(value || '').trim();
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
    return createEmptyState({
        title: 'Программа пока не составлена',
        description: 'Создайте программу с нуля или вставьте готовый шаблон.',
        icon: 'templates',
        primary: {
            label: 'Создать программу',
            attrs: 'data-program-action="add-day"'
        },
        secondary: {
            label: 'Вставить из шаблона',
            attrs: 'data-program-action="show-template-picker"',
            className: 'button button--secondary'
        },
        className: 'program-empty program-empty--action'
    });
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

async function hydratePendingScheduledWorkout(client) {
    if (workoutLogFormState) {
        return;
    }

    const scheduledWorkoutId = scheduledWorkoutStore.consumePendingScheduledWorkoutId();
    let scheduledWorkout = null;

    if (scheduledWorkoutId) {
        try {
            scheduledWorkout = await crmApi.getScheduledWorkoutById(scheduledWorkoutId);
        } catch {
            scheduledWorkout = null;
        }
    }

    if (!scheduledWorkout || Number(scheduledWorkout.clientId) !== Number(client.id)) {
        return;
    }

    const fallbackDay = getFirstDayWithExercises(client);
    activeProfileTab = 'journal';
    updateProfileHash();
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
        return createEmptyState({
            title: 'В этом дне пока нет упражнений',
            description: 'Добавьте упражнения или используйте подсказки из справочника.',
            marker: '+',
            primary: {
                label: 'Добавить упражнение',
                attrs: `data-program-action="show-add-exercise" data-day-id="${day.id}"`
            },
            className: 'empty-state--compact program-day__empty'
        });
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
                    <input class="input-field" name="name" type="text" value="${escapeAttribute(exercise?.name || '')}" data-exercise-autocomplete required>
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

function getDefaultTrainingDayName(trainingDays = []) {
    const nextIndex = Array.isArray(trainingDays) ? trainingDays.length + 1 : 1;
    return `День ${nextIndex}`;
}

function getWorkoutLog(client) {
    return Array.isArray(client?.workoutLog) ? client.workoutLog : [];
}

async function getClientProfileData(clientId) {
    const client = await crmApi.getClientById(Number(clientId));

    if (!client) {
        return null;
    }

    const trainingProgram = await crmApi.getClientProgram(Number(client.id));
    const workoutLog = await crmApi.getWorkoutLogs(Number(client.id));
    return {
        ...client,
        trainingProgram,
        workoutLog
    };
}

async function getNextScheduledWorkout(clientId) {
    const now = new Date();

    return (await crmApi.getScheduledWorkouts())
        .filter(workout => Number(workout.clientId) === Number(clientId))
        .filter(workout => workout.status === 'scheduled')
        .filter(workout => new Date(`${workout.date}T${workout.time || '00:00'}`).getTime() >= now.getTime())
        .sort((first, second) => `${first.date} ${first.time}`.localeCompare(`${second.date} ${second.time}`))[0] || null;
}

function normalizeProfileTab(tab) {
    return PROFILE_TABS.includes(tab) ? tab : 'overview';
}

function updateProfileHash() {
    if (!currentClientId) {
        return;
    }

    const nextHash = `#client-${currentClientId}?tab=${activeProfileTab}`;

    if (window.location.hash !== nextHash) {
        history.replaceState(null, '', nextHash);
    }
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

function createTemplateMeta(template) {
    const days = Array.isArray(template.days) ? template.days : [];
    const dayCount = Number(template.dayCount) || days.length;
    const exerciseCount = Number(template.exerciseCount)
        || days.reduce((sum, day) => sum + (Array.isArray(day.exercises) ? day.exercises.length : 0), 0);
    const meta = `${dayCount} ${getPlural(dayCount, 'день', 'дня', 'дней')} · ${exerciseCount} ${getPlural(exerciseCount, 'упражнение', 'упражнения', 'упражнений')}`;

    return template.category ? `${template.category} · ${meta}` : meta;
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
