/**
 * components/scheduledWorkoutCard.js
 * ================================
 * Карточка тренировки в расписании.
 */

import { getStatusMeta } from '../storage/scheduledWorkoutStore.js';
import { formatScheduledWorkoutDateTime } from '../utils/helpers.js';

export function createScheduledWorkoutCard(workout) {
    const status = getStatusMeta(workout.status);
    const isScheduled = workout.status === 'scheduled';
    const isInactive = workout.status === 'cancelled' || workout.status === 'missed';

    return `
        <article class="scheduled-workout-card scheduled-workout-card--${escapeAttribute(workout.status)}" data-scheduled-workout-id="${workout.id}">
            <time class="scheduled-workout-card__time" datetime="${escapeAttribute(`${workout.date}T${workout.time}`)}">
                ${escapeHtml(formatScheduledWorkoutDateTime(workout.date, workout.time))}
            </time>
            <div class="scheduled-workout-card__main">
                <header class="scheduled-workout-card__header">
                    <div>
                        <h3 class="scheduled-workout-card__client">${escapeHtml(workout.clientName)}</h3>
                        <p class="scheduled-workout-card__type">${escapeHtml(workout.trainingDayName)}</p>
                    </div>
                    <span class="scheduled-workout-card__status ${status.className}">
                        ${escapeHtml(status.label)}
                    </span>
                </header>
                ${workout.notes ? `<p class="scheduled-workout-card__notes">${escapeHtml(workout.notes)}</p>` : ''}
                <div class="scheduled-workout-card__actions">
                    ${isScheduled ? `
                        <button class="button button--primary button--sm" type="button" data-calendar-action="start" data-workout-id="${workout.id}">
                            Начать
                        </button>
                        <button class="button button--secondary button--sm" type="button" data-calendar-action="edit" data-workout-id="${workout.id}">
                            Перенести
                        </button>
                        <button class="button button--text button--sm" type="button" data-calendar-action="missed" data-workout-id="${workout.id}">
                            Пропуск
                        </button>
                        <button class="button button--text button--sm program-action--danger" type="button" data-calendar-action="cancel" data-workout-id="${workout.id}">
                            Отменить
                        </button>
                        <button class="button button--text button--sm program-action--danger" type="button" data-calendar-action="delete" data-workout-id="${workout.id}">
                            Удалить
                        </button>
                    ` : `
                        ${isInactive ? `
                            <button class="button button--secondary button--sm" type="button" data-calendar-action="restore" data-workout-id="${workout.id}">
                                Вернуть
                            </button>
                        ` : ''}
                        <button class="button button--text button--sm program-action--danger" type="button" data-calendar-action="delete" data-workout-id="${workout.id}">
                            Удалить
                        </button>
                    `}
                </div>
            </div>
        </article>
    `;
}

function escapeHtml(value) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };

    return String(value).replace(/[&<>"']/g, m => map[m]);
}

function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, '&#096;');
}
