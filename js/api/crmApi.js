import * as clientStore from '../storage/clientStore.js';
import * as storage from '../storage/localStorage.js';
import * as reminders from '../utils/reminders.js';
import * as backup from '../utils/backup.js';
import * as auth from '../utils/auth.js';
import {
    createPackageAliases,
    getPackageRemainingSessions,
    getPackageTotalSessions,
    packageHasSessionLimit
} from '../utils/packageUtils.js';

const DEFAULT_API_BASE_URL = 'https://fit-crm.onrender.com';

async function getClients(params = {}) {
    const query = createQueryString(params);
    const status = normalizeClientListStatus(params.status);
    const clients = await request(`/clients${query}`);
    const normalizedClients = clients.map(normalizeBackendClient);
    syncClientCache(normalizedClients, { replace: status === 'active' });
    return normalizedClients;
}

async function getClientById(clientId) {
    const client = await request(`/clients/${Number(clientId)}`);
    const normalizedClient = normalizeBackendClient(client);
    syncClientCache([normalizedClient]);
    return normalizedClient;
}

async function createClient(data) {
    const client = await request('/clients', {
        method: 'POST',
        body: toBackendClientPayload(data)
    });
    const normalizedClient = normalizeBackendClient(client);
    syncClientCache([normalizedClient]);
    return normalizedClient;
}

async function updateClient(clientId, updates) {
    const client = await request(`/clients/${Number(clientId)}`, {
        method: 'PATCH',
        body: toBackendClientPayload(updates, { partial: true })
    });
    const normalizedClient = normalizeBackendClient(client);
    syncClientCache([normalizedClient]);
    return normalizedClient;
}

async function deleteClient(clientId) {
    await request(`/clients/${Number(clientId)}`, { method: 'DELETE' });
    removeClientFromCache(Number(clientId));
    return true;
}

async function archiveClient(clientId) {
    const client = await request(`/clients/${Number(clientId)}/archive`, { method: 'PATCH' });
    const normalizedClient = normalizeBackendClient(client);
    removeClientFromCache(Number(clientId));
    return normalizedClient;
}

async function unarchiveClient(clientId) {
    const client = await request(`/clients/${Number(clientId)}/unarchive`, { method: 'PATCH' });
    const normalizedClient = normalizeBackendClient(client);
    syncClientCache([normalizedClient]);
    return normalizedClient;
}

async function getClientSubscriptionStatus(client) {
    return clientStore.getClientSubscriptionStatus(client);
}

async function getScheduledWorkouts() {
    const workouts = await request('/scheduled-workouts');
    const normalizedWorkouts = workouts.map(normalizeBackendScheduledWorkout);
    syncScheduledWorkoutCache(normalizedWorkouts, { replace: true });
    return normalizedWorkouts;
}

async function getScheduledWorkoutById(id) {
    const workout = await request(`/scheduled-workouts/${Number(id)}`);
    const normalizedWorkout = normalizeBackendScheduledWorkout(workout);
    syncScheduledWorkoutCache([normalizedWorkout]);
    return normalizedWorkout;
}

async function createScheduledWorkout(data) {
    const workout = await request('/scheduled-workouts', {
        method: 'POST',
        body: toBackendScheduledWorkoutPayload(data)
    });
    const normalizedWorkout = normalizeBackendScheduledWorkout(workout);
    syncScheduledWorkoutCache([normalizedWorkout]);
    return normalizedWorkout;
}

async function updateScheduledWorkout(id, updates) {
    const workout = await request(`/scheduled-workouts/${Number(id)}`, {
        method: 'PATCH',
        body: toBackendScheduledWorkoutPayload(updates, { partial: true })
    });
    const normalizedWorkout = normalizeBackendScheduledWorkout(workout);
    syncScheduledWorkoutCache([normalizedWorkout]);
    return normalizedWorkout;
}

async function deleteScheduledWorkout(id, options = {}) {
    const workout = await getScheduledWorkoutById(id);

    if (options.returnCompletedTraining && workout?.status === 'completed' && workout?.chargedSubscription) {
        await returnClientTraining(workout.clientId);
    }

    await request(`/scheduled-workouts/${Number(id)}`, { method: 'DELETE' });
    removeScheduledWorkoutFromCache(Number(id));
    return true;
}

async function completeScheduledWorkout(id) {
    const workout = await getScheduledWorkoutById(id);

    if (!workout) {
        throw new Error('Тренировка в расписании не найдена');
    }

    let warning = '';
    let chargedSubscription = Boolean(workout.chargedSubscription);

    if (workout.status !== 'completed') {
        const client = await getClientById(workout.clientId);
        const trainingsLeft = getPackageRemainingSessions(client) || 0;

        if (client && packageHasSessionLimit(client) && trainingsLeft > 0) {
            await updateClient(workout.clientId, {
                remainingSessions: trainingsLeft - 1
            });
            chargedSubscription = true;
        } else if (client && !packageHasSessionLimit(client)) {
            chargedSubscription = false;
        } else {
            warning = 'В пакете клиента закончились тренировки. Тренировка завершена без списания занятия.';
        }
    }

    const completedWorkout = await updateScheduledWorkout(id, {
        status: 'completed',
        completedAt: new Date().toISOString(),
        chargedSubscription
    });

    return {
        workout: completedWorkout,
        warning
    };
}

async function getProgressMeasurements() {
    const clients = await getClients();
    const measurements = (await Promise.all(
        clients.map(client => getClientProgressMeasurements(client.id))
    )).flat();

    syncProgressMeasurementsCache(measurements, { replace: true });
    return measurements;
}

async function getClientProgressMeasurements(clientId) {
    const measurements = await request(`/clients/${Number(clientId)}/progress`);
    const normalizedMeasurements = measurements.map(normalizeBackendProgressMeasurement);
    syncProgressMeasurementsCache(normalizedMeasurements, { clientId: Number(clientId) });
    return normalizedMeasurements;
}

