import { Router, Request, Response, NextFunction } from 'express';
import { ExpenseController } from './expense.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createExpenseSchema, updateExpenseSchema } from './expense.validator';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const expenseController = new ExpenseController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/', expenseController.list);
router.post('/', validateBody(createExpenseSchema), expenseController.create);
router.get('/analytics', expenseController.analytics);
router.get('/:id', expenseController.getById);
router.patch('/:id', validateBody(updateExpenseSchema), expenseController.update);
router.delete('/:id', expenseController.remove);

export default router;
