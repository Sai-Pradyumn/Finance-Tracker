import { Router } from 'express';
import { TrashController } from './trash.controller';
import { authMiddleware } from '../../middleware/auth.middleware';

const router = Router();
const trashController = new TrashController();

router.use(authMiddleware);

router.get('/', trashController.listAll);
router.post('/:type/:id/restore', trashController.restore);
router.delete('/empty', trashController.emptyTrash);
router.delete('/:type/:id', trashController.permanentDelete);

export default router;
