import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const APP_NAME = 'FIT-CRM';
const BACKUP_VERSION = '1.0';
const DEFAULT_SETTINGS = {
  theme: 'dark',
  language: 'ru',
  onboardingCompleted: false
};
const PACKAGE_TYPES = ['sessions', 'period', 'sessions_period'];

export async function exportBackup(userId) {
  const [
    clients,
    scheduledWorkouts,
    trainingDays,
    programExercises,
    workoutLogs,
    progressMeasurements,
    readReminders,
    userSettings,
    exercises,
    programTemplates,
    programTemplateDays,
    programTemplateExercises
  ] = await Promise.all([
    prisma.client.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.scheduledWorkout.findMany({ where: { userId }, orderBy: [{ date: 'asc' }, { time: 'asc' }] }),
    prisma.trainingDay.findMany({ where: { userId }, orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] }),
    prisma.programExercise.findMany({ where: { userId }, orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] }),
    prisma.workoutLog.findMany({ where: { userId }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] }),
    prisma.progressMeasurement.findMany({ where: { userId }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] }),
    prisma.readReminder.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.userSettings.findUnique({ where: { userId } }),
    prisma.exercise.findMany({ where: { userId, isSystem: false }, orderBy: { name: 'asc' } }),
    prisma.programTemplate.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.programTemplateDay.findMany({
      where: { template: { userId } },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }]
    }),
    prisma.programTemplateExercise.findMany({
      where: { templateDay: { template: { userId } } },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }]
    })
  ]);

  return {
    metadata: {
      appName: APP_NAME,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      source: 'backend'
    },
    data: {
      clients: clients.map(serializeClient),
      scheduledWorkouts: scheduledWorkouts.map(serializeScheduledWorkout),
      trainingDays: trainingDays.map(serializeTrainingDay),
      programExercises: programExercises.map(serializeProgramExercise),
      workoutLogs: workoutLogs.map(serializeWorkoutLog),
      progressMeasurements: progressMeasurements.map(serializeProgressMeasurement),
      readReminders: readReminders.map(record => record.reminderId),
      exercises: exercises.map(serializeExercise),
      programTemplates: programTemplates.map(serializeProgramTemplate),
      programTemplateDays: programTemplateDays.map(serializeProgramTemplateDay),
      programTemplateExercises: programTemplateExercises.map(serializeProgramTemplateExercise),
      settings: normalizeSettings(userSettings?.data)
    }
  };
}

export async function importBackup(userId, backup) {
  validateBackup(backup);

  return prisma.$transaction(async tx => {
    await deleteUserData(tx, userId);

    const clientIdMap = await restoreClients(tx, userId, backup.data.clients);
    const trainingDayIdMap = await restoreTrainingDays(tx, userId, backup.data.trainingDays, clientIdMap);
    const exerciseIdMap = await restoreProgramExercises(tx, userId, backup.data.programExercises, trainingDayIdMap);

    await restoreScheduledWorkouts(tx, userId, backup.data.scheduledWorkouts, clientIdMap, trainingDayIdMap);
    await restoreWorkoutLogs(tx, userId, backup.data.workoutLogs, clientIdMap, trainingDayIdMap, exerciseIdMap);
    await restoreProgressMeasurements(tx, userId, backup.data.progressMeasurements, clientIdMap);
    await restoreReadReminders(tx, userId, backup.data.readReminders);
    await restoreExercises(tx, userId, backup.data.exercises);
    await restoreProgramTemplates(tx, userId, backup.data.programTemplates, backup.data.programTemplateDays, backup.data.programTemplateExercises);
    await restoreSettings(tx, userId, backup.data.settings);

    return exportBackupWithClient(tx, userId);
  });
}

async function deleteUserData(tx, userId) {
  await tx.readReminder.deleteMany({ where: { userId } });
  await tx.userSettings.deleteMany({ where: { userId } });
  await tx.programTemplate.deleteMany({ where: { userId } });
  await tx.workoutLog.deleteMany({ where: { userId } });
  await tx.progressMeasurement.deleteMany({ where: { userId } });
  await tx.scheduledWorkout.deleteMany({ where: { userId } });
  await tx.programExercise.deleteMany({ where: { userId } });
  await tx.trainingDay.deleteMany({ where: { userId } });
  await tx.client.deleteMany({ where: { userId } });
  await tx.exercise.deleteMany({ where: { userId } });
}

