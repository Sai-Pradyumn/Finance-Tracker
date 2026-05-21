import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { NetworthService } from './networth.service';
import { sendSuccess, sendCreated, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const service = new NetworthService();

export class NetworthController {
  getSummary = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const summary = await service.getSummary(req.user.userId);
    sendSuccess(res, summary);
  });

  createEntry = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const entry = await service.createEntry(req.user.userId, req.body);
    sendCreated(res, entry, 'Entry created');
  });

  updateEntry = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const entry = await service.updateEntry(req.params['id'] ?? '', req.user.userId, req.body);
    if (!entry) {
      sendError(res, ERROR_CODES.NOT_FOUND, 'Entry not found', HTTP_STATUS.NOT_FOUND);
      return;
    }
    sendSuccess(res, entry, 'Entry updated');
  });

  deleteEntry = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const deleted = await service.deleteEntry(req.params['id'] ?? '', req.user.userId);
    if (!deleted) {
      sendError(res, ERROR_CODES.NOT_FOUND, 'Entry not found', HTTP_STATUS.NOT_FOUND);
      return;
    }
    sendSuccess(res, null, 'Entry deleted');
  });
}
