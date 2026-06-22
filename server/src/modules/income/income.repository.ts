import { Types } from 'mongoose';
import { IncomeModel, IIncome } from './income.model';
import { CreateIncomeInput, UpdateIncomeInput } from './income.validator';
import { parsePaginationQuery, buildPaginationMeta, getSkipCount } from '../../utils/pagination.utils';
import { escapeRegex } from '../../utils/regex.utils';

export class IncomeRepository {
  async findAll(userId: string, query: Record<string, string | undefined>) {
    const { page, limit, sortBy, sortOrder } = parsePaginationQuery(query);
    const skip = getSkipCount(page, limit);

    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    };

    if (query['source']) filter['source'] = query['source'];
    if (query['isRecurring'] !== undefined) filter['isRecurring'] = query['isRecurring'] === 'true';
    if (query['search']) {
      filter['title'] = { $regex: escapeRegex(query['search']), $options: 'i' };
    }
    if (query['startDate'] || query['endDate']) {
      const dateFilter: Record<string, Date> = {};
      if (query['startDate']) dateFilter['$gte'] = new Date(query['startDate']);
      if (query['endDate']) dateFilter['$lte'] = new Date(query['endDate']);
      filter['transactionDate'] = dateFilter;
    }

    const [incomes, total] = await Promise.all([
      IncomeModel.find(filter)
        .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      IncomeModel.countDocuments(filter),
    ]);

    return { incomes, pagination: buildPaginationMeta(total, page, limit) };
  }

  async findById(userId: string, incomeId: string): Promise<IIncome | null> {
    return IncomeModel.findOne({
      _id: incomeId,
      userId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    });
  }

  async create(data: CreateIncomeInput & { userId: string }): Promise<IIncome> {
    const income = new IncomeModel(data);
    return income.save();
  }

  async update(userId: string, incomeId: string, data: UpdateIncomeInput): Promise<IIncome | null> {
    return IncomeModel.findOneAndUpdate(
      { _id: incomeId, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      data,
      { new: true, runValidators: true }
    );
  }

  async softDelete(userId: string, incomeId: string): Promise<IIncome | null> {
    return IncomeModel.findOneAndUpdate(
      { _id: incomeId, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
  }

  async getMonthlyTrends(userId: string, months: number) {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - (months - 1));
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    return IncomeModel.aggregate([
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

  async getSummaryForPeriod(userId: string, startDate: Date, endDate: Date) {
    const result = await IncomeModel.aggregate([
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

  async getBySourceBreakdown(userId: string, startDate: Date, endDate: Date) {
    return IncomeModel.aggregate([
      {
        $match: {
          userId: new Types.ObjectId(userId),
          isDeleted: { $ne: true },
          transactionDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$source',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      {
        $sort: { total: -1 },
      },
      {
        $project: {
          source: '$_id',
          total: 1,
          count: 1,
          _id: 0,
        },
      },
    ]);
  }
}
