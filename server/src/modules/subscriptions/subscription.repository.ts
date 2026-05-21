import { Types } from 'mongoose';
import { SubscriptionModel, ISubscription } from './subscription.model';
import { CreateSubscriptionInput, UpdateSubscriptionInput } from './subscription.validator';

export class SubscriptionRepository {
  async findAll(userId: string, includeInactive = false): Promise<ISubscription[]> {
    const filter: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
    if (!includeInactive) filter['isActive'] = true;
    return SubscriptionModel.find(filter).sort({ nextBillingDate: 1 });
  }

  async findById(userId: string, subscriptionId: string): Promise<ISubscription | null> {
    return SubscriptionModel.findOne({
      _id: subscriptionId,
      userId: new Types.ObjectId(userId),
    });
  }

  async create(data: CreateSubscriptionInput & { userId: string }): Promise<ISubscription> {
    const subscription = new SubscriptionModel(data);
    return subscription.save();
  }

  async update(userId: string, subscriptionId: string, data: UpdateSubscriptionInput): Promise<ISubscription | null> {
    return SubscriptionModel.findOneAndUpdate(
      { _id: subscriptionId, userId: new Types.ObjectId(userId) },
      data,
      { new: true, runValidators: true }
    );
  }

  async delete(userId: string, subscriptionId: string): Promise<ISubscription | null> {
    return SubscriptionModel.findOneAndDelete({
      _id: subscriptionId,
      userId: new Types.ObjectId(userId),
    });
  }

  async findUpcoming(userId: string, daysAhead: number): Promise<ISubscription[]> {
    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);

    return SubscriptionModel.find({
      userId: new Types.ObjectId(userId),
      isActive: true,
      nextBillingDate: { $gte: now, $lte: futureDate },
    }).sort({ nextBillingDate: 1 });
  }

  async getMonthlyTotal(userId: string): Promise<Array<{ subscriptionId: string; name: string; monthlyAmount: number; billingCycle: string; amount: number }>> {
    const subscriptions = await SubscriptionModel.find({
      userId: new Types.ObjectId(userId),
      isActive: true,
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
      case 'monthly':
        return amount;
      case 'quarterly':
        return amount / 3;
      case 'yearly':
        return amount / 12;
      default:
        return amount;
    }
  }
}
