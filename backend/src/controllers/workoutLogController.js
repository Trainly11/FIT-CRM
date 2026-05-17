import * as workoutLogService from '../services/workoutLogService.js';

export async function getClientWorkoutLogs(req, res, next) {
  try {
    const logs = await workoutLogService.getClientWorkoutLogs(req.user.id, req.params.clientId);
    res.json({ data: logs });
  } catch (error) {
    next(error);
  }
}

export async function getWorkoutLogById(req, res, next) {
  try {
    const log = await workoutLogService.getWorkoutLogById(req.user.id, req.params.id);
    res.json({ data: log });
  } catch (error) {
    next(error);
  }
}

export async function createWorkoutLog(req, res, next) {
  try {
    const log = await workoutLogService.createWorkoutLog(req.user.id, req.params.clientId, req.body);
    res.status(201).json({ data: log });
  } catch (error) {
    next(error);
  }
}

export async function updateWorkoutLog(req, res, next) {
  try {
    const log = await workoutLogService.updateWorkoutLog(req.user.id, req.params.id, req.body);
    res.json({ data: log });
  } catch (error) {
    next(error);
  }
}

export async function deleteWorkoutLog(req, res, next) {
  try {
    await workoutLogService.deleteWorkoutLog(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
