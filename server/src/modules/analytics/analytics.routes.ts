import { Router } from 'express';
import { AnalyticsController } from './analytics.controller';
import { authMiddleware } from '../../middleware/auth.middleware';

const router = Router();
const analyticsController = new AnalyticsController();

router.use(authMiddleware);

router.get('/dashboard', analyticsController.dashboard);
router.get('/spending-trends', analyticsController.spendingTrends);
router.get('/cash-flow', analyticsController.cashFlow);
router.get('/financial-score', analyticsController.financialScore);
router.get('/tags', analyticsController.tagAnalytics);

export default router;
