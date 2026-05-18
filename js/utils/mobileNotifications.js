import { crmApi } from '../api/index.js';

export async function updateMobileNotificationsBadge() {
    const button = document.getElementById('mobile-notifications-button');
    const badge = document.getElementById('mobile-notifications-badge');

    if (!button || !badge) {
        return;
    }

    let unreadCount = 0;

    try {
        unreadCount = await crmApi.getUnreadRemindersCount();
    } catch (error) {
        console.warn('getReadReminders failed:', error);
        return;
    }
    const label = unreadCount > 0
        ? `Открыть уведомления, непрочитанных: ${unreadCount}`
        : 'Открыть уведомления';

    button.setAttribute('aria-label', label);

    if (unreadCount > 0) {
        badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
        badge.hidden = false;
    } else {
        badge.textContent = '';
        badge.hidden = true;
    }
}
