/**
 * components/emptyState.js
 * ================================
 * Small reusable empty state markup.
 */

import { createIcon } from '../utils/uiIcons.js';

const MARKER_ICON_MAP = {
    '📅': 'calendar',
    '👥': 'clients',
    '▣': 'packages'
};

export function createEmptyState({
    title,
    description = '',
    marker = '•',
    icon = '',
    primary = null,
    secondary = null,
    className = ''
} = {}) {
    const iconName = icon || MARKER_ICON_MAP[marker] || '';

    return `
        <div class="empty-state empty-state--rich ${className}">
            <span class="empty-state__marker" aria-hidden="true">${iconName ? createIcon(iconName) : escapeHtml(marker)}</span>
            <div class="empty-state__copy">
                <strong class="empty-state__title">${escapeHtml(title || 'Пока пусто')}</strong>
                ${description ? `<p class="empty-state__text">${escapeHtml(description)}</p>` : ''}
            </div>
            ${primary || secondary ? `
                <div class="empty-state__actions">
                    ${primary ? createAction(primary, 'primary') : ''}
                    ${secondary ? createAction(secondary, 'secondary') : ''}
                </div>
            ` : ''}
        </div>
    `;
}

function createAction(action, fallbackVariant) {
    const className = action.className || `button button--${fallbackVariant}`;
    const label = escapeHtml(action.label || 'Открыть');

    if (action.href) {
        return `<a class="${className}" href="${escapeAttribute(action.href)}">${label}</a>`;
    }

    return `<button class="${className}" type="button" ${action.attrs || ''}>${label}</button>`;
}

function escapeHtml(value) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return String(value || '').replace(/[&<>"']/g, char => map[char]);
}

function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, '&#096;');
}
