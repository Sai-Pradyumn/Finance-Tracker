import { Router, Request, Response, NextFunction } from 'express';
import { IncomeController } from './income.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createIncomeSchema, updateIncomeSchema } from './income.validator';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const incomeController = new IncomeController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/', incomeController.list);
router.post('/', validateBody(createIncomeSchema), incomeController.create);
router.get('/analytics/summary', incomeController.analyticsSummary);
router.get('/:id', incomeController.getById);
router.patch('/:id', validateBody(updateIncomeSchema), incomeController.update);
router.delete('/:id', incomeController.remove);

export default router;
