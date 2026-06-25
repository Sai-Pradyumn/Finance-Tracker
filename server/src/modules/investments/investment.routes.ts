import { Router } from 'express';
import { InvestmentController } from './investment.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createInvestmentSchema, updateInvestmentSchema } from './investment.validator';

const router = Router();
const controller = new InvestmentController();

router.use(authMiddleware);

router.get('/', controller.list);
router.get('/summary', controller.summary);
router.post('/', validateBody(createInvestmentSchema), controller.create);
router.get('/:id', controller.getById);
router.patch('/:id', validateBody(updateInvestmentSchema), controller.update);
router.delete('/:id', controller.remove);

export default router;
