import { Types } from 'mongoose';
import { ExpenseModel, IExpense } from './expense.model';
import { CreateExpenseInput, UpdateExpenseInput } from './expense.validator';
import { parsePaginationQuery, buildPaginationMeta, getSkipCount } from '../../utils/pagination.utils';
import { escapeRegex } from '../../utils/regex.utils';

export class ExpenseRepository {
  async findAll(userId: string, query: Record<string, string | undefined>) {
    const { page, limit, sortBy, sortOrder } = parsePaginationQuery(query);
    const skip = getSkipCount(page, limit);

    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    };

    if (query['categoryId']) filter['categoryId'] = query['categoryId'];
    if (query['paymentMethod']) filter['paymentMethod'] = query['paymentMethod'];
    if (query['isRecurring'] !== undefined) filter['isRecurring'] = query['isRecurring'] === 'true';
    if (query['search']) {
      filter['title'] = { $regex: escapeRegex(query['search']), $options: 'i' };
    }
    if (query['tags']) {
      filter['tags'] = { $in: query['tags'].split(',') };
    }
    if (query['startDate'] || query['endDate']) {
      const dateFilter: Record<string, Date> = {};
      if (query['startDate']) dateFilter['$gte'] = new Date(query['startDate']);
      if (query['endDate']) dateFilter['$lte'] = new Date(query['endDate']);
      filter['transactionDate'] = dateFilter;
    }

    const [expenses, total] = await Promise.all([
      ExpenseModel.find(filter)
        .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ExpenseModel.countDocuments(filter),
    ]);

    return { expenses, pagination: buildPaginationMeta(total, page, limit) };
  }

  async findById(userId: string, expenseId: string): Promise<IExpense | null> {
    return ExpenseModel.findOne({
      _id: expenseId,
      userId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    });
  }

  async create(data: CreateExpenseInput & { userId: string }): Promise<IExpense> {
    const expense = new ExpenseModel(data);
    return expense.save();
  }

  async update(userId: string, expenseId: string, data: UpdateExpenseInput): Promise<IExpense | null> {
    return ExpenseModel.findOneAndUpdate(
      { _id: expenseId, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      data,
      { new: true, runValidators: true }
    );
  }

  async softDelete(userId: string, expenseId: string): Promise<IExpense | null> {
    return ExpenseModel.findOneAndUpdate(
      { _id: expenseId, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
  }

  async getAnalyticsByCategory(userId: string, startDate: Date, endDate: Date) {
    return ExpenseModel.aggregate([
      {
        $match: {
          userId: new Types.ObjectId(userId),
          isDeleted: { $ne: true },
          transactionDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$categoryId',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      {
        $sort: { total: -1 },
      },
      {
        $project: {
          categoryId: '$_id',
          total: 1,
          count: 1,
          _id: 0,
        },
      },
    ]);
  }

  async getMonthlyTrends(userId: string, months: number) {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - (months - 1));
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    return ExpenseModel.aggregate([
      {
        $match: {
          userId: new Types.ObjectId(userId),
          isDeleted: { $ne: true },
          transactionDate: { $gte: startDate },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$transactionDate' },
            month: { $month: '$transactionDate' },
          },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 },
      },
      {
        $project: {
          year: '$_id.year',
          month: '$_id.month',
          total: 1,
          count: 1,
          _id: 0,
        },
      },
    ]);
  }

  async getDailySummary(userId: string, startDate: Date, endDate: Date) {
    return ExpenseModel.aggregate([
      {
        $match: {
          userId: new Types.ObjectId(userId),
          isDeleted: { $ne: true },
          transactionDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$transactionDate' },
            month: { $month: '$transactionDate' },
            day: { $dayOfMonth: '$transactionDate' },
          },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 },
      },
      {
        $project: {
          date: {
            $dateFromParts: {
              year: '$_id.year',
              month: '$_id.month',
              day: '$_id.day',
            },
          },
          total: 1,
          count: 1,
          _id: 0,
        },
      },
    ]);
  }

  async getSummaryForPeriod(userId: string, startDate: Date, endDate: Date) {
    const result = await ExpenseModel.aggregate([
      {
        $match: {
          userId: new Types.ObjectId(userId),
          isDeleted: { $ne: true },
          transactionDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
          count: { $sum: 1 },
          avg: { $avg: '$amount' },
        },
      },
    ]);
    return result[0] ?? { total: 0, count: 0, avg: 0 };
  }
}
