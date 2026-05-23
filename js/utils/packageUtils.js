export const PACKAGE_TYPES = ['sessions', 'period', 'sessions_period'];

const DEFAULT_PACKAGE_TYPE = 'sessions_period';
const SESSION_PACKAGE_TYPES = new Set(['sessions', 'sessions_period']);
const DATE_PACKAGE_TYPES = new Set(['period', 'sessions_period']);

export function normalizePackageType(value) {
    const normalized = String(value || '').trim();
    return PACKAGE_TYPES.includes(normalized) ? normalized : DEFAULT_PACKAGE_TYPE;
}

export function packageHasSessionLimit(clientOrType) {
    const type = typeof clientOrType === 'string'
        ? normalizePackageType(clientOrType)
        : normalizePackageType(clientOrType?.packageType);

    return SESSION_PACKAGE_TYPES.has(type);
}

export function packageHasDateLimit(clientOrType) {
    const type = typeof clientOrType === 'string'
        ? normalizePackageType(clientOrType)
        : normalizePackageType(clientOrType?.packageType);

    return DATE_PACKAGE_TYPES.has(type);
}

export function getPackageTitle(client) {
    return client?.packageTitle || client?.subscriptionTitle || 'Пакет';
}

export function getPackageTotalSessions(client) {
    return normalizeNullableInteger(client?.totalSessions ?? client?.trainingsTotal);
}

export function getPackageRemainingSessions(client) {
    return normalizeNullableInteger(client?.remainingSessions ?? client?.trainingsLeft);
}

export function getPackageStartDate(client) {
    return normalizeDateOnly(client?.packageStartDate);
}

export function getPackageEndDate(client) {
    return normalizeDateOnly(client?.packageEndDate ?? client?.subscriptionEnd);
}

export function getPackagePrice(client) {
    return normalizeNullableNumber(client?.packagePrice);
}

export function getPackageNotes(client) {
    return client?.packageNotes || '';
}

export function getPackageProgress(client) {
    if (!packageHasSessionLimit(client)) {
        return null;
    }

    const total = getPackageTotalSessions(client) || 0;
    const remaining = getPackageRemainingSessions(client) || 0;

    if (total <= 0) {
        return null;
    }

    return {
        total,
        remaining,
        percent: Math.max(0, Math.min(100, Math.round((remaining / total) * 100)))
    };
}

export function createPackageAliases(data = {}) {
    const type = normalizePackageType(data.packageType || inferPackageType(data));
    const hasSessions = packageHasSessionLimit(type);
    const title = data.packageTitle ?? data.subscriptionTitle ?? '';
    const totalSessions = hasSessions ? normalizeNullableInteger(data.totalSessions ?? data.trainingsTotal) : null;
    const remainingSessions = hasSessions
        ? normalizeNullableInteger(data.remainingSessions ?? data.trainingsLeft ?? totalSessions)
        : null;
    const packageStartDate = normalizeDateOnly(data.packageStartDate);
    const packageEndDate = normalizeDateOnly(data.packageEndDate ?? data.subscriptionEnd);

    return {
        ...data,
        packageType: type,
        packageTitle: title,
        totalSessions,
        remainingSessions,
        packageStartDate,
        packageEndDate,
        subscriptionTitle: title,
        subscriptionEnd: packageEndDate,
        trainingsTotal: totalSessions ?? 0,
        trainingsLeft: remainingSessions ?? 0
    };
}

export function getPackageStatus(client) {
    const type = normalizePackageType(client?.packageType);
    const totalSessions = getPackageTotalSessions(client);
    const remainingSessions = getPackageRemainingSessions(client);
    const endDate = getPackageEndDate(client);
    const endTime = getDateTime(endDate);
    const hasSessions = packageHasSessionLimit(type);
    const hasDate = packageHasDateLimit(type);

    if (hasSessions && (!totalSessions || totalSessions <= 0)) {
        return createStatus('none');
    }

    if (hasDate && !Number.isFinite(endTime)) {
        return createStatus('none');
    }

    if (hasDate && endTime < getTodayTime()) {
        return createStatus('expired');
    }

    if (hasSessions && (!remainingSessions || remainingSessions <= 0)) {
        return createStatus('no_sessions');
    }

    if (hasSessions && remainingSessions <= 3) {
        return createStatus('ending');
    }

    return createStatus('active');
}

export function formatPackageSummary(client) {
    const type = normalizePackageType(client?.packageType);
    const totalSessions = getPackageTotalSessions(client);
    const remainingSessions = getPackageRemainingSessions(client);
    const endDate = getPackageEndDate(client);

    if (type === 'period') {
        return endDate ? `Действует до ${formatDate(endDate)}` : 'Период не указан';
    }

    if (type === 'sessions') {
        return totalSessions
            ? `${totalSessions} ${getTrainingWord(totalSessions)} · осталось ${remainingSessions ?? 0}`
            : 'Количество тренировок не указано';
    }

    const sessionsPart = totalSessions
        ? `${totalSessions} ${getTrainingWord(totalSessions)} · осталось ${remainingSessions ?? 0}`
        : 'Количество тренировок не указано';
    const datePart = endDate ? `до ${formatDate(endDate)}` : 'без даты окончания';

    return `${sessionsPart} · ${datePart}`;
}

