import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { BudgetService } from './budget.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const budgetService = new BudgetService();

export class BudgetController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const now = new Date();
    const year = parseInt(req.query['year'] as string ?? String(now.getFullYear()), 10);
    const monthParam = req.query['month'] as string | undefined;
    const month = monthParam ? parseInt(monthParam, 10) : undefined;

    const budgets = await budgetService.getBudgets(req.user.userId, year, month);
    sendSuccess(res, budgets);
  });

  getById = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const budget = await budgetService.getBudgetById(req.user.userId, req.params['id'] ?? '');
      sendSuccess(res, budget);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const budget = await budgetService.createBudget(req.user.userId, req.body);
      sendCreated(res, budget, 'Budget created successfully');
    } catch (error) {
      if (error instanceof Error && error.name === 'ConflictError') {
        sendError(res, ERROR_CODES.CONFLICT, error.message, HTTP_STATUS.CONFLICT);
        return;
      }
      throw error;
    }
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const budget = await budgetService.updateBudget(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, budget, 'Budget updated successfully');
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
      await budgetService.deleteBudget(req.user.userId, req.params['id'] ?? '');
      sendNoContent(res);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  status = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const now = new Date();
    const year = parseInt(req.query['year'] as string ?? String(now.getFullYear()), 10);
    const month = parseInt(req.query['month'] as string ?? String(now.getMonth() + 1), 10);

    const statusData = await budgetService.getBudgetStatus(req.user.userId, year, month);
    sendSuccess(res, statusData);
  });
}
