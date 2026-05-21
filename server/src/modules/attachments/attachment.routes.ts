import { Router, Request, Response, NextFunction } from 'express';
import { AttachmentController } from './attachment.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { uploadAttachment } from '../../middleware/upload.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const ctrl = new AttachmentController();

function auth(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(auth);

router.post('/', uploadAttachment, ctrl.upload);
router.get('/', ctrl.listAll);
router.get('/:entityType/:entityId', ctrl.listByEntity);
router.patch('/:id/move', ctrl.move);
router.delete('/:id', ctrl.remove);

export default router;
