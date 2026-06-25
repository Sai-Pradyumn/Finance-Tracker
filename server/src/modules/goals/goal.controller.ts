import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { GoalService } from './goal.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const goalService = new GoalService();

export class GoalController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const goals = await goalService.getGoals(req.user.userId);
    sendSuccess(res, goals);
  });

  getById = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const goal = await goalService.getGoalById(req.user.userId, req.params['id'] ?? '');
      sendSuccess(res, goal);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const goal = await goalService.createGoal(req.user.userId, req.body);
    sendCreated(res, goal, 'Goal created successfully');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const goal = await goalService.updateGoal(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, goal, 'Goal updated successfully');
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
      await goalService.deleteGoal(req.user.userId, req.params['id'] ?? '');
      sendNoContent(res);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  contribute = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { amount, note } = req.body as { amount: number; note?: string };
      const goal = await goalService.contributeToGoal(req.user.userId, req.params['id'] ?? '', amount, note);
      sendSuccess(res, goal, 'Contribution added successfully');
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  contributions = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { items, pagination, summary } = await goalService.getContributions(
        req.user.userId,
        req.params['id'] ?? '',
        req.query as Record<string, string | undefined>
      );
      sendSuccess(res, items, undefined, HTTP_STATUS.OK, pagination, summary);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });
}
