/**
 * utils/clientSummary.js
 * ================================
 * View-model helpers for the client dashboard screen.
 */

import * as clientStore from '../storage/clientStore.js';
import {
    formatPackageSummary,
    getPackageRemainingSessions,
    getPackageTotalSessions
} from './packageUtils.js';

export function getClientDashboard(client) {
    const status = clientStore.getClientSubscriptionStatus(client);
    const trainingProgram = Array.isArray(client?.trainingProgram) ? client.trainingProgram : [];
    const workoutLog = Array.isArray(client?.workoutLog) ? client.workoutLog : [];
    const trainingsTotal = getPackageTotalSessions(client) || 0;
    const trainingsLeft = getPackageRemainingSessions(client) || 0;
    const lastTraining = getLastWorkoutLogEntry(workoutLog);
    const hasProgram = trainingProgram.some(day => Array.isArray(day.exercises) && day.exercises.length > 0);

    return {
        status,
        trainingsTotal,
        trainingsLeft,
        workoutLogCount: workoutLog.length,
        hasProgram,
        lastTrainingDate: lastTraining?.date || '',
        summary: createClientSummary({
            packageSummary: formatPackageSummary(client),
            trainingsLeft,
            trainingsTotal,
            workoutLogCount: workoutLog.length,
            hasProgram,
            lastTrainingDate: lastTraining?.date || ''
        })
    };
}

function getLastWorkoutLogEntry(workoutLog) {
    return [...workoutLog]
        .filter(entry => entry?.date)
        .sort((first, second) => getDateTime(second.date) - getDateTime(first.date))[0] || null;
}

function createClientSummary({ packageSummary, workoutLogCount, hasProgram, lastTrainingDate }) {
    const subscriptionText = packageSummary || 'пакет не заполнен';
    const programText = hasProgram ? 'программа готова' : 'нужна программа';
    const logText = workoutLogCount > 0
        ? `последняя тренировка ${formatDate(lastTrainingDate)}`
        : 'журнал пока пуст';

    return `${subscriptionText}, ${programText}, ${logText}.`;
}

function getDateTime(dateStr) {
    const [year, month, day] = String(dateStr).split('-').map(Number);

    if (!year || !month || !day) {
        return 0;
    }

    return new Date(year, month - 1, day).getTime();
}

function formatDate(dateStr) {
    const [year, month, day] = String(dateStr).split('-');

    if (!year || !month || !day) {
        return 'не указана';
    }

    return `${day}.${month}.${year}`;
}