async function restoreClients(tx, userId, clients = []) {
  const idMap = new Map();

  for (const client of toArray(clients)) {
    const created = await tx.client.create({
      data: {
        userId,
        name: normalizeText(client.name) || 'Клиент',
        phone: normalizeNullableText(client.phone),
        goal: normalizeNullableText(client.goal),
        notes: normalizeNullableText(client.notes),
        subscriptionTitle: normalizeNullableText(client.subscriptionTitle),
        trainingsTotal: normalizeNonNegativeInteger(client.trainingsTotal),
        trainingsLeft: normalizeNonNegativeInteger(client.trainingsLeft),
        subscriptionEnd: normalizeDateOnly(client.subscriptionEnd),
        ...normalizeClientPackageForRestore(client),
        archivedAt: normalizeDateTime(client.archivedAt)
      }
    });

    idMap.set(String(client.id), created.id);
  }

  return idMap;
}

async function restoreTrainingDays(tx, userId, days = [], clientIdMap) {
  const idMap = new Map();

  for (const [index, day] of toArray(days).entries()) {
    const clientId = clientIdMap.get(String(day.clientId));

    if (!clientId) {
      continue;
    }

    const oldId = normalizePositiveBigInt(day.id ?? day.legacyId);
    const created = await tx.trainingDay.create({
      data: {
        userId,
        clientId,
        legacyId: oldId,
        name: normalizeText(day.name) || `День ${index + 1}`,
        notes: normalizeNullableText(day.notes),
        order: normalizeNonNegativeInteger(day.order ?? index)
      }
    });

    idMap.set(String(day.id), created.id);

    if (day.legacyId) {
      idMap.set(String(day.legacyId), created.id);
    }
  }

  return idMap;
}

async function restoreProgramExercises(tx, userId, exercises = [], trainingDayIdMap) {
  const idMap = new Map();

  for (const [index, exercise] of toArray(exercises).entries()) {
    const trainingDayId = trainingDayIdMap.get(String(exercise.trainingDayId));

    if (!trainingDayId) {
      continue;
    }

    const oldId = normalizePositiveBigInt(exercise.id ?? exercise.legacyId);
    const created = await tx.programExercise.create({
      data: {
        userId,
        trainingDayId,
        legacyId: oldId,
        name: normalizeText(exercise.name) || 'Упражнение',
        sets: normalizeNonNegativeInteger(exercise.sets),
        reps: normalizeNullableText(exercise.reps),
        weight: normalizeNullableText(exercise.weight),
        notes: normalizeNullableText(exercise.notes),
        order: normalizeNonNegativeInteger(exercise.order ?? index)
      }
    });

    idMap.set(String(exercise.id), created.id);

    if (exercise.legacyId) {
      idMap.set(String(exercise.legacyId), created.id);
    }
  }

  return idMap;
}

async function restoreScheduledWorkouts(tx, userId, workouts = [], clientIdMap, trainingDayIdMap) {
  for (const workout of toArray(workouts)) {
    const clientId = clientIdMap.get(String(workout.clientId));

    if (!clientId) {
      continue;
    }

    const trainingDayId = resolveTrainingDayId(workout.trainingDayId, trainingDayIdMap);
    await tx.scheduledWorkout.create({
      data: {
        userId,
        clientId,
        clientName: normalizeText(workout.clientName) || 'Клиент',
        trainingDayId,
        trainingDayName: normalizeNullableText(workout.trainingDayName),
        date: normalizeRequiredDateOnly(workout.date),
        time: normalizeText(workout.time) || '10:00',
        status: normalizeText(workout.status) || 'scheduled',
        notes: normalizeNullableText(workout.notes),
        completedAt: normalizeDateTime(workout.completedAt),
        chargedSubscription: Boolean(workout.chargedSubscription)
      }
    });
  }
}

