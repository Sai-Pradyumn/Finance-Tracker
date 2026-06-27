import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { ActivityService } from './activity.service';
import { ActivityAction } from './activity.model';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';

const activityService = new ActivityService();

const VALID_ACTIONS: ActivityAction[] = ['created', 'updated', 'deleted'];

export class ActivityController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query['limit'] ?? '20'), 10) || 20));
    const entityType = req.query['entityType'] ? String(req.query['entityType']) : undefined;
    const actionRaw = req.query['action'] ? String(req.query['action']) : undefined;
    const action = actionRaw && VALID_ACTIONS.includes(actionRaw as ActivityAction)
      ? (actionRaw as ActivityAction)
      : undefined;

    const { items, pagination } = await activityService.list(req.user.userId, { page, limit, entityType, action });
    sendSuccess(res, items, undefined, 200, pagination);
  });
}
