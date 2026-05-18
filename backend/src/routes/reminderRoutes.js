import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as reminderController from '../controllers/reminderController.js';

const router = Router();

router.use(authMiddleware);

router.get('/read', reminderController.getReadReminders);
router.post('/read', reminderController.markReminderAsRead);
router.post('/read-all', reminderController.markAllRemindersAsRead);
router.delete('/read', reminderController.clearReadReminderIds);

export default router;
