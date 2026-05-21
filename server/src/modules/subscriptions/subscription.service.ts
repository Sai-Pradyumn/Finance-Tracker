import { SubscriptionRepository } from './subscription.repository';
import { ISubscription } from './subscription.model';
import { CreateSubscriptionInput, UpdateSubscriptionInput } from './subscription.validator';
import { getDaysUntil } from '../../utils/date.utils';
import { UpcomingSubscription } from '../../types/index';

const subscriptionRepository = new SubscriptionRepository();

export class SubscriptionService {
  async getSubscriptions(userId: string, includeInactive = false): Promise<ISubscription[]> {
    return subscriptionRepository.findAll(userId, includeInactive);
  }

  async getById(userId: string, subscriptionId: string): Promise<ISubscription> {
    const subscription = await subscriptionRepository.findById(userId, subscriptionId);
    if (!subscription) {
      const error = new Error('Subscription not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return subscription;
  }

  async create(userId: string, data: CreateSubscriptionInput): Promise<ISubscription> {
    return subscriptionRepository.create({ ...data, userId });
  }

  async update(userId: string, subscriptionId: string, data: UpdateSubscriptionInput): Promise<ISubscription> {
    const subscription = await subscriptionRepository.update(userId, subscriptionId, data);
    if (!subscription) {
      const error = new Error('Subscription not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return subscription;
  }

  async delete(userId: string, subscriptionId: string): Promise<void> {
    const subscription = await subscriptionRepository.delete(userId, subscriptionId);
    if (!subscription) {
      const error = new Error('Subscription not found');
      error.name = 'NotFoundError';
      throw error;
    }
  }

  async getUpcomingRenewals(userId: string): Promise<UpcomingSubscription[]> {
    const subscriptions = await subscriptionRepository.findUpcoming(userId, 30);
    return subscriptions.map(sub => ({
      id: String(sub._id),
      name: sub.name,
      amount: sub.amount,
      nextBillingDate: sub.nextBillingDate,
      daysUntilRenewal: getDaysUntil(sub.nextBillingDate),
    }));
  }

  async getMonthlySpend(userId: string) {
    const items = await subscriptionRepository.getMonthlyTotal(userId);
    const totalMonthly = items.reduce((sum, item) => sum + item.monthlyAmount, 0);
    return {
      items,
      totalMonthly: Math.round(totalMonthly * 100) / 100,
      totalYearly: Math.round(totalMonthly * 12 * 100) / 100,
    };
  }

  normalizeToMonthlyAmount(amount: number, cycle: string): number {
    return subscriptionRepository.normalizeToMonthlyAmount(amount, cycle);
  }
}
