import { crmApi } from '../api/index.js';

export async function updateMobileNotificationsBadge() {
    const button = document.getElementById('mobile-notifications-button');
    const badge = document.getElementById('mobile-notifications-badge');

    if (!button || !badge) {
        return;
    }

    const unreadCount = await crmApi.getUnreadRemindersCount();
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
