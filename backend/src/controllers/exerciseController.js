import * as exerciseService from '../services/exerciseService.js';

export async function getExercises(req, res, next) {
  try {
    const exercises = await exerciseService.getExercises(req.user.id, req.query);
    res.json({ data: exercises });
  } catch (error) {
    next(error);
  }
}

export async function createExercise(req, res, next) {
  try {
    const exercise = await exerciseService.createExercise(req.user.id, req.body);
    res.status(201).json({ data: exercise });
  } catch (error) {
    next(error);
  }
}
