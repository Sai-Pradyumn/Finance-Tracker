import { Router } from 'express';
import { MilestoneController } from './milestone.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { saveMilestoneStateSchema } from './milestone.validator';

const router = Router();
const controller = new MilestoneController();

router.use(authMiddleware);

router.get('/', controller.get);
router.post('/', validateBody(saveMilestoneStateSchema), controller.save);

export default router;
