import { Router } from 'express';
import { ExpenseController } from './expense.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createExpenseSchema, updateExpenseSchema } from './expense.validator';

const router = Router();
const expenseController = new ExpenseController();

router.use(authMiddleware);

router.get('/', expenseController.list);
router.post('/', validateBody(createExpenseSchema), expenseController.create);
router.get('/analytics', expenseController.analytics);
router.get('/:id', expenseController.getById);
router.patch('/:id', validateBody(updateExpenseSchema), expenseController.update);
router.delete('/:id', expenseController.remove);

export default router;
