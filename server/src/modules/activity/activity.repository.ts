import { Types } from 'mongoose';
import { ActivityModel, IActivity, ActivityAction } from './activity.model';

export interface ActivityListQuery {
  page: number;
  limit: number;
  entityType?: string;
  action?: ActivityAction;
}

export class ActivityRepository {
  async create(data: {
    userId: string;
    action: ActivityAction;
    entityType: string;
    entityId: string;
    title: string;
    amount?: number;
  }): Promise<void> {
    await ActivityModel.create({
      userId: new Types.ObjectId(data.userId),
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      title: data.title,
      amount: data.amount,
    });
  }

  async list(userId: string, query: ActivityListQuery): Promise<{ items: IActivity[]; total: number }> {
    const filter: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
    if (query.entityType) filter['entityType'] = query.entityType;
    if (query.action) filter['action'] = query.action;

    const [items, total] = await Promise.all([
      ActivityModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean() as unknown as Promise<IActivity[]>,
      ActivityModel.countDocuments(filter),
    ]);

    return { items, total };
  }
}
