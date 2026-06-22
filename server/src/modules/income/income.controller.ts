import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { IncomeService } from './income.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const incomeService = new IncomeService();

export class IncomeController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { incomes, pagination, summary } = await incomeService.getIncomes(
      req.user.userId,
      req.query as Record<string, string | undefined>
    );
    sendSuccess(res, incomes, undefined, HTTP_STATUS.OK, pagination, summary);
  });

  getById = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const income = await incomeService.getIncomeById(req.user.userId, req.params['id'] ?? '');
      sendSuccess(res, income);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const income = await incomeService.createIncome(req.user.userId, req.body);
    sendCreated(res, income, 'Income created successfully');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const income = await incomeService.updateIncome(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, income, 'Income updated successfully');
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
      await incomeService.deleteIncome(req.user.userId, req.params['id'] ?? '');
      sendNoContent(res);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  analyticsSummary = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const data = await incomeService.getAnalyticsSummary(
      req.user.userId,
      req.query as Record<string, string | undefined>
    );
    sendSuccess(res, data);
  });
}
