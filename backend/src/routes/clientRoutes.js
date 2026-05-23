import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as clientController from '../controllers/clientController.js';
import * as progressController from '../controllers/progressController.js';
import * as workoutLogController from '../controllers/workoutLogController.js';
import * as programController from '../controllers/programController.js';

const router = Router();

router.use(authMiddleware);

router.get('/:clientId/progress', progressController.getClientProgressMeasurements);
router.post('/:clientId/progress', progressController.createProgressMeasurement);
router.get('/:clientId/workout-logs', workoutLogController.getClientWorkoutLogs);
router.post('/:clientId/workout-logs', workoutLogController.createWorkoutLog);
router.get('/:clientId/program', programController.getClientProgram);
router.post('/:clientId/program/days', programController.createTrainingDay);
router.get('/', clientController.getClients);
router.get('/:id', clientController.getClientById);
router.post('/', clientController.createClient);
router.patch('/:id/archive', clientController.archiveClient);
router.patch('/:id/unarchive', clientController.unarchiveClient);
router.patch('/:id', clientController.updateClient);
router.delete('/:id', clientController.deleteClient);

export default router;
