import { Router, Request, Response, NextFunction } from 'express';
import { TrashController } from './trash.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const trashController = new TrashController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/', trashController.listAll);
router.post('/:type/:id/restore', trashController.restore);
router.delete('/empty', trashController.emptyTrash);
router.delete('/:type/:id', trashController.permanentDelete);

export default router;
