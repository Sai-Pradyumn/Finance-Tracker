import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { UserStateService, MAX_STATE_BYTES } from './user-state.service';
import { sendSuccess, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const userStateService = new UserStateService();

export class UserStateController {
  get = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const key = req.params['key'] ?? '';
    if (!userStateService.isValidKey(key)) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Invalid state key', HTTP_STATUS.BAD_REQUEST);
      return;
    }
    const data = await userStateService.get(req.user.userId, key);
    sendSuccess(res, data);
  });

  save = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const key = req.params['key'] ?? '';
    if (!userStateService.isValidKey(key)) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Invalid state key', HTTP_STATUS.BAD_REQUEST);
      return;
    }
    if (JSON.stringify(req.body ?? {}).length > MAX_STATE_BYTES) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'State payload too large', HTTP_STATUS.BAD_REQUEST);
      return;
    }
    const data = await userStateService.save(req.user.userId, key, req.body);
    sendSuccess(res, data, 'State saved');
  });
}
