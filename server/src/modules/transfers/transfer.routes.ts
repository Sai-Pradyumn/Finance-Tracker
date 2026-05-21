import { Router, Request, Response, NextFunction } from 'express';
import { TransferController } from './transfer.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createTransferSchema, updateTransferSchema } from './transfer.validator';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const transferController = new TransferController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/', transferController.list);
router.post('/', validateBody(createTransferSchema), transferController.create);
router.get('/:id', transferController.getById);
router.patch('/:id', validateBody(updateTransferSchema), transferController.update);
router.delete('/:id', transferController.remove);

export default router;