async function restoreWorkoutLogs(tx, userId, logs = [], clientIdMap, trainingDayIdMap, exerciseIdMap) {
  for (const log of toArray(logs)) {
    const clientId = clientIdMap.get(String(log.clientId));

    if (!clientId) {
      continue;
    }

    await tx.workoutLog.create({
      data: {
        userId,
        clientId,
        date: normalizeRequiredDateOnly(log.date),
        trainingDayId: resolveTrainingDayId(log.trainingDayId ?? log.dayId, trainingDayIdMap),
        trainingDayName: normalizeNullableText(log.trainingDayName ?? log.dayName),
        notes: normalizeNullableText(log.notes ?? log.comment),
        exercises: normalizeWorkoutLogExercises(log.exercises, exerciseIdMap)
      }
    });
  }
}

async function restoreProgressMeasurements(tx, userId, measurements = [], clientIdMap) {
  for (const measurement of toArray(measurements)) {
    const clientId = clientIdMap.get(String(measurement.clientId));

    if (!clientId) {
      continue;
    }

    await tx.progressMeasurement.create({
      data: {
        userId,
        clientId,
        date: normalizeRequiredDateOnly(measurement.date),
        weight: normalizeNullableNumber(measurement.weight),
        chest: normalizeNullableNumber(measurement.chest),
        waist: normalizeNullableNumber(measurement.waist),
        hips: normalizeNullableNumber(measurement.hips),
        arm: normalizeNullableNumber(measurement.arm),
        thigh: normalizeNullableNumber(measurement.thigh),
        bodyFat: normalizeNullableNumber(measurement.bodyFat),
        notes: normalizeNullableText(measurement.notes)
      }
    });
  }
}

async function restoreReadReminders(tx, userId, readReminders = []) {
  const reminderIds = [...new Set(toArray(readReminders).map(normalizeText).filter(Boolean))];

  if (reminderIds.length === 0) {
    return;
  }

  await tx.readReminder.createMany({
    data: reminderIds.map(reminderId => ({ userId, reminderId })),
    skipDuplicates: true
  });
}

async function restoreExercises(tx, userId, exercises = []) {
  const seenNames = new Set();

  for (const exercise of toArray(exercises)) {
    const name = normalizeText(exercise.name);
    const nameKey = name.toLocaleLowerCase('ru-RU');

    if (!name || seenNames.has(nameKey)) {
      continue;
    }

    seenNames.add(nameKey);

    await tx.exercise.create({
      data: {
        userId,
        name,
        muscleGroup: normalizeNullableText(exercise.muscleGroup),
        category: normalizeNullableText(exercise.category),
        equipment: normalizeNullableText(exercise.equipment),
        difficulty: normalizeNullableText(exercise.difficulty),
        isSystem: false
      }
    });
  }
}

async function restoreProgramTemplates(tx, userId, templates = [], days = [], exercises = []) {
  const templateIdMap = new Map();
  const dayIdMap = new Map();
  const daysByTemplateId = groupBy(days, 'templateId');
  const exercisesByDayId = groupBy(exercises, 'templateDayId');

  for (const [templateIndex, template] of toArray(templates).entries()) {
    const created = await tx.programTemplate.create({
      data: {
        userId,
        title: normalizeText(template.title) || `Шаблон ${templateIndex + 1}`,
        category: normalizeNullableText(template.category ?? template.goal),
        notes: normalizeNullableText(template.notes)
      }
    });

    templateIdMap.set(String(template.id), created.id);

    for (const [dayIndex, day] of daysByTemplateId.get(String(template.id))?.entries() || []) {
      const createdDay = await tx.programTemplateDay.create({
        data: {
          templateId: created.id,
          title: normalizeText(day.title ?? day.name) || `День ${dayIndex + 1}`,
          notes: normalizeNullableText(day.notes),
          order: normalizeNonNegativeInteger(day.order ?? dayIndex)
        }
      });

      dayIdMap.set(String(day.id), createdDay.id);

      for (const [exerciseIndex, exercise] of exercisesByDayId.get(String(day.id))?.entries() || []) {
        const name = normalizeText(exercise.name);

        if (!name) {
          continue;
        }

        await tx.programTemplateExercise.create({
          data: {
            templateDayId: createdDay.id,
            name,
            sets: normalizeNonNegativeInteger(exercise.sets),
            reps: normalizeNullableText(exercise.reps),
            weight: normalizeNullableText(exercise.weight),
            rest: normalizeNullableText(exercise.rest),
            notes: normalizeNullableText(exercise.notes),
            order: normalizeNonNegativeInteger(exercise.order ?? exerciseIndex)
          }
        });
      }
    }
  }

  return {
    templateIdMap,
    dayIdMap
  };
}

