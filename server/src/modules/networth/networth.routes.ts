import { Router, Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createNetworthEntrySchema, updateNetworthEntrySchema } from './networth.validator';
import { NetworthController } from './networth.controller';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const controller = new NetworthController();

function authWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authWrapper);

router.get('/summary',  controller.getSummary);
router.post('/',        validateBody(createNetworthEntrySchema), controller.createEntry);
router.patch('/:id',    validateBody(updateNetworthEntrySchema), controller.updateEntry);
router.delete('/:id',   controller.deleteEntry);

export default router;
