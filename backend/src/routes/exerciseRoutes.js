import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as exerciseController from '../controllers/exerciseController.js';

const router = Router();

router.use(authMiddleware);

router.get('/', exerciseController.getExercises);
router.post('/', exerciseController.createExercise);

export default router;
