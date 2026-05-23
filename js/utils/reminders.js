import * as clientStore from '../storage/clientStore.js';
import * as scheduledWorkoutStore from '../storage/scheduledWorkoutStore.js';
import * as storage from '../storage/localStorage.js';
import { addDaysToDateString, getTodayDate } from './helpers.js';
import { getPackageEndDate, getPackageRemainingSessions, packageHasSessionLimit } from './packageUtils.js';

const PRIORITY_WEIGHT = {
    high: 0,
    medium: 1,
    low: 2
};

export function getReminders(data = {}) {
    const readReminderIds = Array.isArray(data.readReminderIds)
        ? data.readReminderIds
        : storage.getReadReminders();
    const readIds = new Set(readReminderIds.map(String));
    const clients = Array.isArray(data.clients) ? data.clients : clientStore.getAllClients();
    const scheduledWorkouts = Array.isArray(data.scheduledWorkouts)
        ? data.scheduledWorkouts
        : scheduledWorkoutStore.getAllScheduledWorkouts();
    const reminders = [
        ...getMembershipReminders(readIds, clients),
        ...getScheduledWorkoutReminders(readIds, scheduledWorkouts)
    ];

    return reminders.sort(sortReminders);
}

export function getUnreadRemindersCount(data = {}) {
    return getReminders(data).filter(reminder => !reminder.isRead).length;
}

export function markReminderAsRead(reminderId) {
    const readIds = storage.getReadReminders();

    if (!readIds.includes(String(reminderId))) {
        storage.saveReadReminders([...readIds, String(reminderId)]);
    }
}

export function markAllRemindersAsRead() {
    const currentIds = getReminders().map(reminder => reminder.id);
    storage.saveReadReminders([...storage.getReadReminders(), ...currentIds]);
}

export function clearReadReminderIds() {
    storage.saveReadReminders([]);
}

function getMembershipReminders(readIds, clients) {
    return clients.flatMap(client => {
        const status = clientStore.getClientSubscriptionStatus(client).status;
        const packageEndDate = getPackageEndDate(client);

        if (status === 'expired' || status === 'no_sessions') {
            return [createReminder({
                id: `membership-expired-${client.id}`,
                type: 'membership-expired',
                title: status === 'no_sessions' ? 'В пакете нет тренировок' : 'Пакет закончился',
                message: `${client.name}: нужно продлить пакет или проверить условия.`,
                priority: 'high',
                clientId: client.id,
                date: packageEndDate || null,
                action: {
                    label: 'Открыть клиента',
                    hash: `#client-${client.id}?tab=overview`
                },
                createdAt: getReminderDateTime(packageEndDate)
            }, readIds)];
        }

        if (status === 'ending' || (status === 'active' && isDateEndingSoon(packageEndDate))) {
            const endingMessage = packageHasSessionLimit(client)
                ? `${client.name}: осталось ${formatTrainingsLeft(getPackageRemainingSessions(client))}.`
                : `${client.name}: проверьте срок действия пакета.`;

            return [createReminder({
                id: `membership-ending-${client.id}`,
                type: 'membership-ending',
                title: 'Пакет скоро закончится',
                message: endingMessage,
                priority: 'medium',
                clientId: client.id,
                date: packageEndDate || null,
                action: {
                    label: 'Открыть клиента',
                    hash: `#client-${client.id}?tab=overview`
                },
                createdAt: getReminderDateTime(packageEndDate)
            }, readIds)];
        }

        if (status === 'none') {
            return [createReminder({
                id: `no-membership-${client.id}`,
                type: 'no-membership',
                title: 'Нет активного пакета',
                message: `${client.name}: добавьте пакет, чтобы контролировать занятия и срок.`,
                priority: 'medium',
                clientId: client.id,
                date: null,
                action: {
                    label: 'Открыть клиента',
                    hash: `#client-${client.id}?tab=overview`
                },
                createdAt: client.createdAt || new Date().toISOString()
            }, readIds)];
        }

        return [];
    });
}

