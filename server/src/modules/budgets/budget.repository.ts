import { Types } from 'mongoose';
import { BudgetModel, IBudget } from './budget.model';
import { CreateBudgetInput, UpdateBudgetInput } from './budget.validator';

export class BudgetRepository {
  async findAll(userId: string, year: number, month?: number): Promise<IBudget[]> {
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
      year,
    };
    if (month !== undefined) filter['month'] = month;
    return BudgetModel.find(filter).sort({ categoryId: 1 });
  }

  async findById(userId: string, budgetId: string): Promise<IBudget | null> {
    return BudgetModel.findOne({
      _id: budgetId,
      userId: new Types.ObjectId(userId),
    });
  }

  async findByCategory(userId: string, categoryId: string, year: number, month?: number): Promise<IBudget | null> {
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
      categoryId,
      year,
    };
    if (month !== undefined) filter['month'] = month;
    return BudgetModel.findOne(filter);
  }

  async create(data: CreateBudgetInput & { userId: string }): Promise<IBudget> {
    const budget = new BudgetModel(data);
    return budget.save();
  }

  async update(userId: string, budgetId: string, data: UpdateBudgetInput): Promise<IBudget | null> {
    return BudgetModel.findOneAndUpdate(
      { _id: budgetId, userId: new Types.ObjectId(userId) },
      data,
      { new: true, runValidators: true }
    );
  }

  async delete(userId: string, budgetId: string): Promise<IBudget | null> {
    return BudgetModel.findOneAndDelete({
      _id: budgetId,
      userId: new Types.ObjectId(userId),
    });
  }
}
