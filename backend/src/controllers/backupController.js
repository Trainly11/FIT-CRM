import * as backupService from '../services/backupService.js';

export async function exportBackup(req, res, next) {
  try {
    const backup = await backupService.exportBackup(req.user.id);
    res.json({ data: backup });
  } catch (error) {
    next(error);
  }
}

export async function importBackup(req, res, next) {
  try {
    const backup = await backupService.importBackup(req.user.id, req.body);
    res.json({ data: backup });
  } catch (error) {
    next(error);
  }
}
