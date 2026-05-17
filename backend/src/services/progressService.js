import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const NUMERIC_FIELDS = ['weight', 'chest', 'waist', 'hips', 'arm', 'thigh', 'bodyFat'];

export async function getProgressMeasurements(userId) {
  const measurements = await prisma.progressMeasurement.findMany({
    where: { userId },
    orderBy: [
      { date: 'desc' },
      { createdAt: 'desc' }
    ]
  });

  return measurements.map(serializeProgressMeasurement);
}

export async function getClientProgressMeasurements(userId, clientId) {
  const client = await getOwnedClient(userId, clientId);
  const measurements = await prisma.progressMeasurement.findMany({
    where: {
      userId,
      clientId: client.id
    },
    orderBy: [
      { date: 'desc' },
      { createdAt: 'desc' }
    ]
  });

  return measurements.map(serializeProgressMeasurement);
}

export async function createProgressMeasurement(userId, clientId, data) {
  const client = await getOwnedClient(userId, clientId);
  const normalized = normalizeProgressMeasurementData(data);

  const measurement = await prisma.progressMeasurement.create({
    data: {
      ...normalized,
      userId,
      clientId: client.id
    }
  });

  return serializeProgressMeasurement(measurement);
}

export async function updateProgressMeasurement(userId, measurementId, updates) {
  await getOwnedProgressMeasurement(userId, measurementId);
  const normalized = normalizeProgressMeasurementData(updates, { partial: true });

  const measurement = await prisma.progressMeasurement.update({
    where: { id: Number(measurementId) },
    data: normalized
  });

  return serializeProgressMeasurement(measurement);
}

export async function deleteProgressMeasurement(userId, measurementId) {
  await getOwnedProgressMeasurement(userId, measurementId);

  await prisma.progressMeasurement.delete({
    where: { id: Number(measurementId) }
  });

  return true;
}

async function getOwnedClient(userId, clientId) {
  const normalizedClientId = Number(clientId);

  if (!normalizedClientId) {
    throw new AppError('Client is required', 400, 'CLIENT_REQUIRED');
  }

  const client = await prisma.client.findFirst({
    where: {
      id: normalizedClientId,
      userId
    }
  });

  if (!client) {
    throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
  }

  return client;
}

async function getOwnedProgressMeasurement(userId, measurementId) {
  const measurement = await prisma.progressMeasurement.findFirst({
    where: {
      id: Number(measurementId),
      userId
    }
  });

  if (!measurement) {
    throw new AppError('Progress measurement not found', 404, 'PROGRESS_MEASUREMENT_NOT_FOUND');
  }

  return measurement;
}

function normalizeProgressMeasurementData(data = {}, options = {}) {
  const normalized = {};
  const isPartial = Boolean(options.partial);

  if (!isPartial || data.date !== undefined) {
    normalized.date = normalizeDateOnly(data.date);
  }

  NUMERIC_FIELDS.forEach(field => {
    if (!isPartial || data[field] !== undefined) {
      normalized[field] = normalizeNullableNumber(data[field]);
    }
  });

  if (!isPartial || data.notes !== undefined) {
    normalized.notes = normalizeNullableText(data.notes);
  }

  return normalized;
}

function normalizeDateOnly(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    throw new AppError('Measurement date is required', 400, 'MEASUREMENT_DATE_REQUIRED');
  }

  return new Date(`${value}T00:00:00.000Z`);
}

function normalizeNullableNumber(value) {
  if (value === '' || value === null || value === undefined) {
    return null;
  }

  const normalized = Number(String(value).replace(',', '.'));
  return Number.isFinite(normalized) ? normalized : null;
}

function normalizeNullableText(value) {
  const normalized = String(value || '').trim();
  return normalized || null;
}

function serializeProgressMeasurement(measurement) {
  return {
    ...measurement,
    date: toDateOnly(measurement.date)
  };
}

function toDateOnly(value) {
    if (!value) {
        return '';
    }

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
    }

    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return value;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}