async function createProgressMeasurement(data) {
    const measurement = await request(`/clients/${Number(data.clientId)}/progress`, {
        method: 'POST',
        body: toBackendProgressMeasurementPayload(data)
    });
    const normalizedMeasurement = normalizeBackendProgressMeasurement(measurement);
    syncProgressMeasurementsCache([normalizedMeasurement]);
    return normalizedMeasurement;
}

async function updateProgressMeasurement(id, updates) {
    const measurement = await request(`/progress/${Number(id)}`, {
        method: 'PATCH',
        body: toBackendProgressMeasurementPayload(updates, { partial: true })
    });
    const normalizedMeasurement = normalizeBackendProgressMeasurement(measurement);
    syncProgressMeasurementsCache([normalizedMeasurement]);
    return normalizedMeasurement;
}

async function deleteProgressMeasurement(id) {
    await request(`/progress/${Number(id)}`, { method: 'DELETE' });
    removeProgressMeasurementFromCache(Number(id));
    return true;
}

async function getClientProgram(clientId) {
    const program = await request(`/clients/${Number(clientId)}/program`);
    let normalizedProgram = program.map(normalizeBackendTrainingDay);

    if (normalizedProgram.length === 0) {
        const cachedProgram = getCachedTrainingProgram(clientId);

        if (cachedProgram.length > 0 && !hasLegacyMigrationCompleted('training_programs', clientId)) {
            normalizedProgram = await migrateCachedTrainingProgram(clientId, cachedProgram);
            markLegacyMigrationCompleted('training_programs', clientId);
        }
    } else {
        markLegacyMigrationCompleted('training_programs', clientId);
    }

    syncTrainingProgramCache(Number(clientId), normalizedProgram, { replace: true });
    return normalizedProgram;
}

async function createTrainingDay(clientId, data = {}) {
    const day = await request(`/clients/${Number(clientId)}/program/days`, {
        method: 'POST',
        body: toBackendTrainingDayPayload(data)
    });
    const normalizedDay = normalizeBackendTrainingDay(day);
    syncTrainingProgramCache(Number(clientId), [normalizedDay]);
    return normalizedDay;
}

async function updateTrainingDay(dayId, updates) {
    const day = await request(`/program-days/${Number(dayId)}`, {
        method: 'PATCH',
        body: toBackendTrainingDayPayload(updates, { partial: true })
    });
    const normalizedDay = normalizeBackendTrainingDay(day);
    syncTrainingProgramCache(normalizedDay.clientId, [normalizedDay]);
    return normalizedDay;
}

async function deleteTrainingDay(dayId) {
    await request(`/program-days/${Number(dayId)}`, { method: 'DELETE' });
    removeTrainingDayFromCache(Number(dayId));
    return true;
}

async function createProgramExercise(dayId, data = {}) {
    const exercise = await request(`/program-days/${Number(dayId)}/exercises`, {
        method: 'POST',
        body: toBackendProgramExercisePayload(data)
    });
    const normalizedExercise = normalizeBackendProgramExercise(exercise);
    addProgramExerciseToCache(Number(dayId), normalizedExercise);
    return normalizedExercise;
}

async function updateProgramExercise(exerciseId, updates) {
    const exercise = await request(`/program-exercises/${Number(exerciseId)}`, {
        method: 'PATCH',
        body: toBackendProgramExercisePayload(updates, { partial: true })
    });
    const normalizedExercise = normalizeBackendProgramExercise(exercise);
    updateProgramExerciseInCache(Number(exerciseId), normalizedExercise);
    return normalizedExercise;
}

async function deleteProgramExercise(exerciseId) {
    await request(`/program-exercises/${Number(exerciseId)}`, { method: 'DELETE' });
    removeProgramExerciseFromCache(Number(exerciseId));
    return true;
}

async function getProgramTemplates() {
    const templates = await request('/api/program-templates');
    return Array.isArray(templates) ? templates.map(normalizeProgramTemplate) : [];
}

async function getProgramTemplate(id) {
    const template = await request(`/api/program-templates/${Number(id)}`);
    return normalizeProgramTemplate(template);
}

async function createProgramTemplate(data = {}) {
    const template = await request('/api/program-templates', {
        method: 'POST',
        body: toBackendProgramTemplatePayload(data)
    });
    return normalizeProgramTemplate(template);
}

async function updateProgramTemplate(id, data = {}) {
    const template = await request(`/api/program-templates/${Number(id)}`, {
        method: 'PATCH',
        body: toBackendProgramTemplatePayload(data)
    });
    return normalizeProgramTemplate(template);
}

async function deleteProgramTemplate(id) {
    await request(`/api/program-templates/${Number(id)}`, { method: 'DELETE' });
    return true;
}

async function applyProgramTemplateToClient(clientId, templateId) {
    const days = await request(`/api/clients/${Number(clientId)}/programs/from-template`, {
        method: 'POST',
        body: {
            templateId: Number(templateId)
        }
    });
    const normalizedDays = Array.isArray(days) ? days.map(normalizeBackendTrainingDay) : [];
    syncTrainingProgramCache(Number(clientId), normalizedDays);
    return normalizedDays;
}

async function getWorkoutLogs(clientId) {
    const logs = await request(`/clients/${Number(clientId)}/workout-logs`);
    let normalizedLogs = logs.map(normalizeBackendWorkoutLog);

    if (normalizedLogs.length === 0) {
        const cachedLogs = getCachedWorkoutLogs(clientId);

        if (cachedLogs.length > 0 && !hasLegacyMigrationCompleted('workout_logs', clientId)) {
            normalizedLogs = await migrateCachedWorkoutLogs(clientId, cachedLogs);
            markLegacyMigrationCompleted('workout_logs', clientId);
        }
    } else {
        markLegacyMigrationCompleted('workout_logs', clientId);
    }

    syncWorkoutLogCache(Number(clientId), normalizedLogs, { replace: true });
    return normalizedLogs;
}

