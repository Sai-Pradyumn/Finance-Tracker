import { BudgetRepository } from './budget.repository';
import { IBudget } from './budget.model';
import { CreateBudgetInput, UpdateBudgetInput } from './budget.validator';
import { ExpenseRepository } from '../expenses/expense.repository';
import { getCategoryName } from '../../constants/categories';
import { getMonthDateRange } from '../../utils/date.utils';
import { BudgetUtilization } from '../../types/index';

const budgetRepository = new BudgetRepository();
const expenseRepository = new ExpenseRepository();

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
    return budgetRepository.create({ ...data, userId });
  }

  async updateBudget(userId: string, budgetId: string, data: UpdateBudgetInput): Promise<IBudget> {
    const budget = await budgetRepository.update(userId, budgetId, data);
    if (!budget) {
      const error = new Error('Budget not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return budget;
  }

  async deleteBudget(userId: string, budgetId: string): Promise<void> {
    const budget = await budgetRepository.delete(userId, budgetId);
    if (!budget) {
      const error = new Error('Budget not found');
      error.name = 'NotFoundError';
      throw error;
    }
  }

  async getBudgetStatus(userId: string, year: number, month: number): Promise<BudgetUtilization[]> {
    const budgets = await budgetRepository.findAll(userId, year, month);
    const { startDate, endDate } = getMonthDateRange(year, month);
    const categoryExpenses = await expenseRepository.getAnalyticsByCategory(userId, startDate, endDate);

    const expenseMap = new Map(
      (categoryExpenses as Array<{ categoryId: string; total: number }>).map(e => [e.categoryId, e.total])
    );

    return budgets.map(budget => {
      const spentAmount = expenseMap.get(budget.categoryId) ?? 0;
      const percentage = budget.amount > 0 ? Math.round((spentAmount / budget.amount) * 100) : 0;
      return {
        categoryId: budget.categoryId,
        categoryName: getCategoryName(budget.categoryId),
        budgetAmount: budget.amount,
        spentAmount,
        percentage,
        isOverBudget: spentAmount > budget.amount,
      };
    });
  }
}
