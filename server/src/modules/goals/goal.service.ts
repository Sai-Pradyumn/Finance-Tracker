import { GoalRepository } from './goal.repository';
import { IGoal } from './goal.model';
import { CreateGoalInput, UpdateGoalInput } from './goal.validator';
import { recordActivity } from '../activity/activity.service';

const goalRepository = new GoalRepository();

interface GoalProgress {
  percentage: number;
  daysLeft: number | null;
  projectedCompletionDate: Date | null;
  remaining: number;
}

export class GoalService {
  async getGoals(userId: string): Promise<Array<IGoal & { progress: GoalProgress }>> {
    const goals = await goalRepository.findAll(userId);
    return goals.map(goal => ({
      ...goal.toObject(),
      progress: this.calculateProgress(goal),
    })) as Array<IGoal & { progress: GoalProgress }>;
  }

  async getGoalById(userId: string, goalId: string): Promise<IGoal & { progress: GoalProgress }> {
    const goal = await goalRepository.findById(userId, goalId);
    if (!goal) {
      const error = new Error('Goal not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return { ...goal.toObject(), progress: this.calculateProgress(goal) } as IGoal & { progress: GoalProgress };
  }

  async createGoal(userId: string, data: CreateGoalInput): Promise<IGoal> {
    const goal = await goalRepository.create({ ...data, userId });
    await recordActivity(userId, 'created', 'goal', { _id: goal._id, title: goal.title, amount: goal.targetAmount });
    return goal;
  }

  async updateGoal(userId: string, goalId: string, data: UpdateGoalInput): Promise<IGoal> {
    const goal = await goalRepository.update(userId, goalId, data);
    if (!goal) {
      const error = new Error('Goal not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'updated', 'goal', { _id: goal._id, title: goal.title, amount: goal.targetAmount });
    return goal;
  }

  async deleteGoal(userId: string, goalId: string): Promise<void> {
    const goal = await goalRepository.delete(userId, goalId);
    if (!goal) {
      const error = new Error('Goal not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'deleted', 'goal', { _id: goal._id, title: goal.title, amount: goal.targetAmount });
  }

  async contributeToGoal(userId: string, goalId: string, amount: number, note?: string): Promise<IGoal & { progress: GoalProgress }> {
    const goal = await goalRepository.addContribution(userId, goalId, amount, note);
    if (!goal) {
      const error = new Error('Goal not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return { ...goal.toObject(), progress: this.calculateProgress(goal) } as IGoal & { progress: GoalProgress };
  }

  async getContributions(userId: string, goalId: string, query: Record<string, string | undefined>) {
    const goal = await goalRepository.findById(userId, goalId);
    if (!goal) {
      const error = new Error('Goal not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return goalRepository.listContributions(userId, goalId, query);
  }

  calculateProgress(goal: IGoal): GoalProgress {
    const percentage = goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
      : 0;

    const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

    let daysLeft: number | null = null;
    if (goal.deadline) {
      const now = new Date();
      const diff = goal.deadline.getTime() - now.getTime();
      daysLeft = Math.ceil(diff / (1000 * 60 * 60 * 24));
    }

    let projectedCompletionDate: Date | null = null;
    if (goal.createdAt && goal.currentAmount > 0 && !goal.isCompleted) {
      const daysSinceCreation = Math.max(
        1,
        Math.ceil((new Date().getTime() - goal.createdAt.getTime()) / (1000 * 60 * 60 * 24))
      );
      const dailyRate = goal.currentAmount / daysSinceCreation;
      if (dailyRate > 0) {
        const daysNeeded = remaining / dailyRate;
        projectedCompletionDate = new Date(Date.now() + daysNeeded * 24 * 60 * 60 * 1000);
      }
    }

    return { percentage, daysLeft, projectedCompletionDate, remaining };
  }
}