async function getWorkoutLogById(id) {
    const log = await request(`/workout-logs/${Number(id)}`);
    const normalizedLog = normalizeBackendWorkoutLog(log);
    syncWorkoutLogCache(normalizedLog.clientId, [normalizedLog]);
    return normalizedLog;
}

async function createWorkoutLog(clientId, data) {
    const log = await request(`/clients/${Number(clientId)}/workout-logs`, {
        method: 'POST',
        body: toBackendWorkoutLogPayload(data)
    });
    const normalizedLog = normalizeBackendWorkoutLog(log);
    syncWorkoutLogCache(Number(clientId), [normalizedLog]);
    return normalizedLog;
}

async function updateWorkoutLog(id, updates) {
    const log = await request(`/workout-logs/${Number(id)}`, {
        method: 'PATCH',
        body: toBackendWorkoutLogPayload(updates, { partial: true })
    });
    const normalizedLog = normalizeBackendWorkoutLog(log);
    syncWorkoutLogCache(normalizedLog.clientId, [normalizedLog]);
    return normalizedLog;
}

async function deleteWorkoutLog(id) {
    const log = await getWorkoutLogById(id);
    await request(`/workout-logs/${Number(id)}`, { method: 'DELETE' });
    removeWorkoutLogFromCache(log.clientId, Number(id));
    return true;
}

async function getReminders() {
    const [clients, scheduledWorkouts, readReminderIds] = await Promise.all([
        getClients(),
        getScheduledWorkouts(),
        getReadReminders()
    ]);

    return reminders.getReminders({ clients, scheduledWorkouts, readReminderIds });
}

async function getUnreadRemindersCount() {
    const reminderList = await getReminders();
    return reminderList.filter(reminder => !reminder.isRead).length;
}

async function getReadReminders() {
    try {
        const readReminderIds = await request('/reminders/read');
        const normalizedIds = Array.isArray(readReminderIds) ? readReminderIds.map(String) : [];
        storage.saveReadReminders(normalizedIds);
        return normalizedIds;
    } catch (error) {
        console.warn('getReadReminders failed:', error);
        throw error;
    }
}

async function markReminderAsRead(reminderId) {
    try {
        const readReminderIds = await request('/reminders/read', {
            method: 'POST',
            body: { reminderId: String(reminderId || '') }
        });
        const normalizedIds = Array.isArray(readReminderIds) ? readReminderIds.map(String) : [];
        storage.saveReadReminders(normalizedIds);
        return normalizedIds;
    } catch (error) {
        console.error('markReminderAsRead failed:', error);
        throw error;
    }
}

async function markAllRemindersAsRead(reminderIds) {
    try {
        const targetIds = Array.isArray(reminderIds)
            ? reminderIds
            : (await getReminders()).map(reminder => reminder.id);
        const readReminderIds = await request('/reminders/read-all', {
            method: 'POST',
            body: { reminderIds: targetIds.map(String) }
        });
        const normalizedIds = Array.isArray(readReminderIds) ? readReminderIds.map(String) : [];
        storage.saveReadReminders(normalizedIds);
        return normalizedIds;
    } catch (error) {
        console.error('markAllRemindersAsRead failed:', error);
        throw error;
    }
}

async function clearReadReminderIds() {
    try {
        const readReminderIds = await request('/reminders/read', { method: 'DELETE' });
        const normalizedIds = Array.isArray(readReminderIds) ? readReminderIds.map(String) : [];
        storage.saveReadReminders(normalizedIds);
        return normalizedIds;
    } catch (error) {
        console.warn('clearReadReminderIds failed:', error);
        throw error;
    }
}

async function getSettings() {
    const settings = await request('/settings');
    const normalizedSettings = normalizeSettings(settings);
    storage.saveSettings(normalizedSettings);
    return normalizedSettings;
}

async function updateSettings(updates = {}) {
    const settings = await request('/settings', {
        method: 'PATCH',
        body: { data: updates }
    });
    const normalizedSettings = normalizeSettings(settings);
    storage.saveSettings(normalizedSettings);
    return normalizedSettings;
}

async function createFeedback(data = {}) {
    return request('/api/feedback', {
        method: 'POST',
        body: toBackendFeedbackPayload(data)
    });
}

async function getFeedback() {
    return request('/api/feedback');
}

async function updateFeedbackStatus(id, status) {
    return request(`/api/feedback/${Number(id)}/status`, {
        method: 'PATCH',
        body: {
            status: String(status || '').trim()
        }
    });
}

async function getExercises(params = {}) {
    const query = createQueryString(params);
    const exercises = await request(`/api/exercises${query}`);
    return Array.isArray(exercises) ? exercises.map(normalizeExercise) : [];
}

async function createExercise(data = {}) {
    const exercise = await request('/api/exercises', {
        method: 'POST',
        body: toBackendExercisePayload(data)
    });

    return normalizeExercise(exercise);
}

async function exportBackup() {
    return backup.exportBackendBackup(async () => request('/backup/export'));
}

async function importBackup(file) {
    return backup.importBackendBackup(file, async (backupData) => {
        const restoredBackup = await request('/backup/import', {
            method: 'POST',
            body: backupData
        });

        await Promise.all([
            getClients(),
            getScheduledWorkouts(),
            getReadReminders(),
            getSettings()
        ]);

        return restoredBackup;
    });
}

