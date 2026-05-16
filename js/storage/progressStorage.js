import * as storage from './localStorage.js';
import { getTodayDate } from '../utils/helpers.js';

const NUMERIC_FIELDS = ['weight', 'chest', 'waist', 'hips', 'arm', 'thigh', 'bodyFat'];

export function getProgressMeasurements() {
    return storage.getProgressMeasurements()
        .map(normalizeMeasurement)
        .sort(sortMeasurements);
}

export function getClientProgressMeasurements(clientId) {
    return getProgressMeasurements()
        .filter(measurement => Number(measurement.clientId) === Number(clientId));
}

export function addProgressMeasurement(measurement) {
    const normalized = normalizeMeasurement({
        ...measurement,
        id: Date.now(),
        createdAt: new Date().toISOString()
    });

    validateMeasurement(normalized);

    const measurements = getProgressMeasurements();
    measurements.push(normalized);
    saveMeasurements(measurements);
    return normalized;
}

export function updateProgressMeasurement(measurementId, updates) {
    const measurements = getProgressMeasurements();
    const index = measurements.findIndex(measurement => measurement.id === Number(measurementId));

    if (index === -1) {
        throw new Error('Замер не найден');
    }

    const updated = normalizeMeasurement({
        ...measurements[index],
        ...updates,
        id: measurements[index].id,
        clientId: measurements[index].clientId,
        createdAt: measurements[index].createdAt
    });

    validateMeasurement(updated);
    measurements[index] = updated;
    saveMeasurements(measurements);
    return updated;
}

export function deleteProgressMeasurement(measurementId) {
    const measurements = getProgressMeasurements();
    const filtered = measurements.filter(measurement => measurement.id !== Number(measurementId));

    if (filtered.length === measurements.length) {
        throw new Error('Замер не найден');
    }

    saveMeasurements(filtered);
    return true;
}

function normalizeMeasurement(measurement) {
    const normalized = {
        id: Number(measurement.id) || Date.now(),
        clientId: Number(measurement.clientId) || null,
        date: measurement.date || getTodayDate(),
        notes: String(measurement.notes || '').trim(),
        createdAt: measurement.createdAt || new Date().toISOString()
    };

    NUMERIC_FIELDS.forEach(field => {
        normalized[field] = normalizeNumber(measurement[field]);
    });

    return normalized;
}

function normalizeNumber(value) {
    if (value === '' || value === null || value === undefined) {
        return null;
    }

    const normalized = Number(String(value).replace(',', '.'));
    return Number.isFinite(normalized) ? normalized : null;
}

function validateMeasurement(measurement) {
    if (!measurement.clientId) {
        throw new Error('Клиент не найден');
    }

    if (!measurement.date) {
        throw new Error('Укажите дату замера');
    }
}

function saveMeasurements(measurements) {
    const saved = storage.saveProgressMeasurements(
        measurements.map(normalizeMeasurement).sort(sortMeasurements)
    );

    if (!saved) {
        throw new Error('Не удалось сохранить замер');
    }
}

function sortMeasurements(first, second) {
    const dateCompare = String(second.date).localeCompare(String(first.date));

    if (dateCompare !== 0) {
        return dateCompare;
    }

    return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
}