async function restoreSettings(tx, userId, settings) {
  await tx.userSettings.create({
    data: {
      userId,
      data: normalizeSettings(settings)
    }
  });
}

async function exportBackupWithClient(tx, userId) {
  const [
    clients,
    scheduledWorkouts,
    trainingDays,
    programExercises,
    workoutLogs,
    progressMeasurements,
    readReminders,
    userSettings,
    exercises,
    programTemplates,
    programTemplateDays,
    programTemplateExercises
  ] = await Promise.all([
    tx.client.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    tx.scheduledWorkout.findMany({ where: { userId }, orderBy: [{ date: 'asc' }, { time: 'asc' }] }),
    tx.trainingDay.findMany({ where: { userId }, orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] }),
    tx.programExercise.findMany({ where: { userId }, orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] }),
    tx.workoutLog.findMany({ where: { userId }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] }),
    tx.progressMeasurement.findMany({ where: { userId }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] }),
    tx.readReminder.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    tx.userSettings.findUnique({ where: { userId } }),
    tx.exercise.findMany({ where: { userId, isSystem: false }, orderBy: { name: 'asc' } }),
    tx.programTemplate.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    tx.programTemplateDay.findMany({
      where: { template: { userId } },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }]
    }),
    tx.programTemplateExercise.findMany({
      where: { templateDay: { template: { userId } } },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }]
    })
  ]);

  return {
    metadata: {
      appName: APP_NAME,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      source: 'backend'
    },
    data: {
      clients: clients.map(serializeClient),
      scheduledWorkouts: scheduledWorkouts.map(serializeScheduledWorkout),
      trainingDays: trainingDays.map(serializeTrainingDay),
      programExercises: programExercises.map(serializeProgramExercise),
      workoutLogs: workoutLogs.map(serializeWorkoutLog),
      progressMeasurements: progressMeasurements.map(serializeProgressMeasurement),
      readReminders: readReminders.map(record => record.reminderId),
      exercises: exercises.map(serializeExercise),
      programTemplates: programTemplates.map(serializeProgramTemplate),
      programTemplateDays: programTemplateDays.map(serializeProgramTemplateDay),
      programTemplateExercises: programTemplateExercises.map(serializeProgramTemplateExercise),
      settings: normalizeSettings(userSettings?.data)
    }
  };
}

function validateBackup(backup) {
  if (!backup || typeof backup !== 'object') {
    throw new AppError('Invalid backup file', 400, 'INVALID_BACKUP');
  }

  if (backup.metadata?.appName !== APP_NAME) {
    throw new AppError('This is not a Trainly backup', 400, 'INVALID_BACKUP_APP');
  }

  if (!backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) {
    throw new AppError('Backup data is missing', 400, 'BACKUP_DATA_MISSING');
  }
}

function serializeClient(client) {
  return {
    id: client.id,
    name: client.name,
    phone: client.phone || '',
    goal: client.goal || '',
    notes: client.notes || '',
    subscriptionTitle: client.subscriptionTitle || '',
    trainingsTotal: client.trainingsTotal,
    trainingsLeft: client.trainingsLeft,
    subscriptionEnd: toDateOnly(client.subscriptionEnd),
    packageType: client.packageType || 'sessions_period',
    packageTitle: client.packageTitle || '',
    totalSessions: client.totalSessions,
    remainingSessions: client.remainingSessions,
    packageStartDate: toDateOnly(client.packageStartDate),
    packageEndDate: toDateOnly(client.packageEndDate),
    packagePrice: client.packagePrice,
    packageNotes: client.packageNotes || '',
    archivedAt: client.archivedAt,
    createdAt: client.createdAt,
    updatedAt: client.updatedAt
  };
}

