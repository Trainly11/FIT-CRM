import { AppError } from '../middleware/errorMiddleware.js';
import { prisma } from '../prisma/prismaClient.js';

const SYSTEM_EXERCISES = [
  { name: 'Приседания', muscleGroup: 'Квадрицепс', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Приседания со штангой', muscleGroup: 'Квадрицепс', category: 'Силовое', equipment: 'Штанга', difficulty: 'Средний' },
  { name: 'Жим ногами', muscleGroup: 'Квадрицепс', category: 'Силовое', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Выпады', muscleGroup: 'Ягодицы', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Болгарские выпады', muscleGroup: 'Ягодицы', category: 'Силовое', equipment: 'Скамья', difficulty: 'Средний' },
  { name: 'Румынская тяга', muscleGroup: 'Бицепс бедра', category: 'Силовое', equipment: 'Штанга', difficulty: 'Средний' },
  { name: 'Ягодичный мост', muscleGroup: 'Ягодицы', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Хип-траст', muscleGroup: 'Ягодицы', category: 'Силовое', equipment: 'Штанга', difficulty: 'Средний' },
  { name: 'Гиперэкстензия', muscleGroup: 'Бицепс бедра', category: 'Силовое', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Сгибание ног лёжа', muscleGroup: 'Бицепс бедра', category: 'Силовое', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Разгибание ног', muscleGroup: 'Квадрицепс', category: 'Силовое', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Подъём на носки стоя', muscleGroup: 'Икры', category: 'Силовое', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Тяга верхнего блока', muscleGroup: 'Спина', category: 'Силовое', equipment: 'Блок', difficulty: 'Новичок' },
  { name: 'Горизонтальная тяга', muscleGroup: 'Спина', category: 'Силовое', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Тяга гантели одной рукой', muscleGroup: 'Спина', category: 'Силовое', equipment: 'Гантели', difficulty: 'Средний' },
  { name: 'Подтягивания', muscleGroup: 'Спина', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Продвинутый' },
  { name: 'Тяга штанги в наклоне', muscleGroup: 'Спина', category: 'Силовое', equipment: 'Штанга', difficulty: 'Средний' },
  { name: 'Тяга к лицу', muscleGroup: 'Плечи', category: 'Силовое', equipment: 'Блок', difficulty: 'Средний' },
  { name: 'Жим лёжа', muscleGroup: 'Грудь', category: 'Силовое', equipment: 'Штанга', difficulty: 'Средний' },
  { name: 'Жим гантелей лёжа', muscleGroup: 'Грудь', category: 'Силовое', equipment: 'Гантели', difficulty: 'Средний' },
  { name: 'Отжимания', muscleGroup: 'Грудь', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Сведение рук в тренажёре', muscleGroup: 'Грудь', category: 'Силовое', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Жим гантелей сидя', muscleGroup: 'Плечи', category: 'Силовое', equipment: 'Гантели', difficulty: 'Средний' },
  { name: 'Разведения гантелей в стороны', muscleGroup: 'Плечи', category: 'Силовое', equipment: 'Гантели', difficulty: 'Новичок' },
  { name: 'Разведения гантелей в наклоне', muscleGroup: 'Плечи', category: 'Силовое', equipment: 'Гантели', difficulty: 'Средний' },
  { name: 'Сгибание рук с гантелями', muscleGroup: 'Бицепс', category: 'Силовое', equipment: 'Гантели', difficulty: 'Новичок' },
  { name: 'Сгибание рук со штангой', muscleGroup: 'Бицепс', category: 'Силовое', equipment: 'Штанга', difficulty: 'Новичок' },
  { name: 'Молотковые сгибания', muscleGroup: 'Бицепс', category: 'Силовое', equipment: 'Гантели', difficulty: 'Новичок' },
  { name: 'Разгибание рук на блоке', muscleGroup: 'Трицепс', category: 'Силовое', equipment: 'Блок', difficulty: 'Новичок' },
  { name: 'Французский жим', muscleGroup: 'Трицепс', category: 'Силовое', equipment: 'Гантели', difficulty: 'Средний' },
  { name: 'Отжимания на брусьях', muscleGroup: 'Трицепс', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Продвинутый' },
  { name: 'Планка', muscleGroup: 'Пресс', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Боковая планка', muscleGroup: 'Пресс', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Средний' },
  { name: 'Скручивания', muscleGroup: 'Пресс', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Подъём ног', muscleGroup: 'Пресс', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Средний' },
  { name: 'Велосипед', muscleGroup: 'Пресс', category: 'Силовое', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Берпи', muscleGroup: 'Всё тело', category: 'Функциональное', equipment: 'Без оборудования', difficulty: 'Средний' },
  { name: 'Махи гирей', muscleGroup: 'Всё тело', category: 'Функциональное', equipment: 'Гиря', difficulty: 'Средний' },
  { name: 'Трастеры с гантелями', muscleGroup: 'Всё тело', category: 'Функциональное', equipment: 'Гантели', difficulty: 'Средний' },
  { name: 'TRX тяга', muscleGroup: 'Спина', category: 'Функциональное', equipment: 'TRX/петли', difficulty: 'Новичок' },
  { name: 'Беговая дорожка', muscleGroup: 'Кардио', category: 'Кардио', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Эллипс', muscleGroup: 'Кардио', category: 'Кардио', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Велотренажёр', muscleGroup: 'Кардио', category: 'Кардио', equipment: 'Тренажёр', difficulty: 'Новичок' },
  { name: 'Гребной тренажёр', muscleGroup: 'Кардио', category: 'Кардио', equipment: 'Тренажёр', difficulty: 'Средний' },
  { name: 'Скакалка', muscleGroup: 'Кардио', category: 'Кардио', equipment: 'Без оборудования', difficulty: 'Средний' },
  { name: 'Динамическая разминка', muscleGroup: 'Всё тело', category: 'Разминка', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Мобилизация грудного отдела', muscleGroup: 'Мобилити', category: 'Мобилити', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Мобилизация тазобедренных суставов', muscleGroup: 'Мобилити', category: 'Мобилити', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Растяжка задней поверхности бедра', muscleGroup: 'Растяжка', category: 'Растяжка', equipment: 'Без оборудования', difficulty: 'Новичок' },
  { name: 'Растяжка грудных мышц', muscleGroup: 'Растяжка', category: 'Растяжка', equipment: 'Без оборудования', difficulty: 'Новичок' }
];

const EXERCISE_ALIASES = new Map([
  ['Жим лёжа', ['жим штанги лежа', 'жим штанги лёжа', 'bench press']],
  ['Ягодичный мост', ['хип траст', 'hip thrust', 'мост']],
  ['Хип-траст', ['hip thrust', 'ягодичный мост']],
  ['Румынская тяга', ['рдл', 'румынка', 'тяга на прямых ногах']],
  ['Тяга верхнего блока', ['вертикальная тяга', 'верхний блок']],
  ['Горизонтальная тяга', ['тяга сидя', 'тяга блока сидя']],
  ['Разведения гантелей в стороны', ['махи в стороны', 'отведения гантелей']]
].map(([name, aliases]) => [normalizeNameKey(name), aliases]));

let systemExercisesSeeded = false;

export async function getExercises(userId, filters = {}) {
  await ensureSystemExercises();

  const where = {
    AND: [
      {
        OR: [
          { isSystem: true, userId: null },
          { isSystem: false, userId }
        ]
      },
      ...createFilterConditions(filters)
    ]
  };

  const exercises = await prisma.exercise.findMany({
    where,
    orderBy: [
      { name: 'asc' },
      { isSystem: 'desc' }
    ]
  });

  return exercises
    .filter(exercise => matchesExerciseSearch(exercise, filters.search))
    .map(serializeExercise);
}

export async function createExercise(userId, data = {}) {
  await ensureSystemExercises();

  const normalized = normalizeExerciseInput(data);

  if (!normalized.name) {
    throw new AppError('Exercise name is required', 400, 'EXERCISE_NAME_REQUIRED');
  }

  const existing = await prisma.exercise.findFirst({
    where: {
      name: {
        equals: normalized.name,
        mode: 'insensitive'
      },
      OR: [
        { isSystem: true, userId: null },
        { isSystem: false, userId }
      ]
    }
  });

  if (existing) {
    throw new AppError('Exercise already exists', 409, 'EXERCISE_ALREADY_EXISTS');
  }

  const exercise = await prisma.exercise.create({
    data: {
      userId,
      name: normalized.name,
      muscleGroup: normalized.muscleGroup,
      category: normalized.category,
      equipment: normalized.equipment,
      difficulty: normalized.difficulty,
      isSystem: false
    }
  });

  return serializeExercise(exercise);
}

async function ensureSystemExercises() {
  if (systemExercisesSeeded) {
    return;
  }

  const existingExercises = await prisma.exercise.findMany({
    where: {
      isSystem: true,
      userId: null
    },
    select: {
      name: true
    }
  });

  const existingNames = new Set(existingExercises.map(exercise => normalizeNameKey(exercise.name)));
  const missingExercises = SYSTEM_EXERCISES
    .filter(exercise => !existingNames.has(normalizeNameKey(exercise.name)));

  if (missingExercises.length > 0) {
    const now = new Date();
    await prisma.exercise.createMany({
      data: missingExercises.map(exercise => ({
        ...exercise,
        userId: null,
        isSystem: true,
        createdAt: now,
        updatedAt: now
      }))
    });
  }

  systemExercisesSeeded = true;
}

function createFilterConditions(filters = {}) {
  const conditions = [];
  const muscleGroup = normalizeText(filters.muscleGroup);
  const category = normalizeText(filters.category);

  if (muscleGroup) {
    conditions.push({ muscleGroup });
  }

  if (category) {
    conditions.push({ category });
  }

  return conditions;
}

function normalizeExerciseInput(data = {}) {
  return {
    name: normalizeText(data.name),
    muscleGroup: normalizeNullableText(data.muscleGroup),
    category: normalizeNullableText(data.category),
    equipment: normalizeNullableText(data.equipment),
    difficulty: normalizeNullableText(data.difficulty)
  };
}

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeNullableText(value) {
  const normalized = normalizeText(value);
  return normalized || null;
}

function normalizeNameKey(value) {
  return normalizeForSearch(value);
}

function normalizeForSearch(value) {
  return normalizeText(value)
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/g, 'е')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zа-я0-9]+/giu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSearchTokens(value) {
  return normalizeForSearch(value)
    .split(' ')
    .filter(Boolean);
}

function matchesExerciseSearch(exercise, search) {
  const normalizedSearch = normalizeForSearch(search);

  if (!normalizedSearch) {
    return true;
  }

  const searchableText = getExerciseSearchText(exercise);

  if (searchableText.includes(normalizedSearch)) {
    return true;
  }

  const searchTokens = getSearchTokens(search);
  return searchTokens.length > 0
    && searchTokens.every(token => searchableText.includes(token));
}

function getExerciseSearchText(exercise) {
  const aliases = EXERCISE_ALIASES.get(normalizeNameKey(exercise.name)) || [];
  return normalizeForSearch([
    exercise.name,
    ...aliases
  ].filter(Boolean).join(' '));
}

function serializeExercise(exercise) {
  return {
    id: Number(exercise.id),
    userId: exercise.userId === null || exercise.userId === undefined ? null : Number(exercise.userId),
    name: exercise.name || '',
    muscleGroup: exercise.muscleGroup || '',
    category: exercise.category || '',
    equipment: exercise.equipment || '',
    difficulty: exercise.difficulty || '',
    isSystem: Boolean(exercise.isSystem),
    createdAt: exercise.createdAt,
    updatedAt: exercise.updatedAt
  };
}
