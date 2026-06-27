import { ActivityRepository, ActivityListQuery } from './activity.repository';
import { ActivityAction } from './activity.model';

const repo = new ActivityRepository();

/** A core entity being logged — only the snapshot fields we care about. */
export interface ActivitySubject {
  _id?: unknown;
  id?: string;
  title?: string;
  name?: string;
  amount?: number;
}

/**
 * Record one audit-log entry. Intentionally swallows all errors so that logging
 * can never break the underlying create/update/delete it is observing. Callers
 * may `await` it (cheap single insert) for deterministic ordering.
 */
export async function recordActivity(
  userId: string,
  action: ActivityAction,
  entityType: string,
  subject: ActivitySubject
): Promise<void> {
  try {
    await repo.create({
      userId,
      action,
      entityType,
      entityId: String(subject?._id ?? subject?.id ?? ''),
      title: (subject?.title ?? subject?.name ?? entityType).toString().slice(0, 200),
      amount: typeof subject?.amount === 'number' ? subject.amount : undefined,
    });
  } catch {
    /* never propagate logging failures into the main operation */
  }
}

export class ActivityService {
  async list(userId: string, query: ActivityListQuery) {
    const { items, total } = await repo.list(userId, query);
    return {
      items,
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        pages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }
}
