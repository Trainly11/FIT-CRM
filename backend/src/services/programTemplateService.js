import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

export async function getProgramTemplates(userId) {
  const templates = await prisma.programTemplate.findMany({
    where: { userId },
    include: createTemplateInclude(),
    orderBy: [
      { updatedAt: 'desc' },
      { createdAt: 'desc' }
    ]
  });

  return templates.map(serializeTemplate);
}

export async function getProgramTemplate(userId, templateId) {
  return serializeTemplate(await getOwnedTemplate(userId, templateId));
}

export async function createProgramTemplate(userId, data = {}) {
  const title = normalizeText(data.title);

  if (!title) {
    throw new AppError('Template title is required', 400, 'TEMPLATE_TITLE_REQUIRED');
  }

  const days = normalizeTemplateDays(data.days);

  if (days.length === 0) {
    throw new AppError('Add at least one training day', 400, 'TEMPLATE_DAYS_REQUIRED');
  }

  const created = await prisma.programTemplate.create({
    data: {
      userId,
      title,
      category: normalizeNullableText(data.category ?? data.goal),
      notes: normalizeNullableText(data.notes),
      days: {
        create: days
      }
    },
    include: createTemplateInclude()
  });

  return serializeTemplate(created);
}

export async function updateProgramTemplate(userId, templateId, data = {}) {
  const template = await getOwnedTemplate(userId, templateId);
  const title = data.title !== undefined ? normalizeText(data.title) : template.title;

  if (!title) {
    throw new AppError('Template title is required', 400, 'TEMPLATE_TITLE_REQUIRED');
  }

  const days = data.days !== undefined
    ? normalizeTemplateDays(data.days)
    : normalizeTemplateDays(template.days);

  if (days.length === 0) {
    throw new AppError('Add at least one training day', 400, 'TEMPLATE_DAYS_REQUIRED');
  }

  const updated = await prisma.$transaction(async tx => {
    await tx.programTemplateDay.deleteMany({
      where: { templateId: template.id }
    });

    return tx.programTemplate.update({
      where: { id: template.id },
      data: {
        title,
        category: data.category !== undefined || data.goal !== undefined
          ? normalizeNullableText(data.category ?? data.goal)
          : template.category,
        notes: data.notes !== undefined
          ? normalizeNullableText(data.notes)
          : template.notes,
        days: {
          create: days
        }
      },
      include: createTemplateInclude()
    });
  });

  return serializeTemplate(updated);
}

export async function deleteProgramTemplate(userId, templateId) {
  const template = await getOwnedTemplate(userId, templateId);

  await prisma.programTemplate.delete({
    where: { id: template.id }
  });

  return true;
}

export async function applyProgramTemplateToClient(userId, clientId, templateId) {
  const [client, template] = await Promise.all([
    getOwnedClient(userId, clientId),
    getOwnedTemplate(userId, templateId)
  ]);

  const createdDays = await prisma.$transaction(async tx => {
    const currentDayCount = await tx.trainingDay.count({
      where: {
        userId,
        clientId: client.id
      }
    });

    const result = [];

    for (const [dayIndex, day] of template.days.entries()) {
      const createdDay = await tx.trainingDay.create({
        data: {
          userId,
          clientId: client.id,
          name: normalizeText(day.title) || `День ${currentDayCount + dayIndex + 1}`,
          notes: normalizeNullableText(day.notes),
          order: currentDayCount + dayIndex,
          exercises: {
            create: day.exercises.map((exercise, exerciseIndex) => ({
              userId,
              name: normalizeText(exercise.name) || 'Упражнение',
              sets: normalizeNonNegativeInteger(exercise.sets),
              reps: normalizeNullableText(exercise.reps),
              weight: normalizeNullableText(exercise.weight),
              notes: createCopiedExerciseNotes(exercise),
              order: exerciseIndex
            }))
          }
        },
        include: {
          exercises: {
            orderBy: [
              { order: 'asc' },
              { createdAt: 'asc' }
            ]
          }
        }
      });

      result.push(serializeTrainingDay(createdDay));
    }

    return result;
  });

  return createdDays;
}

