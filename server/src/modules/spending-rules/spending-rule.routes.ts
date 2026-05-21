import { Router, Request, Response, NextFunction } from 'express';
import { SpendingRuleController } from './spending-rule.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const ctrl = new SpendingRuleController();

router.use((req: Request, res: Response, next: NextFunction) =>
  authMiddleware(req as AuthenticatedRequest, res, next));

router.get('/',        ctrl.list);
router.get('/test',    ctrl.test);
router.post('/',       ctrl.create);
router.patch('/:id',   ctrl.update);
router.delete('/:id',  ctrl.remove);

export default router;