export function formatPackageTypeLabel(type) {
    const labels = {
        sessions: 'Пакет тренировок',
        period: 'Период',
        sessions_period: 'Пакет + срок'
    };

    return labels[normalizePackageType(type)];
}

export function formatPackageDate(dateStr) {
    return formatDate(dateStr);
}

export function validatePackageData(data = {}) {
    const errors = [];
    const rawType = String(data.packageType || '').trim();
    const type = normalizePackageType(rawType);
    const totalSessions = normalizeNullableInteger(data.totalSessions ?? data.trainingsTotal);
    const remainingSessions = normalizeNullableInteger(data.remainingSessions ?? data.trainingsLeft);
    const endDate = normalizeDateOnly(data.packageEndDate ?? data.subscriptionEnd);
    const hasSessions = packageHasSessionLimit(type);
    const hasRequiredEndDate = packageHasDateLimit(type);
    const price = data.packagePrice;

    if (!PACKAGE_TYPES.includes(rawType)) {
        errors.push('Выберите тип пакета');
    }

    if (hasSessions) {
        if (!Number.isInteger(totalSessions) || totalSessions <= 0) {
            errors.push('Укажите количество тренировок');
        }

        if (!Number.isInteger(remainingSessions) || remainingSessions < 0 || remainingSessions > totalSessions) {
            errors.push('Оставшиеся тренировки должны быть от 0 до общего количества');
        }
    }

    if (hasRequiredEndDate && !endDate) {
        errors.push('Укажите дату окончания');
    }

    if (endDate && !isValidDateOnly(endDate)) {
        errors.push('Некорректная дата окончания');
    }

    if (price !== null && price !== undefined && price !== '') {
        const normalizedPrice = Number(String(price).replace(',', '.'));
        if (!Number.isFinite(normalizedPrice) || normalizedPrice < 0) {
            errors.push('Цена должна быть положительным числом');
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

export function normalizePackageFormData(data = {}) {
    const type = normalizePackageType(data.packageType);
    const hasSessions = packageHasSessionLimit(type);
    const totalSessions = hasSessions ? normalizeNullableInteger(data.totalSessions ?? data.trainingsTotal) : null;
    const remainingSessions = hasSessions
        ? normalizeNullableInteger(data.remainingSessions ?? data.trainingsLeft ?? totalSessions)
        : null;
    const packageStartDate = normalizeDateOnly(data.packageStartDate);
    const packageEndDate = normalizeDateOnly(data.packageEndDate ?? data.subscriptionEnd);
    const packagePrice = normalizeNullableNumber(data.packagePrice);
    const packageTitle = String(data.packageTitle ?? data.subscriptionTitle ?? '').trim();
    const packageNotes = String(data.packageNotes || '').trim();

    return createPackageAliases({
        packageType: type,
        packageTitle,
        totalSessions,
        remainingSessions,
        packageStartDate,
        packageEndDate,
        packagePrice,
        packageNotes
    });
}

function inferPackageType(data = {}) {
    const totalSessions = normalizeNullableInteger(data.totalSessions ?? data.trainingsTotal);
    const endDate = normalizeDateOnly(data.packageEndDate ?? data.subscriptionEnd);

    if (totalSessions && endDate) {
        return 'sessions_period';
    }

    if (totalSessions) {
        return 'sessions';
    }

    if (endDate) {
        return 'period';
    }

    return DEFAULT_PACKAGE_TYPE;
}

export function normalizeDateOnly(value) {
    if (!value) {
        return '';
    }

    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return value;
    }

    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '';
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDate(dateStr) {
    const [year, month, day] = String(dateStr || '').split('-');

    if (!year || !month || !day) {
        return 'Не указано';
    }

    return `${day}.${month}.${year}`;
}

function createStatus(status) {
    const meta = {
        active: {
            className: 'card__status--active',
            label: 'Активен'
        },
        ending: {
            className: 'card__status--ending',
            label: 'Скоро заканчивается'
        },
        expired: {
            className: 'card__status--expired',
            label: 'Просрочен'
        },
        no_sessions: {
            className: 'card__status--expired',
            label: 'Нет занятий'
        },
        none: {
            className: 'card__status--none',
            label: 'Нет пакета'
        }
    };

    return {
        status,
        ...meta[status]
    };
}

function normalizeNullableInteger(value) {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    const normalized = Number(value);
    return Number.isFinite(normalized) ? Math.max(0, Math.floor(normalized)) : null;
}

function normalizeNullableNumber(value) {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    const normalized = Number(String(value).replace(',', '.'));
    return Number.isFinite(normalized) ? normalized : null;
}

function isValidDateOnly(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) {
        return false;
    }

    const date = new Date(`${value}T00:00:00`);
    return !Number.isNaN(date.getTime());
}

function getTodayTime() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today.getTime();
}

function getDateTime(dateStr) {
    const [year, month, day] = String(dateStr || '').split('-').map(Number);

    if (!year || !month || !day) {
        return Number.NaN;
    }

    return new Date(year, month - 1, day).getTime();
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
