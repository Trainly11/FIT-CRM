import { crmApi } from '../api/index.js';
import * as remindersPage from '../pages/reminders.js';
import { updateMobileNotificationsBadge } from './mobileNotifications.js';

const SYNC_THROTTLE_MS = 12000;

let initialized = false;
let lastSyncAt = 0;
let syncPromise = null;

export function initReminderReadStateSync() {
    if (initialized) {
        return;
    }

    window.addEventListener('focus', () => {
        refreshReminderReadState();
    });

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            refreshReminderReadState();
        }
    });

    initialized = true;
}

export async function refreshReminderReadState(options = {}) {
    if (!document.body.classList.contains('crm-active')) {
        return;
    }

    const now = Date.now();
    const force = Boolean(options.force);

    if (!force && now - lastSyncAt < SYNC_THROTTLE_MS) {
        return syncPromise;
    }

    if (syncPromise) {
        return syncPromise;
    }

    lastSyncAt = now;
    syncPromise = syncReadState()
        .catch(error => {
            console.warn('Failed to refresh reminders read-state:', error);
        })
        .finally(() => {
            syncPromise = null;
        });

    return syncPromise;
}

async function syncReadState() {
    await crmApi.getReadReminders();
    await updateMobileNotificationsBadge();

    if (window.location.hash.replace('#', '') === 'reminders') {
        await remindersPage.updateReminders();
    }
}
