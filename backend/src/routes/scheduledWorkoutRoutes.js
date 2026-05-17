import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as scheduledWorkoutController from '../controllers/scheduledWorkoutController.js';

const router = Router();

router.use(authMiddleware);

router.get('/', scheduledWorkoutController.getScheduledWorkouts);
router.get('/:id', scheduledWorkoutController.getScheduledWorkoutById);
router.post('/', scheduledWorkoutController.createScheduledWorkout);
router.patch('/:id', scheduledWorkoutController.updateScheduledWorkout);
router.delete('/:id', scheduledWorkoutController.deleteScheduledWorkout);

export default router;
