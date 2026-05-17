import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as progressController from '../controllers/progressController.js';

const router = Router();

router.use(authMiddleware);

router.get('/', progressController.getProgressMeasurements);
router.patch('/:id', progressController.updateProgressMeasurement);
router.delete('/:id', progressController.deleteProgressMeasurement);

export default router;
