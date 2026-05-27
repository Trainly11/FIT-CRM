import { getTodayDate } from './helpers.js';
import { getScopedStorageKey } from '../storage/localStorage.js';
import * as auth from './auth.js';

export const ALLOWED_BACKUP_KEYS = [
    'crm_clients',
    'crm_trainings',
    'crm_scheduled_workouts',
    'crm_settings',
    'crm_read_reminders',
    'crm_progress_measurements'
];

const APP_NAME = 'FIT-CRM';
const BACKUP_VERSION = '1.0';
const DEFAULT_BACKUP_VALUES = {
    crm_clients: [],
    crm_trainings: [],
    crm_scheduled_workouts: [],
    crm_settings: { theme: 'dark', language: 'ru', onboardingCompleted: false },
    crm_read_reminders: [],
    crm_progress_measurements: []
};

export function getBackupData() {
    const data = {};

    ALLOWED_BACKUP_KEYS.forEach(key => {
        const rawValue = localStorage.getItem(getScopedStorageKey(key));
        data[key] = parseStoredValue(rawValue, key);
    });

    return {
        metadata: {
            appName: APP_NAME,
            version: BACKUP_VERSION,
            exportedAt: new Date().toISOString()
        },
        data
    };
}

export function exportBackup() {
    const backup = getBackupData();
    downloadBackup(backup);
}

export async function exportBackendBackup(fetchBackup) {
    if (!auth.getToken()) {
        exportBackup();
        return;
    }

    const backup = await fetchBackup();
    downloadBackup(backup);
}

function downloadBackup(backup) {
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `trainly-backup-${getTodayDate()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

export async function importBackup(file) {
    const backup = await readBackupFile(file);
    restoreBackupData(backup);
    return backup;
}

export async function importBackendBackup(file, restoreBackup) {
    const backup = await readBackupFile(file);

    if (!auth.getToken()) {
        restoreBackupData(backup);
        return backup;
    }

    return restoreBackup(backup);
}

export function restoreBackupData(backup) {
    validateBackup(backup);

    ALLOWED_BACKUP_KEYS.forEach(key => {
        const value = Object.prototype.hasOwnProperty.call(backup.data, key)
            ? backup.data[key]
            : getDefaultBackupValue(key);

        localStorage.setItem(getScopedStorageKey(key), JSON.stringify(normalizeBackupValue(key, value)));
    });

    return true;
}

function parseStoredValue(rawValue, key) {
    if (rawValue == null) {
        return getDefaultBackupValue(key);
    }

    try {
        return normalizeBackupValue(key, JSON.parse(rawValue));
    } catch {
        return rawValue;
    }
}

function normalizeBackupValue(key, value) {
    if (key === 'crm_settings') {
        return value && typeof value === 'object' && !Array.isArray(value)
            ? value
            : getDefaultBackupValue(key);
    }

    if (Object.prototype.hasOwnProperty.call(DEFAULT_BACKUP_VALUES, key)) {
        return Array.isArray(value) ? value : getDefaultBackupValue(key);
    }

    return value;
}

function getDefaultBackupValue(key) {
    const value = DEFAULT_BACKUP_VALUES[key];

    if (Array.isArray(value)) {
        return [...value];
    }

    if (value && typeof value === 'object') {
        return { ...value };
    }

    return null;
}

function readBackupFile(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            reject(new Error('Выберите JSON-файл резервной копии'));
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            try {
                resolve(JSON.parse(String(reader.result || '{}')));
            } catch {
                reject(new Error('Не удалось прочитать JSON-файл'));
            }
        };

        reader.onerror = () => reject(new Error('Не удалось открыть файл'));
        reader.readAsText(file);
    });
}

function validateBackup(backup) {
    if (!backup || typeof backup !== 'object') {
        throw new Error('Некорректный файл резервной копии');
    }

    if (backup.metadata?.appName !== APP_NAME) {
        throw new Error('Это не резервная копия Trainly');
    }

    if (!backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) {
        throw new Error('В файле нет данных для импорта');
    }
}
