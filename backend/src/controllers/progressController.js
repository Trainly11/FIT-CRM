import * as progressService from '../services/progressService.js';

export async function getProgressMeasurements(req, res, next) {
  try {
    const measurements = await progressService.getProgressMeasurements(req.user.id);
    res.json({ data: measurements });
  } catch (error) {
    next(error);
  }
}

export async function getClientProgressMeasurements(req, res, next) {
  try {
    const measurements = await progressService.getClientProgressMeasurements(req.user.id, req.params.clientId);
    res.json({ data: measurements });
  } catch (error) {
    next(error);
  }
}

export async function createProgressMeasurement(req, res, next) {
  try {
    const measurement = await progressService.createProgressMeasurement(req.user.id, req.params.clientId, req.body);
    res.status(201).json({ data: measurement });
  } catch (error) {
    next(error);
  }
}

export async function updateProgressMeasurement(req, res, next) {
  try {
    const measurement = await progressService.updateProgressMeasurement(req.user.id, req.params.id, req.body);
    res.json({ data: measurement });
  } catch (error) {
    next(error);
  }
}

export async function deleteProgressMeasurement(req, res, next) {
  try {
    await progressService.deleteProgressMeasurement(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
