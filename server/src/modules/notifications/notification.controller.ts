import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { NotificationService } from './notification.service';
import { sendSuccess, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const notificationService = new NotificationService();

export class NotificationController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { notifications, pagination, unreadCount } = await notificationService.getNotifications(
      req.user.userId,
      req.query as Record<string, string | undefined>
    );
    sendSuccess(res, { notifications, unreadCount }, undefined, HTTP_STATUS.OK, pagination);
  });

  markRead = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const notification = await notificationService.markAsRead(req.user.userId, req.params['id'] ?? '');
    if (!notification) {
      sendError(res, ERROR_CODES.NOT_FOUND, 'Notification not found', HTTP_STATUS.NOT_FOUND);
      return;
    }
    sendSuccess(res, notification, 'Notification marked as read');
  });

  markAllRead = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await notificationService.markAllAsRead(req.user.userId);
    sendSuccess(res, null, 'All notifications marked as read');
  });

  remove = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await notificationService.deleteNotification(req.user.userId, req.params['id'] ?? '');
    sendNoContent(res);
  });
}
