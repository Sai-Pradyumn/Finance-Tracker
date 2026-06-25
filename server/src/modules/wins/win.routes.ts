import { Router } from 'express';
import { WinController } from './win.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createWinSchema, updateWinSchema } from './win.validator';

const router = Router();
const controller = new WinController();

router.use(authMiddleware);

router.get('/', controller.list);
router.post('/', validateBody(createWinSchema), controller.create);
router.patch('/:id', validateBody(updateWinSchema), controller.update);
router.delete('/:id', controller.remove);

export default router;
