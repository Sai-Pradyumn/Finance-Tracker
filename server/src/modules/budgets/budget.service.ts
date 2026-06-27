import { BudgetRepository } from './budget.repository';
import { IBudget } from './budget.model';
import { CreateBudgetInput, UpdateBudgetInput } from './budget.validator';
import { ExpenseRepository } from '../expenses/expense.repository';
import { getCategoryName } from '../../constants/categories';
import { getMonthDateRange } from '../../utils/date.utils';
import { recordActivity } from '../activity/activity.service';

const budgetRepository = new BudgetRepository();
const expenseRepository = new ExpenseRepository();

/**
 * Per-budget status enriched with live spend. Mirrors the client `BudgetStatus`
 * (a `Budget` plus computed fields), so the list view can edit/delete by `_id`
 * and render real utilization — not just an anonymized utilization row.
 */
export interface BudgetStatusResult {
  _id: string;
  userId: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  period: string;
  month?: number;
  year: number;
  alertThreshold: number;
  spentAmount: number;
  utilization: number;
  isOverBudget: boolean;
  remainingAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

export class BudgetService {
  async getBudgets(userId: string, year: number, month?: number): Promise<IBudget[]> {
    return budgetRepository.findAll(userId, year, month);
  }

  async getBudgetById(userId: string, budgetId: string): Promise<IBudget> {
    const budget = await budgetRepository.findById(userId, budgetId);
    if (!budget) {
      const error = new Error('Budget not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return budget;
  }

  async createBudget(userId: string, data: CreateBudgetInput): Promise<IBudget> {
    const existing = await budgetRepository.findByCategory(
      userId,
      data.categoryId,
      data.year,
      data.month
    );
    if (existing) {
      const error = new Error('Budget for this category and period already exists');
      error.name = 'ConflictError';
      throw error;
    }
    const budget = await budgetRepository.create({ ...data, userId });
    await recordActivity(userId, 'created', 'budget', { _id: budget._id, title: `${getCategoryName(budget.categoryId)} budget`, amount: budget.amount });
    return budget;
  }

  async updateBudget(userId: string, budgetId: string, data: UpdateBudgetInput): Promise<IBudget> {
    const budget = await budgetRepository.update(userId, budgetId, data);
    if (!budget) {
      const error = new Error('Budget not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'updated', 'budget', { _id: budget._id, title: `${getCategoryName(budget.categoryId)} budget`, amount: budget.amount });
    return budget;
  }

  async deleteBudget(userId: string, budgetId: string): Promise<void> {
    const budget = await budgetRepository.delete(userId, budgetId);
    if (!budget) {
      const error = new Error('Budget not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'deleted', 'budget', { _id: budget._id, title: `${getCategoryName(budget.categoryId)} budget`, amount: budget.amount });
  }

  async getBudgetStatus(userId: string, year: number, month: number): Promise<BudgetStatusResult[]> {
    const budgets = await budgetRepository.findAll(userId, year, month);
    const { startDate, endDate } = getMonthDateRange(year, month);
    const categoryExpenses = await expenseRepository.getAnalyticsByCategory(userId, startDate, endDate);

    const expenseMap = new Map(
      (categoryExpenses as Array<{ categoryId: string; total: number }>).map(e => [e.categoryId, e.total])
    );

    return budgets.map(budget => {
      const b = budget.toObject();
      const spentAmount = expenseMap.get(budget.categoryId) ?? 0;
      const utilization = budget.amount > 0 ? Math.round((spentAmount / budget.amount) * 100) : 0;
      return {
        _id: String(b._id),
        userId: String(b.userId),
        categoryId: budget.categoryId,
        categoryName: getCategoryName(budget.categoryId),
        amount: budget.amount,
        period: budget.period,
        month: budget.month,
        year: budget.year,
        alertThreshold: budget.alertThreshold,
        spentAmount,
        utilization,
        isOverBudget: spentAmount > budget.amount,
        remainingAmount: Math.max(0, budget.amount - spentAmount),
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      };
    });
  }
}
