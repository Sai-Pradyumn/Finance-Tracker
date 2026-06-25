import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { InvisibleService } from './invisible.service';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';

const invisibleService = new InvisibleService();

export class InvisibleController {
  get = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await invisibleService.getState(req.user.userId);
    sendSuccess(res, state);
  });

  save = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await invisibleService.saveState(req.user.userId, req.body);
    sendSuccess(res, state, 'Invisible wealth saved');
  });
}
