/**
 * utils/scheduledWorkoutActions.js
 * ================================
 * Общие действия для scheduled workouts в календаре и дневном расписании.
 */

import * as scheduledWorkoutStore from '../storage/scheduledWorkoutStore.js';
import { crmApi } from '../api/index.js';

export async function startScheduledWorkout(workoutId) {
    const workout = await crmApi.getScheduledWorkoutById(workoutId);

    if (!workout) {
        throw new Error('Тренировка не найдена');
    }

    scheduledWorkoutStore.setPendingScheduledWorkoutId(workoutId);
    window.location.hash = `#client-${workout.clientId}`;
}

export function setScheduledWorkoutStatus(workoutId, status) {
    scheduledWorkoutStore.setScheduledWorkoutStatus(workoutId, status);
    dispatchDataChanged();
}

export async function deleteScheduledWorkoutWithConfirm(workoutId) {
    const workout = await crmApi.getScheduledWorkoutById(workoutId);

    if (!workout) {
        throw new Error('Тренировка не найдена');
    }

    let returnCompletedTraining = false;

    if (workout.status === 'completed') {
        returnCompletedTraining = confirm('Тренировка уже завершена. Вернуть занятие в абонемент?');
    } else if (!confirm('Удалить тренировку из расписания?')) {
        return false;
    }

    await crmApi.deleteScheduledWorkout(workoutId, { returnCompletedTraining });
    dispatchDataChanged();
    return true;
}

export function dispatchDataChanged() {
    document.dispatchEvent(new CustomEvent('data-changed'));
}
