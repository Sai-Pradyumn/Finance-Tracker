import { Router, Request, Response, NextFunction } from 'express';
import { ReportController } from './report.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const reportController = new ReportController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/monthly', reportController.monthly);
router.get('/yearly', reportController.yearly);
router.get('/export', reportController.exportCSV);

export default router;
