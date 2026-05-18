import { prisma } from '../prisma/prismaClient.js';

export async function getReadReminders(userId) {
  const records = await prisma.readReminder.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' }
  });

  return records.map(record => record.reminderId);
}

export async function markReminderAsRead(userId, reminderId) {
  const normalizedReminderId = normalizeReminderId(reminderId);

  if (!normalizedReminderId) {
    return getReadReminders(userId);
  }

  await prisma.readReminder.upsert({
    where: {
      userId_reminderId: {
        userId,
        reminderId: normalizedReminderId
      }
    },
    update: {},
    create: {
      userId,
      reminderId: normalizedReminderId
    }
  });

  return getReadReminders(userId);
}

export async function markAllRemindersAsRead(userId, reminderIds = []) {
  const uniqueIds = [...new Set(
    (Array.isArray(reminderIds) ? reminderIds : [])
      .map(normalizeReminderId)
      .filter(Boolean)
  )];

  if (uniqueIds.length === 0) {
    return getReadReminders(userId);
  }

  await prisma.readReminder.createMany({
    data: uniqueIds.map(reminderId => ({ userId, reminderId })),
    skipDuplicates: true
  });

  return getReadReminders(userId);
}

export async function clearReadReminderIds(userId) {
  await prisma.readReminder.deleteMany({
    where: { userId }
  });

  return [];
}

function normalizeReminderId(value) {
  return String(value || '').trim();
}
