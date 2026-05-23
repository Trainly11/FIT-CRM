/**
 * storage/scheduledWorkoutStore.js
 * ================================
 * Отдельное хранилище расписания тренировок.
 */

import * as storage from './localStorage.js';
import * as clientStore from './clientStore.js';
import { getTodayDate } from '../utils/helpers.js';
import { getPackageRemainingSessions, packageHasSessionLimit } from '../utils/packageUtils.js';

const VALID_STATUSES = ['scheduled', 'completed', 'cancelled', 'missed'];
const PENDING_SCHEDULED_WORKOUT_KEY = 'fitcrm_pending_scheduled_workout_id';

export function getAllScheduledWorkouts() {
    return storage.getScheduledWorkouts().map(normalizeScheduledWorkout);
}

export function getScheduledWorkoutById(workoutId) {
    return getAllScheduledWorkouts().find(workout => workout.id === Number(workoutId)) || null;
}

export function getScheduledWorkoutsForDate(date) {
    return getAllScheduledWorkouts()
        .filter(workout => workout.date === date)
        .sort((first, second) => first.time.localeCompare(second.time));
}

export function addScheduledWorkout(workoutData) {
    const normalized = normalizeScheduledWorkout({
        ...workoutData,
        ...resolveClientAndDay(workoutData),
        id: Date.now(),
        status: 'scheduled',
        createdAt: new Date().toISOString()
    });

    validateScheduledWorkout(normalized);

    const workouts = getAllScheduledWorkouts();
    workouts.push(normalized);
    saveScheduledWorkouts(workouts);
    return normalized;
}

export function updateScheduledWorkout(workoutId, workoutData) {
    const workouts = getAllScheduledWorkouts();
    const index = workouts.findIndex(workout => workout.id === Number(workoutId));

    if (index === -1) {
        throw new Error('Тренировка в расписании не найдена');
    }

    const updated = normalizeScheduledWorkout({
        ...workouts[index],
        ...workoutData,
        ...resolveClientAndDay(workoutData),
        id: workouts[index].id,
        status: workouts[index].status,
        createdAt: workouts[index].createdAt
    });

    validateScheduledWorkout(updated);
    workouts[index] = updated;
    saveScheduledWorkouts(workouts);
    return updated;
}

export function setScheduledWorkoutStatus(workoutId, status) {
    if (!VALID_STATUSES.includes(status)) {
        throw new Error('Неизвестный статус тренировки');
    }

    const workouts = getAllScheduledWorkouts();
    const index = workouts.findIndex(workout => workout.id === Number(workoutId));

    if (index === -1) {
        throw new Error('Тренировка в расписании не найдена');
    }

    workouts[index] = {
        ...workouts[index],
        status
    };

    saveScheduledWorkouts(workouts);
    return workouts[index];
}

export function completeScheduledWorkout(workoutId) {
    const workout = getScheduledWorkoutById(workoutId);

    if (!workout) {
        throw new Error('Тренировка в расписании не найдена');
    }

    let warning = '';

    if (workout.status !== 'completed') {
        const client = clientStore.getClientById(workout.clientId);
        const trainingsLeft = getPackageRemainingSessions(client) || 0;

        if (client && packageHasSessionLimit(client) && trainingsLeft > 0) {
            clientStore.decrementClientTraining(workout.clientId);
        } else if (client && !packageHasSessionLimit(client)) {
            // Period packages do not have a session counter.
        } else {
            warning = 'В пакете клиента закончились тренировки. Тренировка завершена без списания занятия.';
        }
    }

    return {
        workout: setScheduledWorkoutStatus(workoutId, 'completed'),
        warning
    };
}

export function deleteScheduledWorkout(workoutId, options = {}) {
    const { returnCompletedTraining = false } = options;
    const workouts = getAllScheduledWorkouts();
    const workout = workouts.find(item => item.id === Number(workoutId));
    const filtered = workouts.filter(workout => workout.id !== Number(workoutId));

    if (filtered.length === workouts.length) {
        throw new Error('Тренировка в расписании не найдена');
    }

    if (returnCompletedTraining && workout?.status === 'completed') {
        clientStore.incrementClientTraining(workout.clientId);
    }

    saveScheduledWorkouts(filtered);
    return true;
}

export function setPendingScheduledWorkoutId(workoutId) {
    sessionStorage.setItem(PENDING_SCHEDULED_WORKOUT_KEY, String(workoutId));
}

export function consumePendingScheduledWorkout() {
    const workoutId = consumePendingScheduledWorkoutId();

    if (!workoutId) {
        return null;
    }

    return getScheduledWorkoutById(workoutId);
}

export function consumePendingScheduledWorkoutId() {
    const workoutId = Number(sessionStorage.getItem(PENDING_SCHEDULED_WORKOUT_KEY));
    sessionStorage.removeItem(PENDING_SCHEDULED_WORKOUT_KEY);
    return workoutId || null;
}

export function getStatusMeta(status) {
    const map = {
        scheduled: {
            label: 'Запланирована',
            className: 'scheduled-workout-card__status--scheduled'
        },
        completed: {
            label: 'Завершена',
            className: 'scheduled-workout-card__status--completed'
        },
        cancelled: {
            label: 'Отменена',
            className: 'scheduled-workout-card__status--cancelled'
        },
        missed: {
            label: 'Пропущена',
            className: 'scheduled-workout-card__status--missed'
        }
    };

    return map[status] || map.scheduled;
}

function resolveClientAndDay(workoutData) {
    const clientId = Number(workoutData.clientId);
    const client = clientStore.getClientById(clientId);
    const trainingDayId = Number(workoutData.trainingDayId) || null;
    const trainingDay = Array.isArray(client?.trainingProgram)
        ? client.trainingProgram.find(day => Number(day.id) === trainingDayId)
        : null;

    return {
        clientId,
        clientName: client?.name || workoutData.clientName || '',
        trainingDayId,
        trainingDayName: trainingDay?.name || workoutData.trainingDayName || 'Тренировка'
    };
}

function normalizeScheduledWorkout(workout) {
    const status = VALID_STATUSES.includes(workout.status) ? workout.status : 'scheduled';

    return {
        id: Number(workout.id) || Date.now(),
        clientId: Number(workout.clientId) || null,
        clientName: String(workout.clientName || '').trim(),
        trainingDayId: Number(workout.trainingDayId) || null,
        trainingDayName: String(workout.trainingDayName || 'Тренировка').trim(),
        date: workout.date || getTodayDate(),
        time: workout.time || '10:00',
        status,
        notes: String(workout.notes || '').trim(),
        createdAt: workout.createdAt || new Date().toISOString()
    };
}

function validateScheduledWorkout(workout) {
    if (!workout.clientId) {
        throw new Error('Выберите клиента');
    }
    if (!workout.clientName) {
        throw new Error('Клиент не найден');
    }
    if (!workout.date) {
        throw new Error('Укажите дату тренировки');
    }
    if (!workout.time) {
        throw new Error('Укажите время тренировки');
    }
    if (!workout.trainingDayId) {
        throw new Error('Выберите тренировочный день');
    }
}

function saveScheduledWorkouts(workouts) {
    const saved = storage.saveScheduledWorkouts(
        workouts
            .map(normalizeScheduledWorkout)
            .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    );

    if (!saved) {
        throw new Error('Не удалось сохранить расписание');
    }
}
