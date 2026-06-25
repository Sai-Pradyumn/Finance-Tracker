import { Router } from 'express';
import { InvisibleController } from './invisible.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { saveInvisibleStateSchema } from './invisible.validator';

const router = Router();
const controller = new InvisibleController();

router.use(authMiddleware);

router.get('/', controller.get);
router.post('/', validateBody(saveInvisibleStateSchema), controller.save);

export default router;
