import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { SplitService } from './split.service';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';

const splitService = new SplitService();

export class SplitController {
  get = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await splitService.getState(req.user.userId);
    sendSuccess(res, state);
  });

  save = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await splitService.saveState(req.user.userId, req.body);
    sendSuccess(res, state, 'Split saved');
  });
}
