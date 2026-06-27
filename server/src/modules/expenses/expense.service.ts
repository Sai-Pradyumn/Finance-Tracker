import { ExpenseRepository } from './expense.repository';
import { IExpense } from './expense.model';
import { CreateExpenseInput, UpdateExpenseInput } from './expense.validator';
import { getCategoryName } from '../../constants/categories';
import { getCurrentMonthRange } from '../../utils/date.utils';
import { recordActivity } from '../activity/activity.service';

const expenseRepository = new ExpenseRepository();

export class ExpenseService {
  async getExpenses(userId: string, query: Record<string, string | undefined>) {
    return expenseRepository.findAll(userId, query);
  }

  async getExpenseById(userId: string, expenseId: string): Promise<IExpense> {
    const expense = await expenseRepository.findById(userId, expenseId);
    if (!expense) {
      const error = new Error('Expense not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return expense;
  }

  async createExpense(userId: string, data: CreateExpenseInput): Promise<IExpense> {
    const expense = await expenseRepository.create({ ...data, userId });
    await recordActivity(userId, 'created', 'expense', expense);
    return expense;
  }

  async updateExpense(userId: string, expenseId: string, data: UpdateExpenseInput): Promise<IExpense> {
    const expense = await expenseRepository.update(userId, expenseId, data);
    if (!expense) {
      const error = new Error('Expense not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'updated', 'expense', expense);
    return expense;
  }

  async deleteExpense(userId: string, expenseId: string): Promise<void> {
    const expense = await expenseRepository.softDelete(userId, expenseId);
    if (!expense) {
      const error = new Error('Expense not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'deleted', 'expense', expense);
  }

  async getAnalyticsSummary(userId: string, query: Record<string, string | undefined>) {
    const startDate = query['startDate'] ? new Date(query['startDate']) : getCurrentMonthRange().startDate;
    const endDate = query['endDate'] ? new Date(query['endDate']) : getCurrentMonthRange().endDate;
    const months = parseInt(query['months'] ?? '6', 10);

    const [categoryBreakdown, monthlyTrends, dailySummary] = await Promise.all([
      expenseRepository.getAnalyticsByCategory(userId, startDate, endDate),
      expenseRepository.getMonthlyTrends(userId, months),
      expenseRepository.getDailySummary(userId, startDate, endDate),
    ]);

    const totalAmount = categoryBreakdown.reduce(
      (sum: number, item: { total: number }) => sum + item.total,
      0
    );

    const enrichedCategories = categoryBreakdown.map((item: { categoryId: string; total: number; count: number }) => ({
      ...item,
      categoryName: getCategoryName(item.categoryId),
      percentage: totalAmount > 0 ? Math.round((item.total / totalAmount) * 100) : 0,
    }));

    return {
      categoryBreakdown: enrichedCategories,
      monthlyTrends,
      dailySummary,
      period: { startDate, endDate },
    };
  }

  async getSummaryForPeriod(userId: string, startDate: Date, endDate: Date) {
    return expenseRepository.getSummaryForPeriod(userId, startDate, endDate);
  }
}
