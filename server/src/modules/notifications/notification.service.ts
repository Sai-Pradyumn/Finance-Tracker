import { NotificationModel, INotification } from './notification.model';
import { NotificationType } from '../../types/index';
import { parsePaginationQuery, buildPaginationMeta, getSkipCount } from '../../utils/pagination.utils';

export class NotificationService {
  async getNotifications(userId: string, query: Record<string, string | undefined>) {
    const { page, limit, sortBy, sortOrder } = parsePaginationQuery(query);
    const skip = getSkipCount(page, limit);
    const filter: Record<string, unknown> = { userId };
    if (query['isRead'] !== undefined) filter['isRead'] = query['isRead'] === 'true';

    const [notifications, total, unreadCount] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      NotificationModel.countDocuments(filter),
      NotificationModel.countDocuments({ userId, isRead: false }),
    ]);

    return { notifications, pagination: buildPaginationMeta(total, page, limit), unreadCount };
  }

  async markAsRead(userId: string, notificationId: string): Promise<INotification | null> {
    return NotificationModel.findOneAndUpdate(
      { _id: notificationId, userId },
      { isRead: true },
      { new: true }
    );
  }

  async markAllAsRead(userId: string): Promise<void> {
    await NotificationModel.updateMany({ userId, isRead: false }, { isRead: true });
  }

  async deleteNotification(userId: string, notificationId: string): Promise<void> {
    await NotificationModel.findOneAndDelete({ _id: notificationId, userId });
  }

  async createNotification(data: {
    userId: string;
    title: string;
    message: string;
    type: NotificationType;
    notificationData?: Record<string, unknown>;
  }): Promise<INotification> {
    const notification = new NotificationModel({
      userId: data.userId,
      title: data.title,
      message: data.message,
      type: data.type,
      data: data.notificationData ?? {},
    });
    return notification.save();
  }
}