async function request(path, options = {}) {
    const token = auth.getToken();

    const response = await fetch(`${getApiBaseUrl()}${path}`, {
        method: options.method || 'GET',
        headers: createHeaders(token),
        body: options.body ? JSON.stringify(options.body) : undefined
    });

    const payload = response.status === 204
        ? null
        : await response.json().catch(() => ({}));

    if (response.status === 401) {
        auth.logout();
        if (typeof document !== 'undefined') {
            document.dispatchEvent(new CustomEvent('auth-required'));
        }
        throw new Error('Сессия истекла. Войдите снова.');
    }

    if (!response.ok) {
        throw new Error(payload?.error?.message || 'Ошибка запроса к серверу');
    }

    return payload?.data ?? null;
}

function createHeaders(token) {
    const headers = {
        'Content-Type': 'application/json'
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
}

function getApiBaseUrl() {
    const configuredUrl = localStorage.getItem('crm_api_base_url')
        || DEFAULT_API_BASE_URL;

    return String(configuredUrl).replace(/\/+$/, '');
}

function createQueryString(params = {}) {
    const searchParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        const normalizedValue = String(value || '').trim();
        if (normalizedValue) {
            searchParams.set(key, normalizedValue);
        }
    });

    const query = searchParams.toString();
    return query ? `?${query}` : '';
}

function normalizeExercise(exercise = {}) {
    return {
        id: Number(exercise.id),
        userId: exercise.userId === null || exercise.userId === undefined ? null : Number(exercise.userId),
        name: String(exercise.name || ''),
        muscleGroup: String(exercise.muscleGroup || ''),
        category: String(exercise.category || ''),
        equipment: String(exercise.equipment || ''),
        difficulty: String(exercise.difficulty || ''),
        isSystem: Boolean(exercise.isSystem),
        createdAt: exercise.createdAt || null,
        updatedAt: exercise.updatedAt || null
    };
}

function normalizeClientListStatus(status) {
    const normalized = String(status || 'active').trim().toLowerCase();
    return ['active', 'archived', 'all'].includes(normalized) ? normalized : 'active';
}

function toBackendExercisePayload(data = {}) {
    return {
        name: String(data.name || '').trim(),
        muscleGroup: String(data.muscleGroup || '').trim(),
        category: String(data.category || '').trim(),
        equipment: String(data.equipment || '').trim(),
        difficulty: String(data.difficulty || '').trim()
    };
}

function normalizeBackendClient(client) {
    return createPackageAliases({
        id: Number(client.id),
        name: client.name || '',
        goal: client.goal || '',
        phone: client.phone || '',
        notes: client.notes || '',
        subscriptionTitle: client.subscriptionTitle || '',
        subscriptionEnd: toDateOnly(client.subscriptionEnd),
        trainingsTotal: Number(client.trainingsTotal) || 0,
        trainingsLeft: Number(client.trainingsLeft) || 0,
        packageType: client.packageType || 'sessions_period',
        packageTitle: client.packageTitle || client.subscriptionTitle || '',
        totalSessions: normalizeNullableInteger(client.totalSessions ?? client.trainingsTotal),
        remainingSessions: normalizeNullableInteger(client.remainingSessions ?? client.trainingsLeft),
        packageStartDate: toDateOnly(client.packageStartDate),
        packageEndDate: toDateOnly(client.packageEndDate ?? client.subscriptionEnd),
        packagePrice: normalizeNullableNumber(client.packagePrice),
        packageNotes: client.packageNotes || '',
        archivedAt: client.archivedAt || null,
        trainingProgram: [],
        workoutLog: [],
        createdAt: client.createdAt || new Date().toISOString()
    });
}

function toBackendClientPayload(data = {}, options = {}) {
    const isPartial = Boolean(options.partial);
    const payload = {};

    assign(payload, data, 'name', isPartial);
    assign(payload, data, 'goal', isPartial);
    assign(payload, data, 'phone', isPartial);
    assign(payload, data, 'notes', isPartial);
    assign(payload, data, 'subscriptionTitle', isPartial);
    assign(payload, data, 'subscriptionEnd', isPartial);
    assign(payload, data, 'packageType', isPartial);
    assign(payload, data, 'packageTitle', isPartial);
    assign(payload, data, 'packageStartDate', isPartial);
    assign(payload, data, 'packageEndDate', isPartial);
    assign(payload, data, 'packageNotes', isPartial);

    if (!isPartial || data.trainingsTotal !== undefined) {
        payload.trainingsTotal = Number(data.trainingsTotal) || 0;
    }

    if (!isPartial || data.trainingsLeft !== undefined) {
        payload.trainingsLeft = Number(data.trainingsLeft) || 0;
    }

    if (!isPartial || data.totalSessions !== undefined) {
        payload.totalSessions = normalizeNullableInteger(data.totalSessions);
    }

    if (!isPartial || data.remainingSessions !== undefined) {
        payload.remainingSessions = normalizeNullableInteger(data.remainingSessions);
    }

    if (!isPartial || data.packagePrice !== undefined) {
        payload.packagePrice = normalizeNullableNumber(data.packagePrice);
    }

    return payload;
}

function assign(payload, source, key, isPartial) {
    if (!isPartial || source[key] !== undefined) {
        payload[key] = source[key] ?? '';
    }
}

function syncClientCache(backendClients, options = {}) {
    const currentClients = storage.getClients();
    const nextClientsById = new Map(currentClients.map(client => [Number(client.id), client]));
    const targetIds = new Set(backendClients.map(client => Number(client.id)));

    backendClients.forEach(client => {
        nextClientsById.set(Number(client.id), {
            ...client
        });
    });

    const nextClients = [...nextClientsById.values()]
        .filter(client => !options.replace || targetIds.has(Number(client.id)));

    storage.saveClients(nextClients);
}

