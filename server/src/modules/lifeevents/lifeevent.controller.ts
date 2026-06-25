import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { LifeEventService } from './lifeevent.service';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';

const lifeEventService = new LifeEventService();

export class LifeEventController {
  get = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await lifeEventService.getState(req.user.userId);
    sendSuccess(res, state);
  });

  save = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await lifeEventService.saveState(req.user.userId, req.body);
    sendSuccess(res, state, 'Life event plan saved');
  });
}
