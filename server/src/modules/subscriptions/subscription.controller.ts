import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { SubscriptionService } from './subscription.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const subscriptionService = new SubscriptionService();

export class SubscriptionController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { subscriptions, pagination, summary } = await subscriptionService.getSubscriptions(
      req.user.userId,
      req.query as Record<string, string | undefined>
    );
    sendSuccess(res, subscriptions, undefined, HTTP_STATUS.OK, pagination, summary);
  });

  getById = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const subscription = await subscriptionService.getById(req.user.userId, req.params['id'] ?? '');
      sendSuccess(res, subscription);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const subscription = await subscriptionService.create(req.user.userId, req.body);
    sendCreated(res, subscription, 'Subscription created successfully');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const subscription = await subscriptionService.update(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, subscription, 'Subscription updated successfully');
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  remove = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      await subscriptionService.delete(req.user.userId, req.params['id'] ?? '');
      sendNoContent(res);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  upcoming = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const renewals = await subscriptionService.getUpcomingRenewals(req.user.userId);
    sendSuccess(res, renewals);
  });

  monthlySpend = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const data = await subscriptionService.getMonthlySpend(req.user.userId);
    sendSuccess(res, data);
  });
}
