import { Types } from 'mongoose';
import { GoalModel, IGoal } from './goal.model';
import { GoalContributionModel, IGoalContribution } from './goal-contribution.model';
import { CreateGoalInput, UpdateGoalInput } from './goal.validator';
import { buildPaginationMeta } from '../../utils/pagination.utils';
import { buildListQuery, computeListSummary, ListConfig } from '../../utils/list-query.utils';

const CONTRIBUTION_LIST_CONFIG: ListConfig = {
  dateField: 'date',
  amountField: 'amount',
  searchFields: ['note'],
  sortable: ['amount', 'date', 'createdAt'],
  defaultSort: 'date',
};

export class GoalRepository {
  async findAll(userId: string): Promise<IGoal[]> {
    return GoalModel.find({ userId: new Types.ObjectId(userId), isDeleted: { $ne: true } }).sort({ createdAt: -1 });
  }

  async findById(userId: string, goalId: string): Promise<IGoal | null> {
    return GoalModel.findOne({
      _id: goalId,
      userId: new Types.ObjectId(userId),
    });
  }

  async create(data: CreateGoalInput & { userId: string }): Promise<IGoal> {
    const goal = new GoalModel(data);
    return goal.save();
  }

  async update(userId: string, goalId: string, data: UpdateGoalInput): Promise<IGoal | null> {
    return GoalModel.findOneAndUpdate(
      { _id: goalId, userId: new Types.ObjectId(userId) },
      data,
      { new: true, runValidators: true }
    );
  }

  async delete(userId: string, goalId: string): Promise<IGoal | null> {
    return GoalModel.findOneAndDelete({
      _id: goalId,
      userId: new Types.ObjectId(userId),
    });
  }

  /**
   * Apply a contribution: bump the goal's currentAmount (capped at target) and
   * record the actually-applied delta as a durable contribution-log entry.
   */
  async addContribution(userId: string, goalId: string, amount: number, note?: string): Promise<IGoal | null> {
    const goal = await GoalModel.findOne({ _id: goalId, userId: new Types.ObjectId(userId) });
    if (!goal) return null;

    const before = goal.currentAmount;
    goal.currentAmount = Math.min(goal.currentAmount + amount, goal.targetAmount);
    const applied = goal.currentAmount - before;
    if (goal.currentAmount >= goal.targetAmount && !goal.isCompleted) {
      goal.isCompleted = true;
      goal.completedAt = new Date();
    }
    await goal.save();

    if (applied > 0) {
      await GoalContributionModel.create({
        userId: new Types.ObjectId(userId),
        goalId: new Types.ObjectId(goalId),
        amount: applied,
        note,
        date: new Date(),
      });
    }
    return goal;
  }

  /** Paginated, filterable, summarized contribution log for one goal. */
  async listContributions(userId: string, goalId: string, query: Record<string, string | undefined>): Promise<{
    items: IGoalContribution[];
    pagination: ReturnType<typeof buildPaginationMeta>;
    summary: Awaited<ReturnType<typeof computeListSummary>>;
  }> {
    const base = buildListQuery(userId, query, CONTRIBUTION_LIST_CONFIG);
    const filter = { ...base.filter, goalId: new Types.ObjectId(goalId) };

    const [items, total, summary] = await Promise.all([
      GoalContributionModel.find(filter).sort(base.sort).skip(base.skip).limit(base.limit).lean() as unknown as Promise<IGoalContribution[]>,
      GoalContributionModel.countDocuments(filter),
      computeListSummary(GoalContributionModel, filter, 'amount'),
    ]);

    return { items, pagination: buildPaginationMeta(total, base.page, base.limit), summary };
  }
}
