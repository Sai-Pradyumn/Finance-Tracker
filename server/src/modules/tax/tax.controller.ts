import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { TaxService } from './tax.service';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';

const taxService = new TaxService();

export class TaxController {
  get = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await taxService.getState(req.user.userId);
    sendSuccess(res, state);
  });

  save = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const state = await taxService.saveState(req.user.userId, req.body);
    sendSuccess(res, state, 'Tax plan saved');
  });
}
