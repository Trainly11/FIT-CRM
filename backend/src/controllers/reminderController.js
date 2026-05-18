import * as reminderService from '../services/reminderService.js';

export async function getReadReminders(req, res, next) {
  try {
    const reminderIds = await reminderService.getReadReminders(req.user.id);
    res.json({ data: reminderIds });
  } catch (error) {
    next(error);
  }
}

export async function markReminderAsRead(req, res, next) {
  try {
    const reminderIds = await reminderService.markReminderAsRead(req.user.id, req.body?.reminderId);
    res.status(201).json({ data: reminderIds });
  } catch (error) {
    next(error);
  }
}

export async function markAllRemindersAsRead(req, res, next) {
  try {
    const reminderIds = await reminderService.markAllRemindersAsRead(req.user.id, req.body?.reminderIds);
    res.status(201).json({ data: reminderIds });
  } catch (error) {
    next(error);
  }
}

export async function clearReadReminderIds(req, res, next) {
  try {
    const reminderIds = await reminderService.clearReadReminderIds(req.user.id);
    res.json({ data: reminderIds });
  } catch (error) {
    next(error);
  }
}
