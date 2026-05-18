import { prisma } from '../prisma/prismaClient.js';

const DEFAULT_SETTINGS = {
  theme: 'dark',
  language: 'ru',
  onboardingCompleted: false
};

export async function getSettings(userId) {
  const settings = await prisma.userSettings.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      data: DEFAULT_SETTINGS
    }
  });

  return normalizeSettings(settings.data);
}

export async function updateSettings(userId, updates = {}) {
  const currentSettings = await getSettings(userId);
  const nextSettings = normalizeSettings({
    ...currentSettings,
    ...normalizeSettingsInput(updates)
  });

  const settings = await prisma.userSettings.upsert({
    where: { userId },
    update: { data: nextSettings },
    create: {
      userId,
      data: nextSettings
    }
  });

  return normalizeSettings(settings.data);
}

function normalizeSettings(settings = {}) {
  const data = settings && typeof settings === 'object' && !Array.isArray(settings)
    ? settings
    : {};

  return {
    ...data,
    theme: typeof data.theme === 'string' && data.theme ? data.theme : DEFAULT_SETTINGS.theme,
    language: typeof data.language === 'string' && data.language ? data.language : DEFAULT_SETTINGS.language,
    onboardingCompleted: Boolean(data.onboardingCompleted)
  };
}

function normalizeSettingsInput(value = {}) {
  const data = value?.data && typeof value.data === 'object' && !Array.isArray(value.data)
    ? value.data
    : value;

  return data && typeof data === 'object' && !Array.isArray(data)
    ? data
    : {};
}
