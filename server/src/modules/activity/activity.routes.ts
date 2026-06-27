import { Router } from 'express';
import { ActivityController } from './activity.controller';
import { authMiddleware } from '../../middleware/auth.middleware';

const router = Router();
const controller = new ActivityController();

router.use(authMiddleware);

router.get('/', controller.list);

export default router;
