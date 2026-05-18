/**
 * storage/localStorage.js
 * ================================
 * Управление хранилищем данных в localStorage.
 * Экспортирует функции для сохранения и загрузки данных.
 * 
 * Экспортируемые функции:
 * - initStorage()
 * - getClients()
 * - saveClients(clients)
 * - getTrainings()
 * - saveTrainings(trainings)
 * - clearStorage()
 */

const STORAGE_KEY_CLIENTS = 'crm_clients';
const STORAGE_KEY_TRAININGS = 'crm_trainings';
const STORAGE_KEY_SCHEDULED_WORKOUTS = 'crm_scheduled_workouts';
const STORAGE_KEY_SETTINGS = 'crm_settings';
const STORAGE_KEY_READ_REMINDERS = 'crm_read_reminders';
const STORAGE_KEY_PROGRESS_MEASUREMENTS = 'crm_progress_measurements';
const DEFAULT_SETTINGS = { theme: 'dark', language: 'ru', onboardingCompleted: false };

const SCOPED_STORAGE_KEYS = new Set([
    STORAGE_KEY_CLIENTS,
    STORAGE_KEY_TRAININGS,
    STORAGE_KEY_SCHEDULED_WORKOUTS,
    STORAGE_KEY_SETTINGS,
    STORAGE_KEY_READ_REMINDERS,
    STORAGE_KEY_PROGRESS_MEASUREMENTS
]);

const LEGACY_DATA_KEYS = [
    STORAGE_KEY_CLIENTS,
    STORAGE_KEY_TRAININGS,
    STORAGE_KEY_SCHEDULED_WORKOUTS,
    STORAGE_KEY_SETTINGS,
    STORAGE_KEY_READ_REMINDERS,
    STORAGE_KEY_PROGRESS_MEASUREMENTS
];

// Инициализировать хранилище (проверить, есть ли данные, если нет - пусто)
export function initStorage() {
    try {
        const clients = localStorage.getItem(getScopedStorageKey(STORAGE_KEY_CLIENTS));
        const trainings = localStorage.getItem(getScopedStorageKey(STORAGE_KEY_TRAININGS));
        
        return {
            hasData: !!clients && !!trainings,
            clients: clients ? JSON.parse(clients) : [],
            trainings: trainings ? JSON.parse(trainings) : []
        };
    } catch (error) {
        console.error('Error initializing storage:', error);
        return { hasData: false, clients: [], trainings: [] };
    }
}

// Получить всех клиентов из хранилища
export function getClients() {
    try {
        const data = localStorage.getItem(getScopedStorageKey(STORAGE_KEY_CLIENTS));
        const parsed = data ? JSON.parse(data) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error('Error getting clients from storage:', error);
        return [];
    }
}

// Сохранить клиентов в хранилище
export function saveClients(clients) {
    try {
        localStorage.setItem(getScopedStorageKey(STORAGE_KEY_CLIENTS), JSON.stringify(clients));
        return true;
    } catch (error) {
        console.error('Error saving clients to storage:', error);
        return false;
    }
}

// Получить все тренировки из хранилища
export function getTrainings() {
    try {
        const data = localStorage.getItem(getScopedStorageKey(STORAGE_KEY_TRAININGS));
        const parsed = data ? JSON.parse(data) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error('Error getting trainings from storage:', error);
        return [];
    }
}

// Сохранить тренировки в хранилище
export function saveTrainings(trainings) {
    try {
        localStorage.setItem(getScopedStorageKey(STORAGE_KEY_TRAININGS), JSON.stringify(trainings));
        return true;
    } catch (error) {
        console.error('Error saving trainings to storage:', error);
        return false;
    }
}

export function getScheduledWorkouts() {
    try {
        const data = localStorage.getItem(getScopedStorageKey(STORAGE_KEY_SCHEDULED_WORKOUTS));
        const parsed = data ? JSON.parse(data) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error('Error getting scheduled workouts from storage:', error);
        return [];
    }
}

export function saveScheduledWorkouts(workouts) {
    try {
        localStorage.setItem(getScopedStorageKey(STORAGE_KEY_SCHEDULED_WORKOUTS), JSON.stringify(workouts));
        return true;
    } catch (error) {
        console.error('Error saving scheduled workouts to storage:', error);
        return false;
    }
}

export function getReadReminders() {
    try {
        const data = localStorage.getItem(getScopedStorageKey(STORAGE_KEY_READ_REMINDERS));
        const parsed = data ? JSON.parse(data) : [];
        return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
    } catch (error) {
        console.error('Error getting read reminders from storage:', error);
        return [];
    }
}

