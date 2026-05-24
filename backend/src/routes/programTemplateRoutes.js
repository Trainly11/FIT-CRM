import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import * as programTemplateController from '../controllers/programTemplateController.js';

const router = Router();

router.use(authMiddleware);

router.get('/', programTemplateController.getProgramTemplates);
router.get('/:id', programTemplateController.getProgramTemplate);
router.post('/', programTemplateController.createProgramTemplate);
router.patch('/:id', programTemplateController.updateProgramTemplate);
router.delete('/:id', programTemplateController.deleteProgramTemplate);

export default router;
