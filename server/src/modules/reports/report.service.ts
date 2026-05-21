import { Types } from 'mongoose';
import { ExpenseModel } from '../expenses/expense.model';
import { IncomeModel } from '../income/income.model';
import { BudgetModel } from '../budgets/budget.model';
import { getCategoryName } from '../../constants/categories';
import { getMonthDateRange, getYearRange, formatMonthYear } from '../../utils/date.utils';

interface MonthlyReport {
  period: { year: number; month: number; label: string };
  income: {
    total: number;
    count: number;
    breakdown: Array<{ source: string; total: number; count: number }>;
  };
  expenses: {
    total: number;
    count: number;
    breakdown: Array<{ categoryId: string; categoryName: string; total: number; count: number; percentage: number }>;
  };
  budgetAnalysis: Array<{ categoryId: string; categoryName: string; budget: number; spent: number; variance: number; percentage: number }>;
  netSavings: number;
  savingsRate: number;
  comparison: {
    previousMonth: {
      income: number;
      expenses: number;
      netSavings: number;
    };
    incomeChange: number;
    expenseChange: number;
  };
}

interface YearlyReport {
  year: number;
  monthly: Array<{ month: number; label: string; income: number; expenses: number; netSavings: number }>;
  categoryTotals: Array<{ categoryId: string; categoryName: string; total: number; percentage: number }>;
  totals: { income: number; expenses: number; netSavings: number; savingsRate: number };
  bestMonth: { month: number; label: string; netSavings: number };
  worstMonth: { month: number; label: string; netSavings: number };
  yearOverYear: { prevYear: number; incomeChange: number; expenseChange: number };
}

