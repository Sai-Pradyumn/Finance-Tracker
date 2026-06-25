import { Router } from 'express';
import { UserStateController } from './user-state.controller';
import { authMiddleware } from '../../middleware/auth.middleware';

const router = Router();
const controller = new UserStateController();

router.use(authMiddleware);

router.get('/:key', controller.get);
router.post('/:key', controller.save);

export default router;