function serializeScheduledWorkout(workout) {
  return {
    id: workout.id,
    clientId: workout.clientId,
    clientName: workout.clientName,
    trainingDayId: serializeBigInt(workout.trainingDayId),
    trainingDayName: workout.trainingDayName || '',
    date: toDateOnly(workout.date),
    time: workout.time,
    status: workout.status,
    notes: workout.notes || '',
    completedAt: workout.completedAt,
    chargedSubscription: workout.chargedSubscription,
    createdAt: workout.createdAt,
    updatedAt: workout.updatedAt
  };
}

function serializeTrainingDay(day) {
  return {
    id: day.id,
    clientId: day.clientId,
    legacyId: serializeBigInt(day.legacyId),
    name: day.name,
    notes: day.notes || '',
    order: day.order,
    createdAt: day.createdAt,
    updatedAt: day.updatedAt
  };
}

function serializeProgramExercise(exercise) {
  return {
    id: exercise.id,
    trainingDayId: exercise.trainingDayId,
    legacyId: serializeBigInt(exercise.legacyId),
    name: exercise.name,
    sets: exercise.sets,
    reps: exercise.reps || '',
    weight: exercise.weight || '',
    notes: exercise.notes || '',
    order: exercise.order,
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt
  };
}

function serializeWorkoutLog(log) {
  return {
    id: log.id,
    clientId: log.clientId,
    date: toDateOnly(log.date),
    trainingDayId: serializeBigInt(log.trainingDayId),
    trainingDayName: log.trainingDayName || '',
    notes: log.notes || '',
    exercises: Array.isArray(log.exercises) ? log.exercises : [],
    createdAt: log.createdAt,
    updatedAt: log.updatedAt
  };
}

function serializeProgressMeasurement(measurement) {
  return {
    id: measurement.id,
    clientId: measurement.clientId,
    date: toDateOnly(measurement.date),
    weight: measurement.weight,
    chest: measurement.chest,
    waist: measurement.waist,
    hips: measurement.hips,
    arm: measurement.arm,
    thigh: measurement.thigh,
    bodyFat: measurement.bodyFat,
    notes: measurement.notes || '',
    createdAt: measurement.createdAt,
    updatedAt: measurement.updatedAt
  };
}

function serializeExercise(exercise) {
  return {
    id: exercise.id,
    name: exercise.name,
    muscleGroup: exercise.muscleGroup || '',
    category: exercise.category || '',
    equipment: exercise.equipment || '',
    difficulty: exercise.difficulty || '',
    isSystem: Boolean(exercise.isSystem),
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt
  };
}

function serializeProgramTemplate(template) {
  return {
    id: template.id,
    title: template.title,
    category: template.category || '',
    notes: template.notes || '',
    createdAt: template.createdAt,
    updatedAt: template.updatedAt
  };
}

function serializeProgramTemplateDay(day) {
  return {
    id: day.id,
    templateId: day.templateId,
    title: day.title,
    notes: day.notes || '',
    order: day.order,
    createdAt: day.createdAt,
    updatedAt: day.updatedAt
  };
}

function serializeProgramTemplateExercise(exercise) {
  return {
    id: exercise.id,
    templateDayId: exercise.templateDayId,
    name: exercise.name,
    sets: exercise.sets,
    reps: exercise.reps || '',
    weight: exercise.weight || '',
    rest: exercise.rest || '',
    notes: exercise.notes || '',
    order: exercise.order,
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt
  };
}

function resolveTrainingDayId(value, trainingDayIdMap) {
  const mappedId = trainingDayIdMap.get(String(value));
  return mappedId ? BigInt(mappedId) : normalizePositiveBigInt(value);
}

function normalizeWorkoutLogExercises(exercises, exerciseIdMap) {
  return toArray(exercises).map(exercise => ({
    ...exercise,
    programExerciseId: resolveExerciseId(exercise.programExerciseId, exerciseIdMap)
  }));
}

