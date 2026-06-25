import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { InvestmentService } from './investment.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const investmentService = new InvestmentService();

export class InvestmentController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { investments, pagination, summary } = await investmentService.getInvestments(
      req.user.userId,
      req.query as Record<string, string | undefined>
    );
    sendSuccess(res, investments, undefined, HTTP_STATUS.OK, pagination, summary);
  });

  summary = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const data = await investmentService.getSummary(req.user.userId);
    sendSuccess(res, data);
  });

  getById = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const inv = await investmentService.getById(req.user.userId, req.params['id'] ?? '');
      sendSuccess(res, inv);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const inv = await investmentService.create(req.user.userId, req.body);
    sendCreated(res, inv, 'Investment added successfully');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const inv = await investmentService.update(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, inv, 'Investment updated successfully');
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
      await investmentService.delete(req.user.userId, req.params['id'] ?? '');
      sendNoContent(res);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });
}
