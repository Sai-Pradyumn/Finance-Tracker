import { Types } from 'mongoose';
import { GoalModel, IGoal } from './goal.model';
import { CreateGoalInput, UpdateGoalInput } from './goal.validator';

export class GoalRepository {
  async findAll(userId: string): Promise<IGoal[]> {
    return GoalModel.find({ userId: new Types.ObjectId(userId) }).sort({ createdAt: -1 });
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

  async addContribution(userId: string, goalId: string, amount: number): Promise<IGoal | null> {
    const goal = await GoalModel.findOne({ _id: goalId, userId: new Types.ObjectId(userId) });
    if (!goal) return null;

    goal.currentAmount = Math.min(goal.currentAmount + amount, goal.targetAmount);
    if (goal.currentAmount >= goal.targetAmount && !goal.isCompleted) {
      goal.isCompleted = true;
      goal.completedAt = new Date();
    }
    return goal.save();
  }
}
