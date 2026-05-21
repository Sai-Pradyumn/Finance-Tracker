import { Router, Request, Response, NextFunction } from 'express';
import { BudgetController } from './budget.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createBudgetSchema, updateBudgetSchema } from './budget.validator';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const budgetController = new BudgetController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/', budgetController.list);
router.post('/', validateBody(createBudgetSchema), budgetController.create);
router.get('/status', budgetController.status);
router.get('/:id', budgetController.getById);
router.patch('/:id', validateBody(updateBudgetSchema), budgetController.update);
router.delete('/:id', budgetController.remove);

export default router;
