import { Router } from 'express';
import { AttachmentController } from './attachment.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { uploadAttachment, validateUploadedFile } from '../../middleware/upload.middleware';

const router = Router();
const ctrl = new AttachmentController();

router.use(authMiddleware);

router.post('/', uploadAttachment, validateUploadedFile, ctrl.upload);
router.get('/', ctrl.listAll);
router.get('/:entityType/:entityId', ctrl.listByEntity);
router.patch('/:id/move', ctrl.move);
router.delete('/:id', ctrl.remove);

export default router;
