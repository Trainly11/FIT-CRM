import * as storage from '../storage/localStorage.js';
import { formatLocalDateInput, getTodayDate } from './helpers.js';
import { createPackageAliases } from './packageUtils.js';

const NUMERIC_PROGRESS_FIELDS = ['weight', 'chest', 'waist', 'hips', 'arm', 'thigh', 'bodyFat'];
const VALID_SCHEDULED_STATUSES = ['scheduled', 'completed', 'cancelled', 'missed'];

export function runDataMigrations() {
    normalizeClients();
    normalizeTrainings();
    normalizeScheduledWorkouts();
    normalizeProgressMeasurements();
    normalizeReadReminders();
    normalizeSettings();
}

export function normalizeClients() {
    const clients = storage.getClients();
    const fallbackIds = createIdSequence(clients);
    const normalized = clients.map((client, index) => {
        const clientId = normalizeId(client.id, fallbackIds.next());

        return createPackageAliases({
            ...client,
            id: clientId,
            subscriptionEnd: normalizeDateOnly(client.subscriptionEnd, client.subscriptionEnd || ''),
            trainingProgram: normalizeTrainingProgram(client.trainingProgram, index),
            workoutLog: normalizeWorkoutLog(client.workoutLog, clientId),
            createdAt: normalizeIsoDate(client.createdAt)
        });
    });

    saveIfChanged(clients, normalized, storage.saveClients);
    return normalized;
}

export function normalizeScheduledWorkouts() {
    const workouts = storage.getScheduledWorkouts();
    const fallbackIds = createIdSequence(workouts);
    const normalized = workouts.map(workout => ({
        ...workout,
        id: normalizeId(workout.id, fallbackIds.next()),
        clientId: normalizeNullableId(workout.clientId),
        trainingDayId: normalizeNullableId(workout.trainingDayId),
        date: normalizeDateOnly(workout.date, getTodayDate()),
        time: String(workout.time || '10:00').trim(),
        status: VALID_SCHEDULED_STATUSES.includes(workout.status) ? workout.status : 'scheduled',
        notes: String(workout.notes || '').trim(),
        createdAt: normalizeIsoDate(workout.createdAt)
    }));

    saveIfChanged(workouts, normalized, storage.saveScheduledWorkouts);
    return normalized;
}

export function normalizeProgressMeasurements() {
    const measurements = storage.getProgressMeasurements();
    const fallbackIds = createIdSequence(measurements);
    const normalized = measurements.map(measurement => {
        const normalizedMeasurement = {
            ...measurement,
            id: normalizeId(measurement.id, fallbackIds.next()),
            clientId: normalizeNullableId(measurement.clientId),
            date: normalizeDateOnly(measurement.date, getTodayDate()),
            notes: String(measurement.notes || '').trim(),
            createdAt: normalizeIsoDate(measurement.createdAt)
        };

        NUMERIC_PROGRESS_FIELDS.forEach(field => {
            normalizedMeasurement[field] = normalizeNullableNumber(measurement[field]);
        });

        return normalizedMeasurement;
    });

    saveIfChanged(measurements, normalized, storage.saveProgressMeasurements);
    return normalized;
}

export function normalizeTrainings() {
    const trainings = storage.getTrainings();
    const fallbackIds = createIdSequence(trainings);
    const normalized = trainings.map(training => ({
        ...training,
        id: normalizeId(training.id, fallbackIds.next()),
        clientId: normalizeNullableId(training.clientId),
        date: normalizeDateOnly(training.date, getTodayDate()),
        createdAt: normalizeIsoDate(training.createdAt)
    }));

    saveIfChanged(trainings, normalized, storage.saveTrainings);
    return normalized;
}

