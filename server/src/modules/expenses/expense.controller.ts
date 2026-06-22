import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { ExpenseService } from './expense.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const expenseService = new ExpenseService();

export class ExpenseController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { expenses, pagination, summary } = await expenseService.getExpenses(
      req.user.userId,
      req.query as Record<string, string | undefined>
    );
    sendSuccess(res, expenses, undefined, HTTP_STATUS.OK, pagination, summary);
  });

  getById = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const expense = await expenseService.getExpenseById(req.user.userId, req.params['id'] ?? '');
      sendSuccess(res, expense);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const expense = await expenseService.createExpense(req.user.userId, req.body);
    sendCreated(res, expense, 'Expense created successfully');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const expense = await expenseService.updateExpense(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, expense, 'Expense updated successfully');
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
      await expenseService.deleteExpense(req.user.userId, req.params['id'] ?? '');
      sendNoContent(res);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  analytics = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const data = await expenseService.getAnalyticsSummary(
      req.user.userId,
      req.query as Record<string, string | undefined>
    );
    sendSuccess(res, data);
  });
}
