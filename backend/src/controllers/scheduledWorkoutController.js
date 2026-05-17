import * as scheduledWorkoutService from '../services/scheduledWorkoutService.js';

export async function getScheduledWorkouts(req, res, next) {
  try {
    const workouts = await scheduledWorkoutService.getScheduledWorkouts(req.user.id);
    res.json({ data: workouts });
  } catch (error) {
    next(error);
  }
}

export async function getScheduledWorkoutById(req, res, next) {
  try {
    const workout = await scheduledWorkoutService.getScheduledWorkoutById(req.user.id, req.params.id);
    res.json({ data: workout });
  } catch (error) {
    next(error);
  }
}

export async function createScheduledWorkout(req, res, next) {
  try {
    const workout = await scheduledWorkoutService.createScheduledWorkout(req.user.id, req.body);
    res.status(201).json({ data: workout });
  } catch (error) {
    next(error);
  }
}

export async function updateScheduledWorkout(req, res, next) {
  try {
    const workout = await scheduledWorkoutService.updateScheduledWorkout(req.user.id, req.params.id, req.body);
    res.json({ data: workout });
  } catch (error) {
    next(error);
  }
}

export async function deleteScheduledWorkout(req, res, next) {
  try {
    await scheduledWorkoutService.deleteScheduledWorkout(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
