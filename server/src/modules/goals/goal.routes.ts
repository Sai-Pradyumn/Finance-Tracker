import { Router } from 'express';
import { GoalController } from './goal.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createGoalSchema, updateGoalSchema, contributeSchema } from './goal.validator';

const router = Router();
const goalController = new GoalController();

router.use(authMiddleware);

router.get('/', goalController.list);
router.post('/', validateBody(createGoalSchema), goalController.create);
router.get('/:id', goalController.getById);
router.get('/:id/contributions', goalController.contributions);
router.patch('/:id', validateBody(updateGoalSchema), goalController.update);
router.delete('/:id', goalController.remove);
router.post('/:id/contribute', validateBody(contributeSchema), goalController.contribute);

export default router;