function removeClientFromCache(clientId) {
    const clients = storage.getClients().filter(client => Number(client.id) !== Number(clientId));
    storage.saveClients(clients);
}

function normalizeBackendScheduledWorkout(workout) {
    return {
        id: Number(workout.id),
        clientId: Number(workout.clientId) || null,
        clientName: workout.clientName || '',
        trainingDayId: Number(workout.trainingDayId) || null,
        trainingDayName: workout.trainingDayName || 'Тренировка',
        date: toDateOnly(workout.date),
        time: workout.time || '10:00',
        status: workout.status || 'scheduled',
        notes: workout.notes || '',
        completedAt: workout.completedAt || null,
        chargedSubscription: Boolean(workout.chargedSubscription),
        createdAt: workout.createdAt || new Date().toISOString()
    };
}

function toBackendScheduledWorkoutPayload(data = {}, options = {}) {
    const isPartial = Boolean(options.partial);
    const payload = {};
    const clientId = Number(data.clientId);

    if (!isPartial || data.clientId !== undefined) {
        payload.clientId = clientId;
        const client = clientStore.getClientById(clientId);
        payload.clientName = data.clientName || client?.name || '';
    }

    if (!isPartial || data.trainingDayId !== undefined) {
        payload.trainingDayId = Number(data.trainingDayId) || null;
        payload.trainingDayName = data.trainingDayName || getTrainingDayName(clientId, payload.trainingDayId);
    }

    assign(payload, data, 'date', isPartial);
    assign(payload, data, 'time', isPartial);
    assign(payload, data, 'status', isPartial);
    assign(payload, data, 'notes', isPartial);

    if (!isPartial || data.completedAt !== undefined) {
        payload.completedAt = data.completedAt || null;
    }

    if (!isPartial || data.chargedSubscription !== undefined) {
        payload.chargedSubscription = Boolean(data.chargedSubscription);
    }

    return payload;
}

function getTrainingDayName(clientId, trainingDayId) {
    const client = clientStore.getClientById(Number(clientId));
    const day = Array.isArray(client?.trainingProgram)
        ? client.trainingProgram.find(item => Number(item.id) === Number(trainingDayId))
        : null;

    return day?.name || 'Тренировка';
}

function syncScheduledWorkoutCache(backendWorkouts, options = {}) {
    const currentWorkouts = storage.getScheduledWorkouts();
    const nextWorkoutsById = new Map(currentWorkouts.map(workout => [Number(workout.id), workout]));
    const targetIds = new Set(backendWorkouts.map(workout => Number(workout.id)));

    backendWorkouts.forEach(workout => {
        const existingWorkout = nextWorkoutsById.get(Number(workout.id)) || {};
        nextWorkoutsById.set(Number(workout.id), {
            ...existingWorkout,
            ...workout
        });
    });

    const nextWorkouts = [...nextWorkoutsById.values()]
        .filter(workout => !options.replace || targetIds.has(Number(workout.id)))
        .sort((first, second) => `${first.date} ${first.time}`.localeCompare(`${second.date} ${second.time}`));

    storage.saveScheduledWorkouts(nextWorkouts);
}

function removeScheduledWorkoutFromCache(workoutId) {
    const workouts = storage.getScheduledWorkouts().filter(workout => Number(workout.id) !== Number(workoutId));
    storage.saveScheduledWorkouts(workouts);
}

function normalizeBackendProgressMeasurement(measurement) {
    return {
        id: Number(measurement.id),
        clientId: Number(measurement.clientId) || null,
        date: toDateOnly(measurement.date),
        weight: normalizeNullableNumber(measurement.weight),
        chest: normalizeNullableNumber(measurement.chest),
        waist: normalizeNullableNumber(measurement.waist),
        hips: normalizeNullableNumber(measurement.hips),
        arm: normalizeNullableNumber(measurement.arm),
        thigh: normalizeNullableNumber(measurement.thigh),
        bodyFat: normalizeNullableNumber(measurement.bodyFat),
        notes: measurement.notes || '',
        createdAt: measurement.createdAt || new Date().toISOString()
    };
}

function toBackendProgressMeasurementPayload(data = {}, options = {}) {
    const isPartial = Boolean(options.partial);
    const payload = {};

    assign(payload, data, 'date', isPartial);
    assign(payload, data, 'notes', isPartial);

    ['weight', 'chest', 'waist', 'hips', 'arm', 'thigh', 'bodyFat'].forEach(field => {
        if (!isPartial || data[field] !== undefined) {
            payload[field] = normalizeNullableNumber(data[field]);
        }
    });

    return payload;
}

function syncProgressMeasurementsCache(measurements, options = {}) {
    const currentMeasurements = storage.getProgressMeasurements();
    const nextMeasurementsById = new Map(currentMeasurements.map(measurement => [Number(measurement.id), measurement]));
    const targetIds = new Set(measurements.map(measurement => Number(measurement.id)));

    measurements.forEach(measurement => {
        const existingMeasurement = nextMeasurementsById.get(Number(measurement.id)) || {};
        nextMeasurementsById.set(Number(measurement.id), {
            ...existingMeasurement,
            ...measurement
        });
    });

    const nextMeasurements = [...nextMeasurementsById.values()]
        .filter(measurement => {
            if (options.replace) {
                return targetIds.has(Number(measurement.id));
            }

            if (options.clientId) {
                return Number(measurement.clientId) !== Number(options.clientId)
                    || targetIds.has(Number(measurement.id));
            }

            return true;
        })
        .sort(sortProgressMeasurements);

    storage.saveProgressMeasurements(nextMeasurements);
}

function removeProgressMeasurementFromCache(measurementId) {
    const measurements = storage.getProgressMeasurements()
        .filter(measurement => Number(measurement.id) !== Number(measurementId));
    storage.saveProgressMeasurements(measurements);
}

