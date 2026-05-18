import * as settingsService from '../services/settingsService.js';

export async function getSettings(req, res, next) {
  try {
    const settings = await settingsService.getSettings(req.user.id);
    res.json({ data: settings });
  } catch (error) {
    next(error);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const settings = await settingsService.updateSettings(req.user.id, req.body);
    res.json({ data: settings });
  } catch (error) {
    next(error);
  }
}
