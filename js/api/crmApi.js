import * as clientStore from '../storage/clientStore.js';
import * as storage from '../storage/localStorage.js';
import * as scheduledWorkoutStore from '../storage/scheduledWorkoutStore.js';
import * as reminders from '../utils/reminders.js';
import * as backup from '../utils/backup.js';
import * as auth from '../utils/auth.js';

const DEFAULT_API_BASE_URL = 'http://localhost:4000';

async function getClients() {
    const clients = await request('/clients');
    const normalizedClients = clients.map(normalizeBackendClient);
    syncClientCache(normalizedClients, { replace: true });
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
        const trainingsLeft = Math.max(0, Number(client?.trainingsLeft) || 0);

        if (client && trainingsLeft > 0) {
            await updateClient(workout.clientId, {
                trainingsLeft: trainingsLeft - 1
            });
            chargedSubscription = true;
        } else {
            warning = 'Абонемент клиента закончился. Тренировка завершена без списания занятия.';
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

async function getReminders() {
    return reminders.getReminders();
}

async function getUnreadRemindersCount() {
    return reminders.getUnreadRemindersCount();
}

async function markReminderAsRead(id) {
    return reminders.markReminderAsRead(id);
}

async function markAllRemindersAsRead() {
    return reminders.markAllRemindersAsRead();
}

async function exportBackup() {
    return backup.exportBackup();
}

async function importBackup(file) {
    return backup.importBackup(file);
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
    return localStorage.getItem('crm_api_base_url') || DEFAULT_API_BASE_URL;
}

function normalizeBackendClient(client) {
    const cachedClient = clientStore.getClientById(Number(client.id)) || {};

    return {
        ...cachedClient,
        id: Number(client.id),
        name: client.name || '',
        goal: client.goal || '',
        phone: client.phone || '',
        notes: client.notes || '',
        subscriptionTitle: client.subscriptionTitle || '',
        subscriptionEnd: toDateOnly(client.subscriptionEnd),
        trainingsTotal: Number(client.trainingsTotal) || 0,
        trainingsLeft: Number(client.trainingsLeft) || 0,
        trainingProgram: Array.isArray(cachedClient.trainingProgram) ? cachedClient.trainingProgram : [],
        workoutLog: Array.isArray(cachedClient.workoutLog) ? cachedClient.workoutLog : [],
        createdAt: client.createdAt || cachedClient.createdAt || new Date().toISOString()
    };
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

    if (!isPartial || data.trainingsTotal !== undefined) {
        payload.trainingsTotal = Number(data.trainingsTotal) || 0;
    }

    if (!isPartial || data.trainingsLeft !== undefined) {
        payload.trainingsLeft = Number(data.trainingsLeft) || 0;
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
        const existingClient = nextClientsById.get(Number(client.id)) || {};
        nextClientsById.set(Number(client.id), {
            ...existingClient,
            ...client,
            trainingProgram: Array.isArray(existingClient.trainingProgram)
                ? existingClient.trainingProgram
                : client.trainingProgram,
            workoutLog: Array.isArray(existingClient.workoutLog)
                ? existingClient.workoutLog
                : client.workoutLog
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

function normalizeNullableNumber(value) {
    if (value === '' || value === null || value === undefined) {
        return null;
    }

    const normalized = Number(String(value).replace(',', '.'));
    return Number.isFinite(normalized) ? normalized : null;
}

function sortProgressMeasurements(first, second) {
    const dateCompare = String(second.date).localeCompare(String(first.date));

    if (dateCompare !== 0) {
        return dateCompare;
    }

    return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
}

async function returnClientTraining(clientId) {
    const client = await getClientById(clientId);

    if (!client) {
        return;
    }

    await updateClient(clientId, {
        trainingsLeft: Math.min(
            Number(client.trainingsTotal) || 0,
            (Number(client.trainingsLeft) || 0) + 1
        )
    });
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
    getReminders,
    getUnreadRemindersCount,
    markReminderAsRead,
    markAllRemindersAsRead,
    exportBackup,
    importBackup
};

export default crmApi;
