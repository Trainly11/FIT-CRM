import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as clientController from '../controllers/clientController.js';
import * as progressController from '../controllers/progressController.js';

const router = Router();

router.use(authMiddleware);

router.get('/:clientId/progress', progressController.getClientProgressMeasurements);
router.post('/:clientId/progress', progressController.createProgressMeasurement);
router.get('/', clientController.getClients);
router.get('/:id', clientController.getClientById);
router.post('/', clientController.createClient);
router.patch('/:id', clientController.updateClient);
router.delete('/:id', clientController.deleteClient);

export default router;
