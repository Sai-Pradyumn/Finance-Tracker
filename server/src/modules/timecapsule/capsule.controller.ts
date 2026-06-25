import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { CapsuleService } from './capsule.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const capsuleService = new CapsuleService();

export class CapsuleController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const capsules = await capsuleService.getCapsules(req.user.userId);
    sendSuccess(res, capsules);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const capsule = await capsuleService.create(req.user.userId, req.body);
    sendCreated(res, capsule, 'Time capsule sealed');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const capsule = await capsuleService.update(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, capsule);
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
      await capsuleService.delete(req.user.userId, req.params['id'] ?? '');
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
