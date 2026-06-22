import { Router } from 'express';
import { BudgetController } from './budget.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createBudgetSchema, updateBudgetSchema } from './budget.validator';

const router = Router();
const budgetController = new BudgetController();

router.use(authMiddleware);

router.get('/', budgetController.list);
router.post('/', validateBody(createBudgetSchema), budgetController.create);
router.get('/status', budgetController.status);
router.get('/:id', budgetController.getById);
router.patch('/:id', validateBody(updateBudgetSchema), budgetController.update);
router.delete('/:id', budgetController.remove);

export default router;
