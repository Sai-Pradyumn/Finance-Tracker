import { Router, Request, Response, NextFunction } from 'express';
import { AnalyticsController } from './analytics.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const analyticsController = new AnalyticsController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/dashboard', analyticsController.dashboard);
router.get('/spending-trends', analyticsController.spendingTrends);
router.get('/cash-flow', analyticsController.cashFlow);
router.get('/financial-score', analyticsController.financialScore);
router.get('/tags', analyticsController.tagAnalytics);

export default router;
