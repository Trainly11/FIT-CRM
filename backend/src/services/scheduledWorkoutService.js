import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const VALID_STATUSES = ['scheduled', 'completed', 'cancelled', 'missed'];

export async function getScheduledWorkouts(userId) {
  const workouts = await prisma.scheduledWorkout.findMany({
    where: { userId },
    orderBy: [
      { date: 'asc' },
      { time: 'asc' }
    ]
  });

  return workouts.map(serializeScheduledWorkout);
}

export async function getScheduledWorkoutById(userId, workoutId) {
  const workout = await prisma.scheduledWorkout.findFirst({
    where: {
      id: Number(workoutId),
      userId
    }
  });

  if (!workout) {
    throw new AppError('Scheduled workout not found', 404, 'SCHEDULED_WORKOUT_NOT_FOUND');
  }

  return serializeScheduledWorkout(workout);
}

export async function createScheduledWorkout(userId, data) {
  const normalized = await normalizeScheduledWorkoutData(userId, data);

  const workout = await prisma.scheduledWorkout.create({
    data: {
      ...normalized,
      userId
    }
  });

  return serializeScheduledWorkout(workout);
}

export async function updateScheduledWorkout(userId, workoutId, updates) {
  await getScheduledWorkoutById(userId, workoutId);

  const normalized = await normalizeScheduledWorkoutData(userId, updates, { partial: true });

  const workout = await prisma.scheduledWorkout.update({
    where: { id: Number(workoutId) },
    data: normalized
  });

  return serializeScheduledWorkout(workout);
}

export async function deleteScheduledWorkout(userId, workoutId) {
  await getScheduledWorkoutById(userId, workoutId);

  await prisma.scheduledWorkout.delete({
    where: { id: Number(workoutId) }
  });

  return true;
}

async function normalizeScheduledWorkoutData(userId, data = {}, options = {}) {
  const normalized = {};
  const isPartial = Boolean(options.partial);

  if (!isPartial || data.clientId !== undefined) {
    const client = await getOwnedClient(userId, data.clientId);
    normalized.clientId = client.id;
    normalized.clientName = normalizeText(data.clientName) || client.name;
  }

  if (!isPartial || data.trainingDayId !== undefined) {
    normalized.trainingDayId = normalizeNullableBigInt(data.trainingDayId);
  }

  if (!isPartial || data.trainingDayName !== undefined) {
    normalized.trainingDayName = normalizeNullableText(data.trainingDayName);
  }

  if (!isPartial || data.date !== undefined) {
    normalized.date = normalizeDateOnly(data.date);
  }

  if (!isPartial || data.time !== undefined) {
    normalized.time = normalizeRequiredText(data.time, 'Workout time is required', 'WORKOUT_TIME_REQUIRED');
  }

  if (!isPartial || data.status !== undefined) {
    normalized.status = normalizeStatus(data.status);
  }

  if (!isPartial || data.notes !== undefined) {
    normalized.notes = normalizeNullableText(data.notes);
  }

  if (!isPartial || data.completedAt !== undefined) {
    normalized.completedAt = normalizeDateTime(data.completedAt);
  }

  if (!isPartial || data.chargedSubscription !== undefined) {
    normalized.chargedSubscription = Boolean(data.chargedSubscription);
  }

  if (!isPartial && !normalized.trainingDayName) {
    normalized.trainingDayName = 'Тренировка';
  }

  return normalized;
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

function normalizeStatus(status) {
  const normalized = normalizeText(status) || 'scheduled';

  if (!VALID_STATUSES.includes(normalized)) {
    throw new AppError('Invalid scheduled workout status', 400, 'INVALID_WORKOUT_STATUS');
  }

  return normalized;
}

function normalizeDateOnly(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    throw new AppError('Workout date is required', 400, 'WORKOUT_DATE_REQUIRED');
  }

  return new Date(`${value}T00:00:00.000Z`);
}

function normalizeDateTime(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeRequiredText(value, message, code) {
  const normalized = normalizeText(value);

  if (!normalized) {
    throw new AppError(message, 400, code);
  }

  return normalized;
}

function normalizeNullableText(value) {
  const normalized = normalizeText(value);
  return normalized || null;
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeNullableBigInt(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized > 0 ? BigInt(Math.floor(normalized)) : null;
}

function serializeScheduledWorkout(workout) {
  return {
    ...workout,
    trainingDayId: serializeBigInt(workout.trainingDayId)
  };
}

function serializeBigInt(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const asNumber = Number(value);
  return Number.isSafeInteger(asNumber) ? asNumber : String(value);
}
