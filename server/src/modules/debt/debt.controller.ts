import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { DebtService } from './debt.service';
import { sendSuccess, sendCreated, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const service = new DebtService();

export class DebtController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const debts = await service.getAll(req.user.userId);
    sendSuccess(res, debts);
  });

  stats = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const stats = await service.getStats(req.user.userId);
    sendSuccess(res, stats);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const debt = await service.create(req.user.userId, req.body);
    sendCreated(res, debt, 'Loan added');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const debt = await service.update(req.params['id'] ?? '', req.user.userId, req.body);
    if (!debt) { sendError(res, ERROR_CODES.NOT_FOUND, 'Loan not found', HTTP_STATUS.NOT_FOUND); return; }
    sendSuccess(res, debt, 'Loan updated');
  });

  remove = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const ok = await service.delete(req.params['id'] ?? '', req.user.userId);
    if (!ok) { sendError(res, ERROR_CODES.NOT_FOUND, 'Loan not found', HTTP_STATUS.NOT_FOUND); return; }
    sendSuccess(res, null, 'Loan deleted');
  });
}
