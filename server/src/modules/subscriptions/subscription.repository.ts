import { Types } from 'mongoose';
import { SubscriptionModel, ISubscription } from './subscription.model';
import { CreateSubscriptionInput, UpdateSubscriptionInput } from './subscription.validator';
import { buildPaginationMeta } from '../../utils/pagination.utils';
import { buildListQuery, computeListSummary, ListConfig } from '../../utils/list-query.utils';

const SUBSCRIPTION_LIST_CONFIG: ListConfig = {
  dateField: 'nextBillingDate',
  amountField: 'amount',
  searchFields: ['name', 'categoryId', 'website', 'billingCycle'],
  filters: [
    { param: 'billingCycle' },
    { param: 'isActive', type: 'boolean' },
    { param: 'categoryId' },
  ],
  sortable: ['amount', 'nextBillingDate', 'createdAt', 'updatedAt', 'name', 'billingCycle'],
  defaultSort: 'nextBillingDate',
};

export class SubscriptionRepository {
  async findAll(userId: string, query: Record<string, string | undefined>) {
    const { filter, sort, page, limit, skip } = buildListQuery(userId, query, SUBSCRIPTION_LIST_CONFIG);

    const [subscriptions, total, summary] = await Promise.all([
      SubscriptionModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      SubscriptionModel.countDocuments(filter),
      computeListSummary(SubscriptionModel, filter, 'amount'),
    ]);

    return { subscriptions, pagination: buildPaginationMeta(total, page, limit), summary };
  }

  async findById(userId: string, subscriptionId: string): Promise<ISubscription | null> {
    return SubscriptionModel.findOne({
      _id: subscriptionId,
      userId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    });
  }

  async create(data: CreateSubscriptionInput & { userId: string }): Promise<ISubscription> {
    const subscription = new SubscriptionModel(data);
    return subscription.save();
  }

  async update(userId: string, subscriptionId: string, data: UpdateSubscriptionInput): Promise<ISubscription | null> {
    return SubscriptionModel.findOneAndUpdate(
      { _id: subscriptionId, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      data,
      { new: true, runValidators: true }
    );
  }

  /** Soft delete so the record can be restored from Trash; also deactivates it. */
  async softDelete(userId: string, subscriptionId: string): Promise<ISubscription | null> {
    return SubscriptionModel.findOneAndUpdate(
      { _id: subscriptionId, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date(), isActive: false },
      { new: true }
    );
  }

  async findUpcoming(userId: string, daysAhead: number): Promise<ISubscription[]> {
    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);

    return SubscriptionModel.find({
      userId: new Types.ObjectId(userId),
      isActive: true,
      isDeleted: { $ne: true },
      nextBillingDate: { $gte: now, $lte: futureDate },
    }).sort({ nextBillingDate: 1 });
  }

  async getMonthlyTotal(userId: string): Promise<Array<{ subscriptionId: string; name: string; monthlyAmount: number; billingCycle: string; amount: number }>> {
    const subscriptions = await SubscriptionModel.find({
      userId: new Types.ObjectId(userId),
      isActive: true,
      isDeleted: { $ne: true },
    });

    return subscriptions.map(sub => ({
      subscriptionId: String(sub._id),
      name: sub.name,
      monthlyAmount: this.normalizeToMonthlyAmount(sub.amount, sub.billingCycle),
      billingCycle: sub.billingCycle,
      amount: sub.amount,
    }));
  }

  normalizeToMonthlyAmount(amount: number, cycle: string): number {
    switch (cycle) {
      case 'monthly': return amount;
      case 'quarterly': return amount / 3;
      case 'yearly': return amount / 12;
      default: return amount;
    }
  }
}