async function getOwnedTemplate(userId, templateId) {
  const id = Number(templateId);

  if (!id) {
    throw new AppError('Template is required', 400, 'TEMPLATE_REQUIRED');
  }

  const template = await prisma.programTemplate.findFirst({
    where: {
      id,
      userId
    },
    include: createTemplateInclude()
  });

  if (!template) {
    throw new AppError('Template not found', 404, 'TEMPLATE_NOT_FOUND');
  }

  return template;
}

async function getOwnedClient(userId, clientId) {
  const id = Number(clientId);

  if (!id) {
    throw new AppError('Client is required', 400, 'CLIENT_REQUIRED');
  }

  const client = await prisma.client.findFirst({
    where: {
      id,
      userId
    }
  });

  if (!client) {
    throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
  }

  return client;
}

function createTemplateInclude() {
  return {
    days: {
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
    }
  };
}

function normalizeTemplateDays(days = []) {
  return toArray(days)
    .filter(day => normalizeText(day.title ?? day.name) || toArray(day.exercises).length > 0)
    .map((day, dayIndex) => ({
      title: normalizeText(day.title ?? day.name) || `День ${dayIndex + 1}`,
      notes: normalizeNullableText(day.notes),
      order: normalizeOrder(day.order, dayIndex),
      exercises: {
        create: toArray(day.exercises)
          .filter(exercise => normalizeText(exercise.name))
          .map((exercise, exerciseIndex) => ({
            name: normalizeText(exercise.name),
            sets: normalizeNonNegativeInteger(exercise.sets),
            reps: normalizeNullableText(exercise.reps),
            weight: normalizeNullableText(exercise.weight),
            rest: normalizeNullableText(exercise.rest),
            notes: normalizeNullableText(exercise.notes),
            order: normalizeOrder(exercise.order, exerciseIndex)
          }))
      }
    }));
}

function createCopiedExerciseNotes(exercise) {
  const rest = normalizeText(exercise.rest);
  const notes = normalizeText(exercise.notes);

  return [rest ? `Отдых: ${rest}` : '', notes]
    .filter(Boolean)
    .join('\n') || null;
}

function serializeTemplate(template) {
  const days = toArray(template.days).map(serializeTemplateDay);

  return {
    id: Number(template.id),
    title: template.title || '',
    category: template.category || '',
    notes: template.notes || '',
    days,
    dayCount: days.length,
    exerciseCount: days.reduce((sum, day) => sum + day.exercises.length, 0),
    createdAt: template.createdAt,
    updatedAt: template.updatedAt
  };
}

function serializeTemplateDay(day) {
  return {
    id: Number(day.id),
    templateId: Number(day.templateId),
    title: day.title || '',
    name: day.title || '',
    notes: day.notes || '',
    order: Number(day.order) || 0,
    exercises: toArray(day.exercises).map(serializeTemplateExercise),
    createdAt: day.createdAt,
    updatedAt: day.updatedAt
  };
}

function serializeTemplateExercise(exercise) {
  return {
    id: Number(exercise.id),
    templateDayId: Number(exercise.templateDayId),
    name: exercise.name || '',
    sets: Number(exercise.sets) || 0,
    reps: exercise.reps || '',
    weight: exercise.weight || '',
    rest: exercise.rest || '',
    notes: exercise.notes || '',
    order: Number(exercise.order) || 0,
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt
  };
}

function serializeTrainingDay(day) {
  return {
    id: Number(day.legacyId) || Number(day.id),
    backendId: Number(day.id),
    legacyId: day.legacyId ? Number(day.legacyId) : null,
    clientId: Number(day.clientId),
    name: day.name || '',
    notes: day.notes || '',
    order: Number(day.order) || 0,
    exercises: toArray(day.exercises).map(serializeProgramExercise),
    createdAt: day.createdAt,
    updatedAt: day.updatedAt
  };
}

function serializeProgramExercise(exercise) {
  return {
    id: Number(exercise.legacyId) || Number(exercise.id),
    backendId: Number(exercise.id),
    trainingDayId: Number(exercise.trainingDayId),
    legacyId: exercise.legacyId ? Number(exercise.legacyId) : null,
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

function toArray(value) {
  return Array.isArray(value) ? value : [];
}
