import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as workoutLogController from '../controllers/workoutLogController.js';

const router = Router();

router.use(authMiddleware);

router.get('/:id', workoutLogController.getWorkoutLogById);
router.patch('/:id', workoutLogController.updateWorkoutLog);
router.delete('/:id', workoutLogController.deleteWorkoutLog);

export default router;