function normalizeBackendTrainingDay(day) {
    return {
        id: Number(day.id) || null,
        backendId: Number(day.backendId) || null,
        legacyId: normalizeSerializableId(day.legacyId),
        clientId: Number(day.clientId) || null,
        name: day.name || '',
        notes: day.notes || '',
        order: Number(day.order) || 0,
        exercises: Array.isArray(day.exercises) ? day.exercises.map(normalizeBackendProgramExercise) : [],
        createdAt: day.createdAt || new Date().toISOString(),
        updatedAt: day.updatedAt || null
    };
}

function normalizeBackendProgramExercise(exercise = {}) {
    return {
        id: Number(exercise.id) || null,
        backendId: Number(exercise.backendId) || null,
        trainingDayId: Number(exercise.trainingDayId) || null,
        legacyId: normalizeSerializableId(exercise.legacyId),
        name: exercise.name || '',
        sets: Number(exercise.sets) || 0,
        reps: exercise.reps || '',
        weight: exercise.weight || '',
        notes: exercise.notes || '',
        order: Number(exercise.order) || 0,
        createdAt: exercise.createdAt || new Date().toISOString(),
        updatedAt: exercise.updatedAt || null
    };
}

function toBackendTrainingDayPayload(data = {}, options = {}) {
    const isPartial = Boolean(options.partial);
    const payload = {};

    assign(payload, data, 'name', isPartial);
    assign(payload, data, 'notes', isPartial);

    if (!isPartial || data.order !== undefined) {
        payload.order = Number(data.order) || 0;
    }

    if (!isPartial || data.legacyId !== undefined) {
        payload.legacyId = data.legacyId || null;
    }

    return payload;
}

function toBackendProgramExercisePayload(data = {}, options = {}) {
    const isPartial = Boolean(options.partial);
    const payload = {};

    assign(payload, data, 'name', isPartial);
    assign(payload, data, 'notes', isPartial);
    assign(payload, data, 'reps', isPartial);
    assign(payload, data, 'weight', isPartial);

    if (!isPartial || data.sets !== undefined) {
        payload.sets = Number(data.sets) || 0;
    }

    if (!isPartial || data.order !== undefined) {
        payload.order = Number(data.order) || 0;
    }

    if (!isPartial || data.legacyId !== undefined) {
        payload.legacyId = data.legacyId || null;
    }

    return payload;
}

function normalizeProgramTemplate(template = {}) {
    const days = Array.isArray(template.days)
        ? template.days.map(normalizeProgramTemplateDay).sort(sortProgramItems)
        : [];

    return {
        id: Number(template.id) || null,
        title: String(template.title || ''),
        category: String(template.category || ''),
        notes: String(template.notes || ''),
        days,
        dayCount: Number(template.dayCount) || days.length,
        exerciseCount: Number(template.exerciseCount) || days.reduce((sum, day) => sum + day.exercises.length, 0),
        createdAt: template.createdAt || null,
        updatedAt: template.updatedAt || null
    };
}

function normalizeProgramTemplateDay(day = {}) {
    const exercises = Array.isArray(day.exercises)
        ? day.exercises.map(normalizeProgramTemplateExercise).sort(sortProgramItems)
        : [];

    return {
        id: Number(day.id) || null,
        templateId: Number(day.templateId) || null,
        title: String(day.title || day.name || ''),
        name: String(day.name || day.title || ''),
        notes: String(day.notes || ''),
        order: Number(day.order) || 0,
        exercises,
        createdAt: day.createdAt || null,
        updatedAt: day.updatedAt || null
    };
}

function normalizeProgramTemplateExercise(exercise = {}) {
    return {
        id: Number(exercise.id) || null,
        templateDayId: Number(exercise.templateDayId) || null,
        name: String(exercise.name || ''),
        sets: Number(exercise.sets) || 0,
        reps: String(exercise.reps || ''),
        weight: String(exercise.weight || ''),
        rest: String(exercise.rest || ''),
        notes: String(exercise.notes || ''),
        order: Number(exercise.order) || 0,
        createdAt: exercise.createdAt || null,
        updatedAt: exercise.updatedAt || null
    };
}

function toBackendProgramTemplatePayload(data = {}) {
    return {
        title: String(data.title || '').trim(),
        category: String(data.category || '').trim(),
        notes: String(data.notes || '').trim(),
        days: Array.isArray(data.days)
            ? data.days.map((day, dayIndex) => ({
                title: String(day.title || day.name || '').trim(),
                notes: String(day.notes || '').trim(),
                order: Number(day.order ?? dayIndex) || 0,
                exercises: Array.isArray(day.exercises)
                    ? day.exercises.map((exercise, exerciseIndex) => ({
                        name: String(exercise.name || '').trim(),
                        sets: Number(exercise.sets) || 0,
                        reps: String(exercise.reps || '').trim(),
                        weight: String(exercise.weight || '').trim(),
                        rest: String(exercise.rest || '').trim(),
                        notes: String(exercise.notes || '').trim(),
                        order: Number(exercise.order ?? exerciseIndex) || 0
                    }))
                    : []
            }))
            : []
    };
}

function syncTrainingProgramCache(clientId, days, options = {}) {
    const clients = storage.getClients();
    const nextClients = clients.map(client => {
        if (Number(client.id) !== Number(clientId)) {
            return client;
        }

        const currentProgram = Array.isArray(client.trainingProgram) ? client.trainingProgram : [];
        const nextDaysById = new Map(currentProgram.map(day => [Number(day.id), day]));
        const targetIds = new Set(days.map(day => Number(day.id)));

        days.forEach(day => {
            const existingDay = nextDaysById.get(Number(day.id)) || {};
            nextDaysById.set(Number(day.id), {
                ...existingDay,
                ...day,
                exercises: Array.isArray(day.exercises)
                    ? day.exercises
                    : Array.isArray(existingDay.exercises) ? existingDay.exercises : []
            });
        });

        const trainingProgram = [...nextDaysById.values()]
            .filter(day => !options.replace || targetIds.has(Number(day.id)))
            .sort(sortProgramItems);

        return {
            ...client,
            trainingProgram
        };
    });

    storage.saveClients(nextClients);
}