export function saveReadReminders(readReminderIds) {
    try {
        const normalizedIds = Array.isArray(readReminderIds)
            ? [...new Set(readReminderIds.filter(Boolean).map(String))]
            : [];
        localStorage.setItem(getScopedStorageKey(STORAGE_KEY_READ_REMINDERS), JSON.stringify(normalizedIds));
        return true;
    } catch (error) {
        console.error('Error saving read reminders to storage:', error);
        return false;
    }
}

export function getProgressMeasurements() {
    try {
        const data = localStorage.getItem(getScopedStorageKey(STORAGE_KEY_PROGRESS_MEASUREMENTS));
        const parsed = data ? JSON.parse(data) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error('Error getting progress measurements from storage:', error);
        return [];
    }
}

export function saveProgressMeasurements(measurements) {
    try {
        localStorage.setItem(
            getScopedStorageKey(STORAGE_KEY_PROGRESS_MEASUREMENTS),
            JSON.stringify(Array.isArray(measurements) ? measurements : [])
        );
        return true;
    } catch (error) {
        console.error('Error saving progress measurements to storage:', error);
        return false;
    }
}

// Получить настройки приложения
export function getSettings() {
    try {
        const data = localStorage.getItem(getScopedStorageKey(STORAGE_KEY_SETTINGS));
        const parsed = data ? JSON.parse(data) : DEFAULT_SETTINGS;
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? normalizeSettings(parsed)
            : DEFAULT_SETTINGS;
    } catch (error) {
        console.error('Error getting settings from storage:', error);
        return DEFAULT_SETTINGS;
    }
}

// Сохранить настройки приложения
export function saveSettings(settings) {
    try {
        localStorage.setItem(getScopedStorageKey(STORAGE_KEY_SETTINGS), JSON.stringify(normalizeSettings(settings)));
        return true;
    } catch (error) {
        console.error('Error saving settings to storage:', error);
        return false;
    }
}

// Очистить всё хранилище (для тестирования/сброса)
export function clearStorage() {
    try {
        localStorage.removeItem(getScopedStorageKey(STORAGE_KEY_CLIENTS));
        localStorage.removeItem(getScopedStorageKey(STORAGE_KEY_TRAININGS));
        localStorage.removeItem(getScopedStorageKey(STORAGE_KEY_SCHEDULED_WORKOUTS));
        localStorage.removeItem(getScopedStorageKey(STORAGE_KEY_SETTINGS));
        localStorage.removeItem(getScopedStorageKey(STORAGE_KEY_READ_REMINDERS));
        localStorage.removeItem(getScopedStorageKey(STORAGE_KEY_PROGRESS_MEASUREMENTS));
        return true;
    } catch (error) {
        console.error('Error clearing storage:', error);
        return false;
    }
}

export function clearLegacyLocalData() {
    try {
        const keysToRemove = [];

        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);

            if (isLegacyDataKey(key)) {
                keysToRemove.push(key);
            }
        }

        keysToRemove.forEach(key => localStorage.removeItem(key));
        return true;
    } catch (error) {
        console.error('Error clearing legacy local data:', error);
        return false;
    }
}

function normalizeSettings(settings = {}) {
    const data = settings && typeof settings === 'object' && !Array.isArray(settings)
        ? settings
        : {};

    return {
        ...data,
        theme: data.theme || DEFAULT_SETTINGS.theme,
        language: data.language || DEFAULT_SETTINGS.language,
        onboardingCompleted: Boolean(data.onboardingCompleted)
    };
}

export function getScopedStorageKey(baseKey) {
    if (!SCOPED_STORAGE_KEYS.has(baseKey)) {
        return baseKey;
    }

    const userId = getCurrentUserId();
    return userId ? `${baseKey}_${userId}` : baseKey;
}

export function getCurrentUserId() {
    try {
        const user = JSON.parse(localStorage.getItem('crm_current_user')) || null;
        return user?.id ? String(user.id) : '';
    } catch {
        return '';
    }
}

function isLegacyDataKey(key) {
    if (!key) {
        return false;
    }

    return LEGACY_DATA_KEYS.some(baseKey => key === baseKey || key.startsWith(`${baseKey}_`))
        || key.startsWith('crm_migrated_training_programs_')
        || key.startsWith('crm_migrated_workout_logs_');
}
