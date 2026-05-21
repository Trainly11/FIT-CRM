import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { adminMiddleware } from '../middleware/adminMiddleware.js';
import * as feedbackController from '../controllers/feedbackController.js';

const router = Router();

router.use(authMiddleware);

router.get('/', adminMiddleware, feedbackController.getFeedback);
router.post('/', feedbackController.createFeedback);
router.patch('/:id/status', adminMiddleware, feedbackController.updateFeedbackStatus);

export default router;