function getCachedTrainingProgram(clientId) {
    const client = storage.getClients()
        .find(item => Number(item.id) === Number(clientId));

    return Array.isArray(client?.trainingProgram) ? client.trainingProgram : [];
}

async function migrateCachedTrainingProgram(clientId, cachedProgram) {
    const migratedDays = [];

    for (const [dayIndex, day] of cachedProgram.entries()) {
        if (!day?.name && !Array.isArray(day?.exercises)) {
            continue;
        }

        try {
            const migratedDay = await createTrainingDay(clientId, {
                name: day.name,
                notes: day.notes,
                legacyId: day.id,
                order: day.order ?? dayIndex
            });
            const migratedExercises = [];
            const exercises = Array.isArray(day.exercises) ? day.exercises : [];

            for (const [exerciseIndex, exercise] of exercises.entries()) {
                migratedExercises.push(await createProgramExercise(migratedDay.id, {
                    ...exercise,
                    legacyId: exercise.id,
                    order: exercise.order ?? exerciseIndex
                }));
            }

            migratedDays.push({
                ...migratedDay,
                exercises: migratedExercises
            });
        } catch {
            // Пропускаем поврежденный legacy-день, чтобы карточка клиента продолжила открываться.
        }
    }

    return migratedDays;
}

function removeTrainingDayFromCache(dayId) {
    const clients = storage.getClients().map(client => ({
        ...client,
        trainingProgram: (Array.isArray(client.trainingProgram) ? client.trainingProgram : [])
            .filter(day => Number(day.id) !== Number(dayId))
    }));

    storage.saveClients(clients);
}

function addProgramExerciseToCache(dayId, exercise) {
    const clients = storage.getClients().map(client => ({
        ...client,
        trainingProgram: (Array.isArray(client.trainingProgram) ? client.trainingProgram : []).map(day => {
            if (Number(day.id) !== Number(dayId)) {
                return day;
            }

            const exercises = Array.isArray(day.exercises) ? day.exercises : [];
            return {
                ...day,
                exercises: [...exercises, exercise].sort(sortProgramItems)
            };
        })
    }));

    storage.saveClients(clients);
}

function updateProgramExerciseInCache(exerciseId, exercise) {
    const clients = storage.getClients().map(client => ({
        ...client,
        trainingProgram: (Array.isArray(client.trainingProgram) ? client.trainingProgram : []).map(day => ({
            ...day,
            exercises: (Array.isArray(day.exercises) ? day.exercises : []).map(item =>
                Number(item.id) === Number(exerciseId) ? { ...item, ...exercise } : item
            ).sort(sortProgramItems)
        }))
    }));

    storage.saveClients(clients);
}

function removeProgramExerciseFromCache(exerciseId) {
    const clients = storage.getClients().map(client => ({
        ...client,
        trainingProgram: (Array.isArray(client.trainingProgram) ? client.trainingProgram : []).map(day => ({
            ...day,
            exercises: (Array.isArray(day.exercises) ? day.exercises : [])
                .filter(exercise => Number(exercise.id) !== Number(exerciseId))
        }))
    }));

    storage.saveClients(clients);
}

function normalizeBackendWorkoutLog(log) {
    return {
        id: Number(log.id),
        clientId: Number(log.clientId) || null,
        date: toDateOnly(log.date),
        dayId: Number(log.dayId ?? log.trainingDayId) || null,
        dayName: log.dayName || log.trainingDayName || 'Тренировка',
        comment: log.comment || log.notes || '',
        exercises: Array.isArray(log.exercises) ? log.exercises.map(normalizeWorkoutLogExercise) : [],
        createdAt: log.createdAt || new Date().toISOString(),
        updatedAt: log.updatedAt || null
    };
}

function normalizeWorkoutLogExercise(exercise = {}) {
    return {
        programExerciseId: normalizeSerializableId(exercise.programExerciseId),
        name: exercise.name || '',
        actualSets: exercise.actualSets ?? '',
        actualReps: exercise.actualReps ?? '',
        actualWeight: exercise.actualWeight ?? '',
        comment: exercise.comment ?? ''
    };
}

function toBackendWorkoutLogPayload(data = {}, options = {}) {
    const isPartial = Boolean(options.partial);
    const payload = {};

    assign(payload, data, 'date', isPartial);

    if (!isPartial || data.dayId !== undefined) {
        payload.dayId = data.dayId || null;
    }

    if (!isPartial || data.dayName !== undefined) {
        payload.dayName = data.dayName || '';
    }

    if (!isPartial || data.comment !== undefined) {
        payload.comment = data.comment || '';
    }

    if (!isPartial || data.exercises !== undefined) {
        payload.exercises = Array.isArray(data.exercises)
            ? data.exercises.map(normalizeWorkoutLogExercise)
            : [];
    }

    return payload;
}

function syncWorkoutLogCache(clientId, logs, options = {}) {
    const clients = storage.getClients();
    const nextClients = clients.map(client => {
        if (Number(client.id) !== Number(clientId)) {
            return client;
        }

        const currentLogs = Array.isArray(client.workoutLog) ? client.workoutLog : [];
        const nextLogsById = new Map(currentLogs.map(log => [Number(log.id), log]));
        const targetIds = new Set(logs.map(log => Number(log.id)));

        logs.forEach(log => {
            const existingLog = nextLogsById.get(Number(log.id)) || {};
            nextLogsById.set(Number(log.id), {
                ...existingLog,
                ...log
            });
        });

        const workoutLog = [...nextLogsById.values()]
            .filter(log => !options.replace || targetIds.has(Number(log.id)))
            .sort(sortWorkoutLogs);

        return {
            ...client,
            workoutLog
        };
    });

    storage.saveClients(nextClients);
}

