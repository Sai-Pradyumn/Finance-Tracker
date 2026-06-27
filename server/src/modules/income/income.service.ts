import { IncomeRepository } from './income.repository';
import { IIncome } from './income.model';
import { CreateIncomeInput, UpdateIncomeInput } from './income.validator';
import { getCurrentMonthRange } from '../../utils/date.utils';
import { recordActivity } from '../activity/activity.service';

const incomeRepository = new IncomeRepository();

export class IncomeService {
  async getIncomes(userId: string, query: Record<string, string | undefined>) {
    return incomeRepository.findAll(userId, query);
  }

  async getIncomeById(userId: string, incomeId: string): Promise<IIncome> {
    const income = await incomeRepository.findById(userId, incomeId);
    if (!income) {
      const error = new Error('Income not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return income;
  }

  async createIncome(userId: string, data: CreateIncomeInput): Promise<IIncome> {
    const income = await incomeRepository.create({ ...data, userId });
    await recordActivity(userId, 'created', 'income', income);
    return income;
  }

  async updateIncome(userId: string, incomeId: string, data: UpdateIncomeInput): Promise<IIncome> {
    const income = await incomeRepository.update(userId, incomeId, data);
    if (!income) {
      const error = new Error('Income not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'updated', 'income', income);
    return income;
  }

  async deleteIncome(userId: string, incomeId: string): Promise<void> {
    const income = await incomeRepository.softDelete(userId, incomeId);
    if (!income) {
      const error = new Error('Income not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'deleted', 'income', income);
  }

  async getSummaryForPeriod(userId: string, startDate: Date, endDate: Date) {
    return incomeRepository.getSummaryForPeriod(userId, startDate, endDate);
  }

  async getAnalyticsSummary(userId: string, query: Record<string, string | undefined>) {
    const startDate = query['startDate'] ? new Date(query['startDate']) : getCurrentMonthRange().startDate;
    const endDate = query['endDate'] ? new Date(query['endDate']) : getCurrentMonthRange().endDate;
    const months = parseInt(query['months'] ?? '6', 10);

    const [summary, monthlyTrends, sourceBreakdown] = await Promise.all([
      incomeRepository.getSummaryForPeriod(userId, startDate, endDate),
      incomeRepository.getMonthlyTrends(userId, months),
      incomeRepository.getBySourceBreakdown(userId, startDate, endDate),
    ]);

    return {
      summary,
      monthlyTrends,
      sourceBreakdown,
      period: { startDate, endDate },
    };
  }
}
