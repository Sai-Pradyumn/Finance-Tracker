import { Router } from 'express';
import { LifeEventController } from './lifeevent.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { saveLifeEventStateSchema } from './lifeevent.validator';

const router = Router();
const controller = new LifeEventController();

router.use(authMiddleware);

router.get('/', controller.get);
router.post('/', validateBody(saveLifeEventStateSchema), controller.save);

export default router;