function getCachedWorkoutLogs(clientId) {
    const client = storage.getClients()
        .find(item => Number(item.id) === Number(clientId));

    return Array.isArray(client?.workoutLog) ? client.workoutLog : [];
}

async function migrateCachedWorkoutLogs(clientId, cachedLogs) {
    const migratedLogs = [];

    for (const log of cachedLogs) {
        if (!log?.date) {
            continue;
        }

        try {
            migratedLogs.push(await createWorkoutLog(clientId, log));
        } catch {
            // Пропускаем поврежденную legacy-запись, чтобы карточка клиента продолжила открываться.
        }
    }

    return migratedLogs;
}

function removeWorkoutLogFromCache(clientId, logId) {
    const clients = storage.getClients().map(client => {
        if (Number(client.id) !== Number(clientId)) {
            return client;
        }

        return {
            ...client,
            workoutLog: (Array.isArray(client.workoutLog) ? client.workoutLog : [])
                .filter(log => Number(log.id) !== Number(logId))
        };
    });

    storage.saveClients(clients);
}

function hasLegacyMigrationCompleted(type, clientId) {
    try {
        return localStorage.getItem(getLegacyMigrationKey(type, clientId)) === 'true';
    } catch {
        return false;
    }
}

function markLegacyMigrationCompleted(type, clientId) {
    try {
        localStorage.setItem(getLegacyMigrationKey(type, clientId), 'true');
    } catch {
        // Флаг нужен только для защиты от повторной legacy-миграции.
    }
}

function getLegacyMigrationKey(type, clientId) {
    const userId = storage.getCurrentUserId() || 'guest';
    return `crm_migrated_${type}_${userId}_${Number(clientId) || 'unknown'}`;
}

function normalizeNullableNumber(value) {
    if (value === '' || value === null || value === undefined) {
        return null;
    }

    const normalized = Number(String(value).replace(',', '.'));
    return Number.isFinite(normalized) ? normalized : null;
}

function normalizeSettings(settings = {}) {
    const data = settings && typeof settings === 'object' && !Array.isArray(settings)
        ? settings
        : {};

    return {
        ...data,
        theme: data.theme || 'dark',
        language: data.language || 'ru',
        onboardingCompleted: Boolean(data.onboardingCompleted)
    };
}

function toBackendFeedbackPayload(data = {}) {
    return {
        type: String(data.type || 'other').trim(),
        message: String(data.message || '').trim(),
        page: String(data.page || '').trim() || null
    };
}

function normalizeSerializableId(value) {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    const normalized = Number(value);
    return Number.isSafeInteger(normalized) ? normalized : String(value);
}

function sortProgressMeasurements(first, second) {
    const dateCompare = String(second.date).localeCompare(String(first.date));

    if (dateCompare !== 0) {
        return dateCompare;
    }

    return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
}

function sortProgramItems(first, second) {
    const orderCompare = (Number(first.order) || 0) - (Number(second.order) || 0);

    if (orderCompare !== 0) {
        return orderCompare;
    }

    return new Date(first.createdAt || 0).getTime() - new Date(second.createdAt || 0).getTime();
}

function sortWorkoutLogs(first, second) {
    const dateCompare = String(second.date).localeCompare(String(first.date));

    if (dateCompare !== 0) {
        return dateCompare;
    }

    return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
}

async function returnClientTraining(clientId) {
    const client = await getClientById(clientId);

    if (!client || !packageHasSessionLimit(client)) {
        return;
    }

    await updateClient(clientId, {
        remainingSessions: Math.min(
            getPackageTotalSessions(client) || 0,
            (getPackageRemainingSessions(client) || 0) + 1
        )
    });
}

function normalizeNullableInteger(value) {
    if (value === '' || value === null || value === undefined) {
        return null;
    }

    const normalized = Number(value);
    return Number.isFinite(normalized) ? Math.max(0, Math.floor(normalized)) : null;
}

function toDateOnly(value) {
    if (!value) {
        return '';
    }

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
    }

    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return value;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}

export const crmApi = {
    getClients,
    getClientById,
    createClient,
    updateClient,
    deleteClient,
    archiveClient,
    unarchiveClient,
    getClientSubscriptionStatus,
    getScheduledWorkouts,
    getScheduledWorkoutById,
    createScheduledWorkout,
    updateScheduledWorkout,
    deleteScheduledWorkout,
    completeScheduledWorkout,
    getProgressMeasurements,
    getClientProgressMeasurements,
    createProgressMeasurement,
    updateProgressMeasurement,
    deleteProgressMeasurement,
    getClientProgram,
    createTrainingDay,
    updateTrainingDay,
    deleteTrainingDay,
    createProgramExercise,
    updateProgramExercise,
    deleteProgramExercise,
    getProgramTemplates,
    getProgramTemplate,
    createProgramTemplate,
    updateProgramTemplate,
    deleteProgramTemplate,
    applyProgramTemplateToClient,
    getWorkoutLogs,
    getWorkoutLogById,
    createWorkoutLog,
    updateWorkoutLog,
    deleteWorkoutLog,
    getReminders,
    getUnreadRemindersCount,
    getReadReminders,
    markReminderAsRead,
    markAllRemindersAsRead,
    clearReadReminderIds,
    getSettings,
    updateSettings,
    createFeedback,
    getFeedback,
    updateFeedbackStatus,
    getExercises,
    createExercise,
    exportBackup,
    importBackup
};

export default crmApi;
