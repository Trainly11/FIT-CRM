import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as feedbackController from '../controllers/feedbackController.js';

const router = Router();

router.use(authMiddleware);

router.post('/', feedbackController.createFeedback);

export default router;
