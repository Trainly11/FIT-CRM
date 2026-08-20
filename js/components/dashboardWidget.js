/**
 * components/dashboardWidget.js
 * ================================
 * Карточки главной. Две раскладки на одних данных:
 * десктопная (три плитки + панель ближайших) и мобильная
 * (две плитки + карточка ближайшей + список).
 *
 * Экспортируемые функции:
 * - createStatCards, createUpcomingPanel
 * - createMobileStats, createMobileHero, createMobileList, createMobilePackages
 */

import { escapeHtml } from '../utils/helpers.js';
import { createEmptyState } from './emptyState.js';
import { createIcon } from '../utils/uiIcons.js';

const AVATAR_TONES = ['tone-lime', 'tone-aqua', 'tone-cyan', 'tone-indigo', 'tone-muted'];

const STATUS_LABELS = {
    active: 'Активен',
    ending: 'Заканчивается',
    no_sessions: 'Занятия кончились',
    expired: 'Просрочен',
    none: 'Без пакета'
};

const STATUS_TONES = {
    active: 'ok',
    ending: 'warn',
    no_sessions: 'danger',
    expired: 'danger',
    none: 'off'
};

/* ------------------------------------------------------------
   Общие мелочи
   ------------------------------------------------------------ */

export function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
        return '?';
    }

    return parts.slice(0, 2).map(part => part[0].toUpperCase()).join('');
}

function getAvatarTone(seed) {
    return AVATAR_TONES[Math.abs(Number(seed) || 0) % AVATAR_TONES.length];
}

export function createAvatar(name, seed) {
    return `<span class="avatar avatar--${getAvatarTone(seed)}" aria-hidden="true">${escapeHtml(getInitials(name))}</span>`;
}

function createBadge(status) {
    const tone = STATUS_TONES[status] || 'off';
    const label = STATUS_LABELS[status] || STATUS_LABELS.none;

    return `<span class="badge badge--${tone}">${escapeHtml(label)}</span>`;
}

/* ------------------------------------------------------------
   Десктоп: три плитки
   ------------------------------------------------------------ */

function createStatCard({ label, value, unit, foot, trend }) {
    /* Бейдж у всех карточек текстовый: иконка в одной из трёх ломала строй */
    return `
        <article class="widget stat-card">
            <div class="stat-card__top">
                <span class="stat-card__label">${escapeHtml(label)}</span>
                <span class="trend trend--${trend.tone}">${escapeHtml(trend.text)}</span>
            </div>
            <p class="stat-card__value">
                ${escapeHtml(String(value))}${unit ? `<small>${escapeHtml(unit)}</small>` : ''}
            </p>
            <p class="stat-card__foot">${foot}</p>
        </article>
    `;
}

export function createStatCards({ todayStats, nextWorkout, clientStats, packageStats }) {
    const todayFoot = nextWorkout
        ? `Ближайшая в <b>${escapeHtml(nextWorkout.time)}</b> · ${escapeHtml(nextWorkout.clientName)}`
        : (todayStats.total > 0 ? 'Все тренировки на сегодня проведены' : 'На сегодня тренировок нет');

    const clientsFoot = packageStats.ending > 0
        ? `${packageStats.ending} ${plural(packageStats.ending, 'пакет заканчивается', 'пакета заканчиваются', 'пакетов заканчиваются')}`
        : 'Все пакеты в порядке';

    /* Просрочка называется один раз — в бейдже. Внизу другая мысль: когда ближайший конец. */
    const packagesFoot = packageStats.nearestEnd
        ? `Ближайшее окончание ${escapeHtml(packageStats.nearestEnd)}`
        : 'Сроки не поджимают';

    return [
        createStatCard({
            label: 'Сегодня',
            value: todayStats.total,
            unit: plural(todayStats.total, 'тренировка', 'тренировки', 'тренировок'),
            foot: todayFoot,
            trend: todayStats.completed > 0
                ? { tone: 'up', text: `${todayStats.completed} проведено` }
                : { tone: 'flat', text: 'ещё впереди' }
        }),
        createStatCard({
            label: 'Клиенты',
            value: clientStats.active,
            unit: 'активных',
            foot: clientsFoot,
            trend: { tone: 'flat', text: `${clientStats.total} всего` }
        }),
        createStatCard({
            label: 'Пакеты',
            value: packageStats.ending,
            unit: 'заканчиваются',
            foot: packagesFoot,
            trend: packageStats.expired > 0
                ? { tone: 'danger', text: `${packageStats.expired} ${plural(packageStats.expired, 'просрочен', 'просрочено', 'просрочено')}` }
                : { tone: 'flat', text: 'в норме' }
        })
    ].join('');
}

/* ------------------------------------------------------------
   Десктоп: панель ближайших тренировок
   ------------------------------------------------------------ */

