import { Router, Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createDebtSchema, updateDebtSchema } from './debt.validator';
import { DebtController } from './debt.controller';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const ctrl = new DebtController();

function auth(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(auth);
router.get('/',        ctrl.list);
router.get('/stats',   ctrl.stats);
router.post('/',       validateBody(createDebtSchema), ctrl.create);
router.patch('/:id',   validateBody(updateDebtSchema), ctrl.update);
router.delete('/:id',  ctrl.remove);

export default router;
