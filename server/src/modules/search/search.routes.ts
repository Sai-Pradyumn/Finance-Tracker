import { Router, Request, Response, NextFunction } from 'express';
import { SearchController } from './search.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const ctrl = new SearchController();

router.use((req: Request, res: Response, next: NextFunction) =>
  authMiddleware(req as AuthenticatedRequest, res, next));

router.get('/', ctrl.global);

export default router;