function getScheduledWorkoutReminders(readIds, scheduledWorkouts) {
    const today = getTodayDate();
    const fourteenDaysAgo = shiftDate(today, -14);

    return scheduledWorkouts.flatMap(workout => {
        if (workout.date === today && workout.status === 'scheduled') {
            return [createReminder({
                id: `today-workout-${workout.id}`,
                type: 'today-workout',
                title: 'Сегодня есть тренировка',
                message: `${workout.time} — ${workout.clientName}, ${workout.trainingDayName}.`,
                priority: 'medium',
                clientId: workout.clientId,
                scheduledWorkoutId: workout.id,
                date: workout.date,
                action: {
                    label: 'Открыть расписание',
                    hash: '#trainings'
                },
                createdAt: getWorkoutDateTime(workout)
            }, readIds)];
        }

        if (workout.date < today && ['scheduled', 'missed'].includes(workout.status)) {
            return [createReminder({
                id: `missed-workout-${workout.id}`,
                type: 'missed-workout',
                title: 'Есть пропущенная тренировка',
                message: `${formatDate(workout.date)} ${workout.time} — ${workout.clientName}.`,
                priority: 'high',
                clientId: workout.clientId,
                scheduledWorkoutId: workout.id,
                date: workout.date,
                action: {
                    label: 'Открыть календарь',
                    hash: '#calendar'
                },
                createdAt: getWorkoutDateTime(workout)
            }, readIds)];
        }

        if (workout.status === 'cancelled' && workout.date >= fourteenDaysAgo && workout.date <= today) {
            return [createReminder({
                id: `cancelled-workout-${workout.id}`,
                type: 'cancelled-workout',
                title: 'Недавно отменена тренировка',
                message: `${formatDate(workout.date)} ${workout.time} — ${workout.clientName}.`,
                priority: 'low',
                clientId: workout.clientId,
                scheduledWorkoutId: workout.id,
                date: workout.date,
                action: {
                    label: 'Открыть календарь',
                    hash: '#calendar'
                },
                createdAt: getWorkoutDateTime(workout)
            }, readIds)];
        }

        return [];
    });
}

function createReminder(reminder, readIds) {
    return {
        id: reminder.id,
        type: reminder.type,
        title: reminder.title,
        message: reminder.message,
        priority: reminder.priority,
        clientId: reminder.clientId ?? null,
        scheduledWorkoutId: reminder.scheduledWorkoutId ?? null,
        date: reminder.date ?? null,
        action: reminder.action ?? null,
        isRead: readIds.has(reminder.id),
        createdAt: reminder.createdAt || new Date().toISOString()
    };
}

function sortReminders(first, second) {
    if (first.isRead !== second.isRead) {
        return first.isRead ? 1 : -1;
    }

    const priorityDiff = PRIORITY_WEIGHT[first.priority] - PRIORITY_WEIGHT[second.priority];
    if (priorityDiff !== 0) {
        return priorityDiff;
    }

    return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
}

function getWorkoutDateTime(workout) {
    return `${workout.date}T${workout.time || '00:00'}:00`;
}

function getReminderDateTime(date) {
    return date ? `${date}T00:00:00` : new Date().toISOString();
}

function isDateEndingSoon(date) {
    if (!date) {
        return false;
    }

    const today = getTodayDate();
    const sevenDaysLater = shiftDate(today, 7);
    return date >= today && date <= sevenDaysLater;
}

function shiftDate(date, days) {
    return addDaysToDateString(date, days);
}

function formatTrainingsLeft(value) {
    const count = Math.max(0, Number(value) || 0);
    return `${count} ${getTrainingWord(count)}`;
}

function getTrainingWord(count) {
    const mod10 = count % 10;
    const mod100 = count % 100;

    if (mod10 === 1 && mod100 !== 11) {
        return 'тренировка';
    }
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return 'тренировки';
    }
    return 'тренировок';
}

function formatDate(date) {
    if (!date) {
        return 'Без даты';
    }

    return new Date(`${date}T00:00:00`).toLocaleDateString('ru-RU');
}
