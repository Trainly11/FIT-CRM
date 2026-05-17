import * as programService from '../services/programService.js';

export async function getClientProgram(req, res, next) {
  try {
    const program = await programService.getClientProgram(req.user.id, req.params.clientId);
    res.json({ data: program });
  } catch (error) {
    next(error);
  }
}

export async function createTrainingDay(req, res, next) {
  try {
    const day = await programService.createTrainingDay(req.user.id, req.params.clientId, req.body);
    res.status(201).json({ data: day });
  } catch (error) {
    next(error);
  }
}

export async function updateTrainingDay(req, res, next) {
  try {
    const day = await programService.updateTrainingDay(req.user.id, req.params.id, req.body);
    res.json({ data: day });
  } catch (error) {
    next(error);
  }
}

export async function deleteTrainingDay(req, res, next) {
  try {
    await programService.deleteTrainingDay(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function createProgramExercise(req, res, next) {
  try {
    const exercise = await programService.createProgramExercise(req.user.id, req.params.dayId, req.body);
    res.status(201).json({ data: exercise });
  } catch (error) {
    next(error);
  }
}

export async function updateProgramExercise(req, res, next) {
  try {
    const exercise = await programService.updateProgramExercise(req.user.id, req.params.id, req.body);
    res.json({ data: exercise });
  } catch (error) {
    next(error);
  }
}

export async function deleteProgramExercise(req, res, next) {
  try {
    await programService.deleteProgramExercise(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
