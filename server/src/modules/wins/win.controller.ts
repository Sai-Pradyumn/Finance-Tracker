import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { WinService } from './win.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const winService = new WinService();

export class WinController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const wins = await winService.getWins(req.user.userId);
    sendSuccess(res, wins);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const win = await winService.create(req.user.userId, req.body);
    sendCreated(res, win, 'Win logged successfully');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const win = await winService.update(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, win, 'Win updated successfully');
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
      await winService.delete(req.user.userId, req.params['id'] ?? '');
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