export class ReportService {
  async getMonthlyReport(userId: string, year: number, month: number): Promise<MonthlyReport> {
    const userObjectId = new Types.ObjectId(userId);
    const { startDate, endDate } = getMonthDateRange(year, month);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const { startDate: prevStart, endDate: prevEnd } = getMonthDateRange(prevYear, prevMonth);

    const [
      incomeData,
      expenseData,
      incomeBreakdown,
      expenseBreakdown,
      budgets,
      prevIncomeData,
      prevExpenseData,
    ] = await Promise.all([
      IncomeModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate, $lte: endDate } },
        },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      ExpenseModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate, $lte: endDate } },
        },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      IncomeModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate, $lte: endDate } },
        },
        { $group: { _id: '$source', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $project: { source: '$_id', total: 1, count: 1, _id: 0 } },
      ]),
      ExpenseModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate, $lte: endDate } },
        },
        { $group: { _id: '$categoryId', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]),
      BudgetModel.find({ userId: userObjectId, year, month }),
      IncomeModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: prevStart, $lte: prevEnd } },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      ExpenseModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: prevStart, $lte: prevEnd } },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);

    const totalIncome = (incomeData[0] as { total?: number; count?: number } | undefined)?.total ?? 0;
    const totalIncomeCount = (incomeData[0] as { total?: number; count?: number } | undefined)?.count ?? 0;
    const totalExpenses = (expenseData[0] as { total?: number; count?: number } | undefined)?.total ?? 0;
    const totalExpensesCount = (expenseData[0] as { total?: number; count?: number } | undefined)?.count ?? 0;
    const prevIncome = (prevIncomeData[0] as { total?: number } | undefined)?.total ?? 0;
    const prevExpenses = (prevExpenseData[0] as { total?: number } | undefined)?.total ?? 0;

    const enrichedExpenseBreakdown = (expenseBreakdown as Array<{ _id: string; total: number; count: number }>).map(e => ({
      categoryId: e._id,
      categoryName: getCategoryName(e._id),
      total: e.total,
      count: e.count,
      percentage: totalExpenses > 0 ? Math.round((e.total / totalExpenses) * 100) : 0,
    }));

    const expMap = new Map(enrichedExpenseBreakdown.map(e => [e.categoryId, e.total]));
    const budgetAnalysis = (budgets as Array<{ categoryId: string; amount: number }>).map(b => {
      const spent = expMap.get(b.categoryId) ?? 0;
      return {
        categoryId: b.categoryId,
        categoryName: getCategoryName(b.categoryId),
        budget: b.amount,
        spent,
        variance: b.amount - spent,
        percentage: b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0,
      };
    });

    const netSavings = totalIncome - totalExpenses;
    const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : 0;

    return {
      period: { year, month, label: formatMonthYear(year, month) },
      income: {
        total: totalIncome,
        count: totalIncomeCount,
        breakdown: incomeBreakdown as Array<{ source: string; total: number; count: number }>,
      },
      expenses: {
        total: totalExpenses,
        count: totalExpensesCount,
        breakdown: enrichedExpenseBreakdown,
      },
      budgetAnalysis,
      netSavings,
      savingsRate,
      comparison: {
        previousMonth: {
          income: prevIncome,
          expenses: prevExpenses,
          netSavings: prevIncome - prevExpenses,
        },
        incomeChange: prevIncome > 0 ? Math.round(((totalIncome - prevIncome) / prevIncome) * 100) : 0,
        expenseChange: prevExpenses > 0 ? Math.round(((totalExpenses - prevExpenses) / prevExpenses) * 100) : 0,
      },
    };
  }

  async getYearlyReport(userId: string, year: number): Promise<YearlyReport> {
    const userObjectId = new Types.ObjectId(userId);
    const { startDate, endDate } = getYearRange(year);
    const { startDate: prevYearStart, endDate: prevYearEnd } = getYearRange(year - 1);

    const [monthlyExpenses, monthlyIncomes, categoryTotals, prevYearExpenses, prevYearIncomes] = await Promise.all([
      ExpenseModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate, $lte: endDate } },
        },
        {
          $group: {
            _id: { $month: '$transactionDate' },
            total: { $sum: '$amount' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      IncomeModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate, $lte: endDate } },
        },
        {
          $group: {
            _id: { $month: '$transactionDate' },
            total: { $sum: '$amount' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      ExpenseModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: startDate, $lte: endDate } },
        },
        { $group: { _id: '$categoryId', total: { $sum: '$amount' } } },
        { $sort: { total: -1 } },
      ]),
      ExpenseModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: prevYearStart, $lte: prevYearEnd } },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      IncomeModel.aggregate([
        {
          $match: { userId: userObjectId, isDeleted: { $ne: true }, transactionDate: { $gte: prevYearStart, $lte: prevYearEnd } },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);

    const expenseMap = new Map((monthlyExpenses as Array<{ _id: number; total: number }>).map(e => [e._id, e.total]));
    const incomeMap = new Map((monthlyIncomes as Array<{ _id: number; total: number }>).map(i => [i._id, i.total]));

    const monthly = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1;
      const income = incomeMap.get(m) ?? 0;
      const expenses = expenseMap.get(m) ?? 0;
      return {
        month: m,
        label: formatMonthYear(year, m),
        income,
        expenses,
        netSavings: income - expenses,
      };
    });

    const totalIncome = monthly.reduce((sum, m) => sum + m.income, 0);
    const totalExpenses = monthly.reduce((sum, m) => sum + m.expenses, 0);
    const totalNetSavings = totalIncome - totalExpenses;

    const enrichedCategories = (categoryTotals as Array<{ _id: string; total: number }>).map(c => ({
      categoryId: c._id,
      categoryName: getCategoryName(c._id),
      total: c.total,
      percentage: totalExpenses > 0 ? Math.round((c.total / totalExpenses) * 100) : 0,
    }));

    const sortedByNetSavings = [...monthly].sort((a, b) => b.netSavings - a.netSavings);
    const bestMonth = sortedByNetSavings[0] ?? monthly[0] ?? { month: 1, label: formatMonthYear(year, 1), netSavings: 0 };
    const worstMonth = sortedByNetSavings[sortedByNetSavings.length - 1] ?? monthly[11] ?? { month: 12, label: formatMonthYear(year, 12), netSavings: 0 };

    const prevExpTotal = (prevYearExpenses[0] as { total?: number } | undefined)?.total ?? 0;
    const prevIncTotal = (prevYearIncomes[0] as { total?: number } | undefined)?.total ?? 0;

    return {
      year,
      monthly,
      categoryTotals: enrichedCategories,
      totals: {
        income: totalIncome,
        expenses: totalExpenses,
        netSavings: totalNetSavings,
        savingsRate: totalIncome > 0 ? Math.round((totalNetSavings / totalIncome) * 100) : 0,
      },
      bestMonth: { month: bestMonth.month, label: bestMonth.label, netSavings: bestMonth.netSavings },
      worstMonth: { month: worstMonth.month, label: worstMonth.label, netSavings: worstMonth.netSavings },
      yearOverYear: {
        prevYear: year - 1,
        incomeChange: prevIncTotal > 0 ? Math.round(((totalIncome - prevIncTotal) / prevIncTotal) * 100) : 0,
        expenseChange: prevExpTotal > 0 ? Math.round(((totalExpenses - prevExpTotal) / prevExpTotal) * 100) : 0,
      },
    };
  }

  async exportToCSV(userId: string, startDate: Date, endDate: Date, type: 'expenses' | 'income' | 'all'): Promise<string> {
    const userObjectId = new Types.ObjectId(userId);
    const rows: string[] = [];

    if (type === 'expenses' || type === 'all') {
      const expenses = await ExpenseModel.find({
        userId: userObjectId,
        isDeleted: { $ne: true },
        transactionDate: { $gte: startDate, $lte: endDate },
      }).sort({ transactionDate: -1 }).lean();

      if (type === 'all') rows.push('--- EXPENSES ---');
      rows.push('Date,Title,Category,Amount,Payment Method,Notes,Tags');
      for (const e of expenses) {
        rows.push([
          new Date(e.transactionDate).toISOString().split('T')[0],
          `"${(e.title ?? '').replace(/"/g, '""')}"`,
          getCategoryName(e.categoryId),
          e.amount.toString(),
          e.paymentMethod ?? '',
          `"${(e.notes ?? '').replace(/"/g, '""')}"`,
          `"${(e.tags ?? []).join(', ')}"`,
        ].join(','));
      }
    }

    if (type === 'income' || type === 'all') {
      const incomes = await IncomeModel.find({
        userId: userObjectId,
        isDeleted: { $ne: true },
        transactionDate: { $gte: startDate, $lte: endDate },
      }).sort({ transactionDate: -1 }).lean();

      if (type === 'all') rows.push('', '--- INCOME ---');
      if (type === 'income') rows.push('Date,Title,Source,Amount,Notes');
      else rows.push('Date,Title,Source,Amount,Notes');
      for (const i of incomes) {
        rows.push([
          new Date(i.transactionDate).toISOString().split('T')[0],
          `"${(i.title ?? '').replace(/"/g, '""')}"`,
          i.source ?? '',
          i.amount.toString(),
          `"${(i.notes ?? '').replace(/"/g, '""')}"`,
        ].join(','));
      }
    }

    return rows.join('\n');
  }
}
