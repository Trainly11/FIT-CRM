import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as backupController from '../controllers/backupController.js';

const router = Router();

router.use(authMiddleware);

router.get('/export', backupController.exportBackup);
router.post('/import', backupController.importBackup);

export default router;
