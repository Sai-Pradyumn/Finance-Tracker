import { Types } from 'mongoose';
import { ExpenseModel } from '../expenses/expense.model';
import { IncomeModel } from '../income/income.model';
import { BudgetModel } from '../budgets/budget.model';
import { SubscriptionRepository } from '../subscriptions/subscription.repository';
import {
  DashboardAnalytics,
  SpendingTrend,
  CashFlowData,
  FinancialScore,
  CategoryExpenseSummary,
  BudgetUtilization,
} from '../../types/index';
import { getCategoryName } from '../../constants/categories';
import { getCurrentMonthRange, getLast6MonthsRange, getDaysUntil, formatMonthYear } from '../../utils/date.utils';

const subscriptionRepository = new SubscriptionRepository();

export class AnalyticsService {
  async getDashboardAnalytics(userId: string): Promise<DashboardAnalytics> {
    const userObjectId = new Types.ObjectId(userId);
    const { startDate: monthStart, endDate: monthEnd } = getCurrentMonthRange();
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    const [
      monthlyExpenseData,
      monthlyIncomeData,
      categoryBreakdown,
      recentExpenses,
      recentIncomes,
      monthlyTrends,
      budgets,
      upcomingSubscriptions,
    ] = await Promise.all([
      // Monthly expense total
      ExpenseModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: monthStart, $lte: monthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      // Monthly income total
      IncomeModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: monthStart, $lte: monthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      // Top categories this month
      ExpenseModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: monthStart, $lte: monthEnd },
          },
        },
        { $group: { _id: '$categoryId', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $limit: 5 },
      ]),
      // Recent expenses
      ExpenseModel.find({
        userId: userObjectId,
        isDeleted: { $ne: true },
      })
        .sort({ transactionDate: -1 })
        .limit(5)
        .lean(),
      // Recent incomes
      IncomeModel.find({
        userId: userObjectId,
        isDeleted: { $ne: true },
      })
        .sort({ transactionDate: -1 })
        .limit(5)
        .lean(),
      // Last 6 months expense trends
      ExpenseModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: getLast6MonthsRange().startDate },
          },
        },
        {
          $group: {
            _id: { year: { $year: '$transactionDate' }, month: { $month: '$transactionDate' } },
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
        { $project: { year: '$_id.year', month: '$_id.month', total: 1, count: 1, _id: 0 } },
      ]),
      // Budgets for current month
      BudgetModel.find({ userId: userObjectId, year, month }),
      // Upcoming subscriptions
      subscriptionRepository.findUpcoming(userId, 30),
    ]);

    const monthlyExpenses = (monthlyExpenseData[0] as { total?: number } | undefined)?.total ?? 0;
    const monthlyIncome = (monthlyIncomeData[0] as { total?: number } | undefined)?.total ?? 0;

    // Build top categories with percentages
    const totalExpenses = (categoryBreakdown as Array<{ total: number }>).reduce((sum, c) => sum + c.total, 0);
    const topCategories: CategoryExpenseSummary[] = (categoryBreakdown as Array<{ _id: string; total: number; count: number }>).map(c => ({
      categoryId: c._id,
      categoryName: getCategoryName(c._id),
      total: c.total,
      count: c.count,
      percentage: totalExpenses > 0 ? Math.round((c.total / totalExpenses) * 100) : 0,
    }));

    // Build recent transactions merged and sorted
    const expenseTransactions = recentExpenses.map((e: { _id: { toString(): string }; title: string; amount: number; categoryId: string; transactionDate: Date }) => ({
      id: e._id.toString(),
      title: e.title,
      amount: e.amount,
      type: 'expense' as const,
      categoryId: e.categoryId,
      transactionDate: e.transactionDate,
    }));

    const incomeTransactions = recentIncomes.map((i: { _id: { toString(): string }; title: string; amount: number; source: string; transactionDate: Date }) => ({
      id: i._id.toString(),
      title: i.title,
      amount: i.amount,
      type: 'income' as const,
      categoryId: i.source,
      transactionDate: i.transactionDate,
    }));

    const recentTransactions = [...expenseTransactions, ...incomeTransactions]
      .sort((a, b) => b.transactionDate.getTime() - a.transactionDate.getTime())
      .slice(0, 10);

    // Budget utilization
    const expenseMap = new Map(
      (categoryBreakdown as Array<{ _id: string; total: number }>).map(c => [c._id, c.total])
    );
    const budgetUtilization: BudgetUtilization[] = (budgets as Array<{ categoryId: string; amount: number }>).map(b => {
      const spentAmount = expenseMap.get(b.categoryId) ?? 0;
      const percentage = b.amount > 0 ? Math.round((spentAmount / b.amount) * 100) : 0;
      return {
        categoryId: b.categoryId,
        categoryName: getCategoryName(b.categoryId),
        budgetAmount: b.amount,
        spentAmount,
        percentage,
        isOverBudget: spentAmount > b.amount,
      };
    });

    const remainingBudget = (budgets as Array<{ amount: number }>).reduce((sum, b) => sum + b.amount, 0) - monthlyExpenses;
    const savingsRate = monthlyIncome > 0 ? Math.round(((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100) : 0;

    const upcomingSubsFormatted = upcomingSubscriptions.map((sub: { _id: { toString(): string }; name: string; amount: number; nextBillingDate: Date }) => ({
      id: sub._id.toString(),
      name: sub.name,
      amount: sub.amount,
      nextBillingDate: sub.nextBillingDate,
      daysUntilRenewal: getDaysUntil(sub.nextBillingDate),
    }));

    const financialScore = await this._calculateScore(userId);

    return {
      totalBalance: monthlyIncome - monthlyExpenses,
      monthlyIncome,
      monthlyExpenses,
      remainingBudget,
      savingsRate,
      topCategories,
      recentTransactions,
      monthlyTrends: monthlyTrends as Array<{ month: number; year: number; total: number; count: number }>,
      budgetUtilization,
      upcomingSubscriptions: upcomingSubsFormatted,
      financialScore: financialScore.score,
    };
  }

  async getSpendingTrends(userId: string, period: '7d' | '30d' | '90d' | '1y'): Promise<SpendingTrend[]> {
    const userObjectId = new Types.ObjectId(userId);
    const now = new Date();
    let startDate: Date;
    let groupBy: Record<string, unknown>;

    switch (period) {
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        groupBy = {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          day: { $dayOfMonth: '$transactionDate' },
        };
        break;
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        groupBy = {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          day: { $dayOfMonth: '$transactionDate' },
        };
        break;
      case '90d':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        groupBy = {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
          week: { $week: '$transactionDate' },
        };
        break;
      case '1y':
        startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        groupBy = {
          year: { $year: '$transactionDate' },
          month: { $month: '$transactionDate' },
        };
        break;
    }

    const results = await ExpenseModel.aggregate([
      {
        $match: {
          userId: userObjectId,
          isDeleted: { $ne: true },
          transactionDate: { $gte: startDate, $lte: now },
        },
      },
      {
        $group: {
          _id: groupBy,
          amount: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.week': 1 } },
    ]);

    return results.map((r: { _id: { year: number; month: number; day?: number; week?: number }; amount: number }) => {
      let date: string;
      if (r._id['day'] !== undefined) {
        date = `${r._id.year}-${String(r._id.month).padStart(2, '0')}-${String(r._id['day']).padStart(2, '0')}`;
      } else if (r._id['week'] !== undefined) {
        date = `${r._id.year}-W${String(r._id['week']).padStart(2, '0')}`;
      } else {
        date = `${r._id.year}-${String(r._id.month).padStart(2, '0')}`;
      }
      return { date, amount: r.amount };
    });
  }

  async getCashFlow(userId: string, months: number): Promise<CashFlowData[]> {
    const userObjectId = new Types.ObjectId(userId);
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - (months - 1));
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    const [expenseTrends, incomeTrends] = await Promise.all([
      ExpenseModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: startDate },
          },
        },
        {
          $group: {
            _id: { year: { $year: '$transactionDate' }, month: { $month: '$transactionDate' } },
            total: { $sum: '$amount' },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      IncomeModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: startDate },
          },
        },
        {
          $group: {
            _id: { year: { $year: '$transactionDate' }, month: { $month: '$transactionDate' } },
            total: { $sum: '$amount' },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
    ]);

    const expenseMap = new Map(
      (expenseTrends as Array<{ _id: { year: number; month: number }; total: number }>).map(e => [`${e._id.year}-${e._id.month}`, e.total])
    );
    const incomeMap = new Map(
      (incomeTrends as Array<{ _id: { year: number; month: number }; total: number }>).map(i => [`${i._id.year}-${i._id.month}`, i.total])
    );

    const result: CashFlowData[] = [];
    const current = new Date(startDate);
    const end = new Date();

    while (current <= end) {
      const year = current.getFullYear();
      const month = current.getMonth() + 1;
      const key = `${year}-${month}`;
      const income = incomeMap.get(key) ?? 0;
      const expenses = expenseMap.get(key) ?? 0;
      result.push({
        month: formatMonthYear(year, month),
        income,
        expenses,
        netFlow: income - expenses,
      });
      current.setMonth(current.getMonth() + 1);
    }

    return result;
  }

  async getFinancialScore(userId: string): Promise<FinancialScore> {
    return this._calculateScore(userId);
  }

  private async _calculateScore(userId: string): Promise<FinancialScore> {
    const userObjectId = new Types.ObjectId(userId);
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    const { startDate: monthStart, endDate: monthEnd } = getCurrentMonthRange();
    const prevMonthStart = new Date(year, month - 2, 1);
    const prevMonthEnd = new Date(year, month - 1, 0, 23, 59, 59, 999);

    const [
      currentMonthExpenses,
      currentMonthIncome,
      prevMonthExpenses,
      budgets,
      last3MonthsIncome,
    ] = await Promise.all([
      ExpenseModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: monthStart, $lte: monthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      IncomeModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: monthStart, $lte: monthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      ExpenseModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: prevMonthStart, $lte: prevMonthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      BudgetModel.find({ userId: userObjectId, year, month }),
      IncomeModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: new Date(now.getFullYear(), now.getMonth() - 2, 1) },
          },
        },
        {
          $group: {
            _id: { year: { $year: '$transactionDate' }, month: { $month: '$transactionDate' } },
            total: { $sum: '$amount' },
          },
        },
      ]),
    ]);

    const expenses = (currentMonthExpenses[0] as { total?: number } | undefined)?.total ?? 0;
    const income = (currentMonthIncome[0] as { total?: number } | undefined)?.total ?? 0;
    const prevExpenses = (prevMonthExpenses[0] as { total?: number } | undefined)?.total ?? 0;

    // Savings rate score (0-40 points)
    const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : 0;
    let savingsScore = 0;
    if (savingsRate >= 30) savingsScore = 40;
    else if (savingsRate >= 20) savingsScore = 32;
    else if (savingsRate >= 10) savingsScore = 24;
    else if (savingsRate >= 0) savingsScore = 16;
    else savingsScore = 0;

    // Budget adherence score (0-30 points)
    let budgetAdherenceScore = 0;
    if (budgets.length > 0) {
      const categoryExpenses = await ExpenseModel.aggregate([
        {
          $match: {
            userId: userObjectId,
            isDeleted: { $ne: true },
            transactionDate: { $gte: monthStart, $lte: monthEnd },
          },
        },
        { $group: { _id: '$categoryId', total: { $sum: '$amount' } } },
      ]);
      const expMap = new Map((categoryExpenses as Array<{ _id: string; total: number }>).map(e => [e._id, e.total]));
      const underBudget = (budgets as Array<{ categoryId: string; amount: number }>).filter(b => (expMap.get(b.categoryId) ?? 0) <= b.amount).length;
      budgetAdherenceScore = Math.round((underBudget / budgets.length) * 30);
    } else {
      budgetAdherenceScore = 15; // neutral if no budgets set
    }

    // Expense growth score (0-20 points)
    let expenseGrowthScore = 20;
    if (prevExpenses > 0) {
      const growth = ((expenses - prevExpenses) / prevExpenses) * 100;
      if (growth <= 0) expenseGrowthScore = 20;
      else if (growth <= 5) expenseGrowthScore = 16;
      else if (growth <= 10) expenseGrowthScore = 12;
      else if (growth <= 20) expenseGrowthScore = 8;
      else expenseGrowthScore = 4;
    }

    // Income stability score (0-10 points)
    let incomeStabilityScore = 5;
    const incomeMonths = last3MonthsIncome as Array<{ total: number }>;
    if (incomeMonths.length >= 2) {
      const totals = incomeMonths.map(m => m.total);
      const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
      const variance = totals.reduce((sum, t) => sum + Math.pow(t - avg, 2), 0) / totals.length;
      const stdDev = Math.sqrt(variance);
      const cv = avg > 0 ? (stdDev / avg) * 100 : 100;
      if (cv <= 5) incomeStabilityScore = 10;
      else if (cv <= 15) incomeStabilityScore = 8;
      else if (cv <= 30) incomeStabilityScore = 6;
      else incomeStabilityScore = 3;
    }

    const totalScore = savingsScore + budgetAdherenceScore + expenseGrowthScore + incomeStabilityScore;

    let grade: string;
    if (totalScore >= 90) grade = 'A';
    else if (totalScore >= 75) grade = 'B';
    else if (totalScore >= 60) grade = 'C';
    else if (totalScore >= 50) grade = 'D';
    else grade = 'F';

    const recommendations: string[] = [];
    if (savingsRate < 20) recommendations.push('Aim to save at least 20% of your income each month.');
    if (budgets.length === 0) recommendations.push('Set monthly budgets for your top spending categories.');
    if (prevExpenses > 0 && expenses > prevExpenses * 1.1) recommendations.push('Your expenses grew more than 10% this month. Review your spending.');
    if (incomeStabilityScore < 6) recommendations.push('Work on building a more stable income stream.');
    if (savingsRate >= 30) recommendations.push('Excellent savings rate! Consider investing your surplus.');

    return {
      score: totalScore,
      grade,
      breakdown: {
        savingsRate: savingsScore,
        budgetAdherence: budgetAdherenceScore,
        expenseGrowth: expenseGrowthScore,
        incomeStability: incomeStabilityScore,
      },
      recommendations,
    };
  }

  async getTagAnalytics(userId: string): Promise<{
    tags: Array<{ tag: string; total: number; count: number; avgAmount: number; percentage: number }>;
    totalTagged: number;
    totalUntagged: number;
  }> {
    const userObjectId = new Types.ObjectId(userId);
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [tagAgg, totalAgg] = await Promise.all([
      ExpenseModel.aggregate([
        { $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate }, tags: { $exists: true, $ne: [] } } },
        { $unwind: '$tags' },
        { $group: { _id: '$tags', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $limit: 30 },
      ]),
      ExpenseModel.aggregate([
        { $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate } } },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: '$amount' },
            tagged:   { $sum: { $cond: [{ $and: [{ $isArray: '$tags' }, { $gt: [{ $size: { $ifNull: ['$tags', []] } }, 0] }] }, 1, 0] } },
            untagged: { $sum: { $cond: [{ $or:  [{ $not: { $isArray: '$tags' } }, { $eq: [{ $size: { $ifNull: ['$tags', []] } }, 0] }] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const grandTotal = (totalAgg[0] as { totalAmount: number } | undefined)?.totalAmount ?? 0;
    const tags = (tagAgg as Array<{ _id: string; total: number; count: number }>).map(t => ({
      tag: t._id,
      total: Math.round(t.total * 100) / 100,
      count: t.count,
      avgAmount: Math.round((t.total / t.count) * 100) / 100,
      percentage: grandTotal > 0 ? Math.round((t.total / grandTotal) * 100) : 0,
    }));

    return {
      tags,
      totalTagged:   (totalAgg[0] as { tagged: number } | undefined)?.tagged   ?? 0,
      totalUntagged: (totalAgg[0] as { untagged: number } | undefined)?.untagged ?? 0,
    };
  }
}
