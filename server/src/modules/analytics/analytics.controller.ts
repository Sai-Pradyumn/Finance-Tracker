import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { AnalyticsService } from './analytics.service';
import { sendSuccess, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const analyticsService = new AnalyticsService();

export class AnalyticsController {
  dashboard = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const data = await analyticsService.getDashboardAnalytics(req.user.userId);
    sendSuccess(res, data);
  });

  spendingTrends = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const period = (req.query['period'] as '7d' | '30d' | '90d' | '1y') ?? '30d';
    const validPeriods = ['7d', '30d', '90d', '1y'];
    if (!validPeriods.includes(period)) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Invalid period. Use 7d, 30d, 90d, or 1y', HTTP_STATUS.BAD_REQUEST);
      return;
    }
    const data = await analyticsService.getSpendingTrends(req.user.userId, period);
    sendSuccess(res, data);
  });

  cashFlow = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const months = Math.min(24, Math.max(1, parseInt(req.query['months'] as string ?? '6', 10)));
    const data = await analyticsService.getCashFlow(req.user.userId, months);
    sendSuccess(res, data);
  });

  financialScore = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const data = await analyticsService.getFinancialScore(req.user.userId);
    sendSuccess(res, data);
  });

  tagAnalytics = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const data = await analyticsService.getTagAnalytics(req.user.userId);
    sendSuccess(res, data);
  });
}
