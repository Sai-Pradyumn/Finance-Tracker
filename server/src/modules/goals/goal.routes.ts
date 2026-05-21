import { Router, Request, Response, NextFunction } from 'express';
import { GoalController } from './goal.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createGoalSchema, updateGoalSchema, contributeSchema } from './goal.validator';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const goalController = new GoalController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/', goalController.list);
router.post('/', validateBody(createGoalSchema), goalController.create);
router.get('/:id', goalController.getById);
router.patch('/:id', validateBody(updateGoalSchema), goalController.update);
router.delete('/:id', goalController.remove);
router.post('/:id/contribute', validateBody(contributeSchema), goalController.contribute);

export default router;
