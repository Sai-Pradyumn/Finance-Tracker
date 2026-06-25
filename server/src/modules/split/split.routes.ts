import { Router } from 'express';
import { SplitController } from './split.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { saveSplitStateSchema } from './split.validator';

const router = Router();
const controller = new SplitController();

router.use(authMiddleware);

router.get('/', controller.get);
router.post('/', validateBody(saveSplitStateSchema), controller.save);

export default router;