export function createRows(workouts, clientsById) {
    const rows = workouts.map(workout => {
        const client = clientsById[workout.clientId];
        const progress = client && client.totalSessions
            ? `${client.remainingSessions ?? 0} из ${client.totalSessions}`
            : '';

        return `
            <div class="row" data-workout-id="${workout.id}">
                ${createAvatar(workout.clientName, workout.clientId)}
                <div class="row__main">
                    <span class="row__name">${escapeHtml(workout.clientName || 'Без клиента')}</span>
                    <span class="row__meta">${escapeHtml(workout.dateLabel)} · ${escapeHtml(workout.time)} · ${escapeHtml(workout.trainingDayName)}</span>
                </div>
                <span class="row__count">${escapeHtml(progress)}</span>
                ${createBadge(workout.packageStatus)}
            </div>
        `;
    }).join('');

    return rows || createEmptyState({
        title: 'Здесь пока пусто',
        description: 'Запланируйте тренировку — она появится в этом списке.',
        icon: 'calendar',
        primary: { label: 'Открыть календарь', href: '#calendar' },
        className: 'empty-state--compact'
    });
}

export function createUpcomingPanel(workouts, clientsById, range) {
    return `
        <section class="panel">
            <div class="panel__head">
                <h3 class="panel__title">Ближайшие тренировки</h3>
                <div class="segment segment--brand" data-dashboard-range>
                    <span class="segment__pill"></span>
                    ${['today', 'week', 'all'].map(key => `
                        <button class="segment__item" type="button"
                                aria-selected="${key === range}"
                                data-range="${key}">${rangeLabel(key)}</button>
                    `).join('')}
                </div>
            </div>
            <div class="rows">${createRows(workouts, clientsById)}</div>
        </section>
    `;
}

function rangeLabel(key) {
    return { today: 'Сегодня', week: 'Неделя', all: 'Все' }[key];
}

/* ------------------------------------------------------------
   Мобильный
   ------------------------------------------------------------ */

export function createMobileStats(todayStats, clientStats) {
    return `
        <div class="mstats">
            <article class="mstat">
                <p class="mstat__value">${todayStats.total}</p>
                <p class="mstat__label">${plural(todayStats.total, 'тренировка', 'тренировки', 'тренировок')}</p>
            </article>
            <article class="mstat">
                <p class="mstat__value">${clientStats.active}</p>
                <p class="mstat__label">клиенты</p>
            </article>
        </div>
    `;
}

export function createMobileHero(nextWorkout, client) {
    if (!nextWorkout) {
        return `
            <article class="hero-card hero-card--empty">
                <p class="hero-card__eyebrow">Сегодня</p>
                <p class="hero-card__title">Тренировок больше нет</p>
                <p class="hero-card__meta">Хороший момент, чтобы спланировать завтра.</p>
                <a class="button button--secondary button--block" href="#calendar">Открыть календарь</a>
            </article>
        `;
    }

    const progress = client && client.totalSessions
        ? ` · осталось ${client.remainingSessions ?? 0} из ${client.totalSessions}`
        : '';

    return `
        <article class="hero-card">
            <p class="hero-card__eyebrow">Ближайшая</p>
            <p class="hero-card__title">${escapeHtml(nextWorkout.clientName || 'Без клиента')}</p>
            <p class="hero-card__meta">${escapeHtml(nextWorkout.time)} · ${escapeHtml(nextWorkout.trainingDayName)}${escapeHtml(progress)}</p>
            <button class="button button--primary button--block" type="button"
                    data-dashboard-action="complete" data-workout-id="${nextWorkout.id}">
                Отметить проведённой
            </button>
        </article>
    `;
}

export function createMobileList(workouts) {
    if (workouts.length === 0) {
        return '';
    }

    const rows = workouts.map(workout => {
        const done = workout.status === 'completed';

        return `
            <div class="mrow${done ? ' mrow--done' : ''}" data-workout-id="${workout.id}">
                <span class="mrow__time">${escapeHtml(workout.time)}</span>
                <span class="mrow__main">
                    <span class="mrow__name">${escapeHtml(workout.clientName || 'Без клиента')}</span>
                    <span class="mrow__meta">${escapeHtml(workout.trainingDayName)}</span>
                </span>
                ${done ? '<span class="mrow__done" aria-label="Проведена">✓</span>' : ''}
            </div>
        `;
    }).join('');

    return `<div class="mlist">${rows}</div>`;
}

export function createMobilePackages(packageStats, endingClients) {
    if (packageStats.ending === 0 && packageStats.expired === 0) {
        return '';
    }

    const rows = endingClients.slice(0, 3).map(client => `
        <a class="mrow mrow--link" href="#client-${client.id}">
            ${createAvatar(client.name, client.id)}
            <span class="mrow__main">
                <span class="mrow__name">${escapeHtml(client.name)}</span>
                <span class="mrow__meta">осталось ${client.remainingSessions ?? 0} из ${client.totalSessions ?? 0}</span>
            </span>
            ${createBadge(client.packageStatus)}
        </a>
    `).join('');

    return `
        <section class="mpack">
            <p class="mpack__cap">Пакеты на исходе</p>
            <div class="mlist">${rows}</div>
            <a class="button button--secondary button--block" href="#subscriptions">Все пакеты</a>
        </section>
    `;
}

/* ------------------------------------------------------------
   Склонения
   ------------------------------------------------------------ */

function plural(count, one, few, many) {
    const n = Math.abs(Number(count) || 0) % 100;
    const n1 = n % 10;

    if (n > 10 && n < 20) {
        return many;
    }

    if (n1 > 1 && n1 < 5) {
        return few;
    }

    if (n1 === 1) {
        return one;
    }

    return many;
}
