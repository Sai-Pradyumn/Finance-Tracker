import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createNetworthEntrySchema, updateNetworthEntrySchema } from './networth.validator';
import { NetworthController } from './networth.controller';

const router = Router();
const controller = new NetworthController();

router.use(authMiddleware);

router.get('/summary',  controller.getSummary);
router.post('/',        validateBody(createNetworthEntrySchema), controller.createEntry);
router.patch('/:id',    validateBody(updateNetworthEntrySchema), controller.updateEntry);
router.delete('/:id',   controller.deleteEntry);

export default router;