function resolveExerciseId(value, exerciseIdMap) {
  const mappedId = exerciseIdMap.get(String(value));

  if (mappedId) {
    return mappedId;
  }

  return value ?? null;
}

function normalizeSettings(settings = {}) {
  const data = settings && typeof settings === 'object' && !Array.isArray(settings)
    ? settings
    : {};

  return {
    ...data,
    theme: data.theme || 'dark',
    language: data.language || 'ru',
    onboardingCompleted: Boolean(data.onboardingCompleted)
  };
}

function normalizeRequiredDateOnly(value) {
  return normalizeDateOnly(value) || new Date();
}

function normalizeDateOnly(value) {
  if (!value) {
    return null;
  }

  const dateOnly = toDateOnly(value);
  return dateOnly ? new Date(`${dateOnly}T00:00:00.000Z`) : null;
}

function normalizeDateTime(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizePositiveBigInt(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  if (typeof value === 'bigint') {
    return value > 0n ? value : null;
  }

  const normalized = String(value).trim();

  if (!/^\d+$/.test(normalized)) {
    return null;
  }

  const bigint = BigInt(normalized);
  return bigint > 0n ? bigint : null;
}

function normalizeNullableNumber(value) {
  if (value === '' || value === null || value === undefined) {
    return null;
  }

  const normalized = Number(String(value).replace(',', '.'));
  return Number.isFinite(normalized) ? normalized : null;
}

function normalizeNonNegativeInteger(value) {
  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized > 0 ? Math.floor(normalized) : 0;
}

function normalizeNullableInteger(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalized = Number(value);
  return Number.isFinite(normalized) ? Math.max(0, Math.floor(normalized)) : null;
}

function normalizeNullableText(value) {
  const normalized = normalizeText(value);
  return normalized || null;
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeClientPackageForRestore(client = {}) {
  const packageType = normalizePackageType(client.packageType || inferPackageType(client));
  const hasSessions = packageType === 'sessions' || packageType === 'sessions_period';
  const totalSessions = hasSessions ? normalizeNullableInteger(client.totalSessions ?? client.trainingsTotal) : null;
  const remainingSessions = hasSessions
    ? normalizeNullableInteger(client.remainingSessions ?? client.trainingsLeft ?? totalSessions)
    : null;
  const packageEndDate = normalizeDateOnly(client.packageEndDate ?? client.subscriptionEnd);
  const packageTitle = normalizeNullableText(client.packageTitle ?? client.subscriptionTitle);

  return {
    packageType,
    packageTitle,
    totalSessions,
    remainingSessions,
    packageStartDate: normalizeDateOnly(client.packageStartDate),
    packageEndDate,
    packagePrice: normalizeNullableNumber(client.packagePrice),
    packageNotes: normalizeNullableText(client.packageNotes),
    subscriptionTitle: packageTitle,
    trainingsTotal: totalSessions ?? 0,
    trainingsLeft: remainingSessions ?? 0,
    subscriptionEnd: packageEndDate
  };
}

function normalizePackageType(value) {
  const normalized = String(value || '').trim();
  return PACKAGE_TYPES.includes(normalized) ? normalized : 'sessions_period';
}

function inferPackageType(client = {}) {
  const totalSessions = normalizeNullableInteger(client.totalSessions ?? client.trainingsTotal);
  const packageEndDate = normalizeDateOnly(client.packageEndDate ?? client.subscriptionEnd);

  if (totalSessions && packageEndDate) {
    return 'sessions_period';
  }

  if (totalSessions) {
    return 'sessions';
  }

  if (packageEndDate) {
    return 'period';
  }

  return 'sessions_period';
}

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function groupBy(items, key) {
  const groups = new Map();

  toArray(items).forEach(item => {
    const groupKey = String(item?.[key] ?? '');

    if (!groups.has(groupKey)) {
      groups.set(groupKey, []);
    }

    groups.get(groupKey).push(item);
  });

  return groups;
}

function toDateOnly(value) {
  if (!value) {
    return '';
  }

  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

function serializeBigInt(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const asNumber = Number(value);
  return Number.isSafeInteger(asNumber) ? asNumber : String(value);
}
