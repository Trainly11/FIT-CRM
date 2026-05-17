import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

export async function getClientWorkoutLogs(userId, clientId) {
  const client = await getOwnedClient(userId, clientId);
  const logs = await prisma.workoutLog.findMany({
    where: {
      userId,
      clientId: client.id
    },
    orderBy: [
      { date: 'desc' },
      { createdAt: 'desc' }
    ]
  });

  return logs.map(serializeWorkoutLog);
}

export async function getWorkoutLogById(userId, workoutLogId) {
  const log = await getOwnedWorkoutLog(userId, workoutLogId);
  return serializeWorkoutLog(log);
}

export async function createWorkoutLog(userId, clientId, data) {
  const client = await getOwnedClient(userId, clientId);
  const normalized = normalizeWorkoutLogData(data);

  const log = await prisma.workoutLog.create({
    data: {
      ...normalized,
      userId,
      clientId: client.id
    }
  });

  return serializeWorkoutLog(log);
}

export async function updateWorkoutLog(userId, workoutLogId, updates) {
  await getOwnedWorkoutLog(userId, workoutLogId);
  const normalized = normalizeWorkoutLogData(updates, { partial: true });

  const log = await prisma.workoutLog.update({
    where: { id: Number(workoutLogId) },
    data: normalized
  });

  return serializeWorkoutLog(log);
}

export async function deleteWorkoutLog(userId, workoutLogId) {
  await getOwnedWorkoutLog(userId, workoutLogId);

  await prisma.workoutLog.delete({
    where: { id: Number(workoutLogId) }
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

async function getOwnedWorkoutLog(userId, workoutLogId) {
  const log = await prisma.workoutLog.findFirst({
    where: {
      id: Number(workoutLogId),
      userId
    }
  });

  if (!log) {
    throw new AppError('Workout log not found', 404, 'WORKOUT_LOG_NOT_FOUND');
  }

  return log;
}

function normalizeWorkoutLogData(data = {}, options = {}) {
  const normalized = {};
  const isPartial = Boolean(options.partial);

  if (!isPartial || data.date !== undefined) {
    normalized.date = normalizeDateOnly(data.date);
  }

  if (!isPartial || data.dayId !== undefined || data.trainingDayId !== undefined) {
    normalized.trainingDayId = normalizeNullableBigInt(data.dayId ?? data.trainingDayId);
  }

  if (!isPartial || data.dayName !== undefined || data.trainingDayName !== undefined) {
    normalized.trainingDayName = normalizeNullableText(data.dayName ?? data.trainingDayName);
  }

  if (!isPartial || data.comment !== undefined || data.notes !== undefined) {
    normalized.notes = normalizeNullableText(data.comment ?? data.notes);
  }

  if (!isPartial || data.exercises !== undefined) {
    normalized.exercises = normalizeExercises(data.exercises);
  }

  if (!isPartial && !normalized.trainingDayName) {
    normalized.trainingDayName = 'Тренировка';
  }

  return normalized;
}

function normalizeDateOnly(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    throw new AppError('Workout log date is required', 400, 'WORKOUT_LOG_DATE_REQUIRED');
  }

  return new Date(`${value}T00:00:00.000Z`);
}

function normalizeNullableBigInt(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized > 0 ? BigInt(Math.floor(normalized)) : null;
}

function normalizeNullableText(value) {
  const normalized = String(value || '').trim();
  return normalized || null;
}

function normalizeExercises(exercises) {
  return Array.isArray(exercises)
    ? exercises.map(normalizeExercise)
    : [];
}

function normalizeExercise(exercise = {}) {
  return {
    programExerciseId: normalizeSerializableId(exercise.programExerciseId),
    name: String(exercise.name || '').trim(),
    actualSets: normalizeStringValue(exercise.actualSets),
    actualReps: normalizeStringValue(exercise.actualReps),
    actualWeight: normalizeStringValue(exercise.actualWeight),
    comment: normalizeStringValue(exercise.comment)
  };
}

function normalizeSerializableId(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalized = Number(value);
  return Number.isSafeInteger(normalized) ? normalized : String(value);
}

function normalizeStringValue(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function serializeWorkoutLog(log) {
  return {
    id: Number(log.id),
    clientId: Number(log.clientId),
    date: toDateOnly(log.date),
    dayId: serializeBigInt(log.trainingDayId),
    dayName: log.trainingDayName || '',
    comment: log.notes || '',
    exercises: Array.isArray(log.exercises) ? log.exercises : [],
    createdAt: log.createdAt,
    updatedAt: log.updatedAt
  };
}

function serializeBigInt(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const asNumber = Number(value);
  return Number.isSafeInteger(asNumber) ? asNumber : String(value);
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
