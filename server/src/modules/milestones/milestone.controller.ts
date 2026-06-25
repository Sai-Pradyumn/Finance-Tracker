import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { MilestoneService } from './milestone.service';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';

const milestoneService = new MilestoneService();

export class MilestoneController {
  get = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await milestoneService.getState(req.user.userId);
    sendSuccess(res, state);
  });

  save = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await milestoneService.saveState(req.user.userId, req.body);
    sendSuccess(res, state, 'Milestones saved');
  });
}
