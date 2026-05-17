import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as programController from '../controllers/programController.js';

const router = Router();

router.use(authMiddleware);

router.patch('/program-days/:id', programController.updateTrainingDay);
router.delete('/program-days/:id', programController.deleteTrainingDay);
router.post('/program-days/:dayId/exercises', programController.createProgramExercise);
router.patch('/program-exercises/:id', programController.updateProgramExercise);
router.delete('/program-exercises/:id', programController.deleteProgramExercise);

export default router;
