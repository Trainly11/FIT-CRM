import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const MAX_PRISMA_INT = 2147483647;

export async function getClientProgram(userId, clientId) {
  const client = await getOwnedClient(userId, clientId);
  const days = await prisma.trainingDay.findMany({
    where: {
      userId,
      clientId: client.id
    },
    include: {
      exercises: {
        orderBy: [
          { order: 'asc' },
          { createdAt: 'asc' }
        ]
      }
    },
    orderBy: [
      { order: 'asc' },
      { createdAt: 'asc' }
    ]
  });

  return days.map(serializeTrainingDay);
}

export async function createTrainingDay(userId, clientId, data = {}) {
  const client = await getOwnedClient(userId, clientId);
  const order = await getNextDayOrder(userId, client.id);

  const day = await prisma.trainingDay.create({
    data: {
      userId,
      clientId: client.id,
      legacyId: normalizeNullableBigInt(data.legacyId),
      name: normalizeText(data.name) || getDefaultDayName(order),
      notes: normalizeNullableText(data.notes),
      order: normalizeOrder(data.order, order)
    },
    include: { exercises: true }
  });

  return serializeTrainingDay(day);
}

export async function updateTrainingDay(userId, dayId, updates = {}) {
  const day = await getOwnedTrainingDay(userId, dayId);
  const data = {};

  if (updates.name !== undefined) {
    data.name = normalizeText(updates.name) || day.name;
  }

  if (updates.notes !== undefined) {
    data.notes = normalizeNullableText(updates.notes);
  }

  if (updates.order !== undefined) {
    data.order = normalizeOrder(updates.order, day.order);
  }

  const updatedDay = await prisma.trainingDay.update({
    where: { id: day.id },
    data,
    include: {
      exercises: {
        orderBy: [
          { order: 'asc' },
          { createdAt: 'asc' }
        ]
      }
    }
  });

  return serializeTrainingDay(updatedDay);
}

export async function deleteTrainingDay(userId, dayId) {
  const day = await getOwnedTrainingDay(userId, dayId);

  await prisma.trainingDay.delete({
    where: { id: day.id }
  });

  return true;
}

export async function createProgramExercise(userId, dayId, data = {}) {
  const day = await getOwnedTrainingDay(userId, dayId);
  const order = await getNextExerciseOrder(userId, day.id);

  const exercise = await prisma.programExercise.create({
    data: {
      userId,
      trainingDayId: day.id,
      legacyId: normalizeNullableBigInt(data.legacyId),
      name: normalizeText(data.name) || 'Упражнение',
      sets: normalizeNonNegativeInteger(data.sets),
      reps: normalizeNullableText(data.reps),
      weight: normalizeNullableText(data.weight),
      notes: normalizeNullableText(data.notes),
      order: normalizeOrder(data.order, order)
    }
  });

  return serializeProgramExercise(exercise);
}

export async function updateProgramExercise(userId, exerciseId, updates = {}) {
  const exercise = await getOwnedProgramExercise(userId, exerciseId);
  const data = {};

  if (updates.name !== undefined) {
    data.name = normalizeText(updates.name) || exercise.name;
  }

  if (updates.sets !== undefined) {
    data.sets = normalizeNonNegativeInteger(updates.sets);
  }

  if (updates.reps !== undefined) {
    data.reps = normalizeNullableText(updates.reps);
  }

  if (updates.weight !== undefined) {
    data.weight = normalizeNullableText(updates.weight);
  }

  if (updates.notes !== undefined) {
    data.notes = normalizeNullableText(updates.notes);
  }

  if (updates.order !== undefined) {
    data.order = normalizeOrder(updates.order, exercise.order);
  }

  const updatedExercise = await prisma.programExercise.update({
    where: { id: exercise.id },
    data
  });

  return serializeProgramExercise(updatedExercise);
}

export async function deleteProgramExercise(userId, exerciseId) {
  const exercise = await getOwnedProgramExercise(userId, exerciseId);

  await prisma.programExercise.delete({
    where: { id: exercise.id }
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

async function getOwnedTrainingDay(userId, dayId) {
  const day = await prisma.trainingDay.findFirst({
    where: {
      userId,
      OR: createIdWhere(dayId)
    }
  });

  if (!day) {
    throw new AppError('Training day not found', 404, 'TRAINING_DAY_NOT_FOUND');
  }

  return day;
}

async function getOwnedProgramExercise(userId, exerciseId) {
  const exercise = await prisma.programExercise.findFirst({
    where: {
      userId,
      OR: createIdWhere(exerciseId)
    }
  });

  if (!exercise) {
    throw new AppError('Program exercise not found', 404, 'PROGRAM_EXERCISE_NOT_FOUND');
  }

  return exercise;
}

function createIdWhere(value) {
  const normalized = Number(value);
  const conditions = [];

  if (Number.isSafeInteger(normalized) && normalized > 0 && normalized <= MAX_PRISMA_INT) {
    conditions.push({ id: normalized });
  }

  const legacyId = normalizeNullableBigInt(value);

  if (legacyId !== null) {
    conditions.push({ legacyId });
  }

  return conditions.length > 0 ? conditions : [{ id: -1 }];
}

async function getNextDayOrder(userId, clientId) {
  const count = await prisma.trainingDay.count({
    where: { userId, clientId }
  });

  return count;
}

async function getNextExerciseOrder(userId, trainingDayId) {
  const count = await prisma.programExercise.count({
    where: { userId, trainingDayId }
  });

  return count;
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeNullableText(value) {
  const normalized = normalizeText(value);
  return normalized || null;
}

function normalizeNonNegativeInteger(value) {
  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized > 0 ? Math.floor(normalized) : 0;
}

function normalizeOrder(value, fallback) {
  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized >= 0 ? Math.floor(normalized) : fallback;
}

function normalizeNullableBigInt(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized > 0 ? BigInt(Math.floor(normalized)) : null;
}

function serializeTrainingDay(day) {
  return {
    id: serializeBigInt(day.legacyId) || Number(day.id),
    backendId: Number(day.id),
    legacyId: serializeBigInt(day.legacyId),
    clientId: Number(day.clientId),
    name: day.name || '',
    notes: day.notes || '',
    order: Number(day.order) || 0,
    exercises: Array.isArray(day.exercises) ? day.exercises.map(serializeProgramExercise) : [],
    createdAt: day.createdAt,
    updatedAt: day.updatedAt
  };
}

function serializeProgramExercise(exercise) {
    return {
    id: serializeBigInt(exercise.legacyId) || Number(exercise.id),
    backendId: Number(exercise.id),
    trainingDayId: Number(exercise.trainingDayId),
    legacyId: serializeBigInt(exercise.legacyId),
    name: exercise.name || '',
    sets: Number(exercise.sets) || 0,
    reps: exercise.reps || '',
    weight: exercise.weight || '',
    notes: exercise.notes || '',
    order: Number(exercise.order) || 0,
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt
  };
}

function serializeBigInt(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const asNumber = Number(value);
  return Number.isSafeInteger(asNumber) ? asNumber : String(value);
}

function getDefaultDayName(index) {
  const labels = ['День A', 'День B', 'День C'];
  return labels[index] || `День ${index + 1}`;
}
