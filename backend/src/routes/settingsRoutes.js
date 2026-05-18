import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as settingsController from '../controllers/settingsController.js';

const router = Router();

router.use(authMiddleware);

router.get('/', settingsController.getSettings);
router.patch('/', settingsController.updateSettings);

export default router;