function normalizeTrainingProgram(trainingProgram, clientIndex) {
    if (!Array.isArray(trainingProgram)) {
        return [];
    }

    const fallbackIds = createIdSequence(trainingProgram, Date.now() + clientIndex * 10000);

    return trainingProgram.map((day, dayIndex) => {
        const dayId = normalizeId(day.id, fallbackIds.next());

        return {
            ...day,
            id: dayId,
            name: String(day.name || getDefaultDayName(dayIndex)).trim(),
            exercises: normalizeProgramExercises(day.exercises, dayId)
        };
    });
}

function normalizeProgramExercises(exercises, dayId) {
    if (!Array.isArray(exercises)) {
        return [];
    }

    const fallbackIds = createIdSequence(exercises, dayId * 1000);

    return exercises.map(exercise => ({
        ...exercise,
        id: normalizeId(exercise.id, fallbackIds.next()),
        name: String(exercise.name || 'Упражнение').trim(),
        sets: Math.max(0, Number(exercise.sets) || 0),
        notes: String(exercise.notes || '').trim()
    }));
}

function normalizeWorkoutLog(workoutLog, clientId) {
    if (!Array.isArray(workoutLog)) {
        return [];
    }

    const fallbackIds = createIdSequence(workoutLog);

    return workoutLog.map(entry => ({
        ...entry,
        id: normalizeId(entry.id, fallbackIds.next()),
        clientId: normalizeId(entry.clientId, clientId),
        date: normalizeDateOnly(entry.date, getTodayDate()),
        dayId: normalizeNullableId(entry.dayId),
        dayName: String(entry.dayName || 'Тренировка').trim(),
        exercises: normalizeWorkoutLogExercises(entry.exercises),
        comment: String(entry.comment || '').trim(),
        createdAt: normalizeIsoDate(entry.createdAt)
    }));
}

function normalizeWorkoutLogExercises(exercises) {
    if (!Array.isArray(exercises)) {
        return [];
    }

    return exercises.map(exercise => ({
        ...exercise,
        programExerciseId: normalizeNullableId(exercise.programExerciseId),
        name: String(exercise.name || 'Упражнение').trim(),
        actualSets: normalizeTextValue(exercise.actualSets),
        actualWeight: normalizeTextValue(exercise.actualWeight),
        actualReps: normalizeTextValue(exercise.actualReps)
    }));
}

function normalizeReadReminders() {
    const readReminderIds = storage.getReadReminders();
    storage.saveReadReminders(readReminderIds);
    return readReminderIds;
}

function normalizeSettings() {
    const settings = storage.getSettings();
    const normalized = {
        ...settings,
        theme: settings.theme || 'dark',
        language: settings.language || 'ru',
        onboardingCompleted: Boolean(settings.onboardingCompleted)
    };

    saveIfChanged(settings, normalized, storage.saveSettings);
    return normalized;
}

function createIdSequence(items, fallbackBase = Date.now()) {
    let nextId = Math.max(
        fallbackBase,
        ...items
            .map(item => Number(item?.id))
            .filter(id => Number.isFinite(id) && id > 0)
    );

    return {
        next() {
            nextId += 1;
            return nextId;
        }
    };
}

function normalizeId(value, fallbackValue) {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : fallbackValue;
}

function normalizeNullableId(value) {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : null;
}

function normalizeDateOnly(value, fallbackValue) {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return value;
    }

    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
        return formatLocalDateInput(parsed);
    }

    return fallbackValue;
}

function normalizeIsoDate(value) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function normalizeNullableNumber(value) {
    if (value === '' || value === null || value === undefined) {
        return null;
    }

    const normalized = Number(String(value).replace(',', '.'));
    return Number.isFinite(normalized) ? normalized : null;
}

function normalizeTextValue(value) {
    return value === null || value === undefined ? '' : String(value).trim();
}

function getDefaultDayName(index) {
    const labels = ['День A', 'День B', 'День C'];
    return labels[index] || `День ${index + 1}`;
}

function saveIfChanged(previousValue, nextValue, save) {
    if (JSON.stringify(previousValue) !== JSON.stringify(nextValue)) {
        save(nextValue);
    }
}
