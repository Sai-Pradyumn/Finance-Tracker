import { Types } from 'mongoose';
import { IncomeModel, IIncome } from './income.model';
import { CreateIncomeInput, UpdateIncomeInput } from './income.validator';
import { buildPaginationMeta } from '../../utils/pagination.utils';
import { buildListQuery, computeListSummary, ListConfig } from '../../utils/list-query.utils';

const INCOME_LIST_CONFIG: ListConfig = {
  dateField: 'transactionDate',
  amountField: 'amount',
  searchFields: ['title', 'notes', 'source'],
  filters: [
    { param: 'source' },
    { param: 'isRecurring', type: 'boolean' },
  ],
  sortable: ['amount', 'transactionDate', 'createdAt', 'updatedAt', 'title', 'source'],
  defaultSort: 'transactionDate',
};

export class IncomeRepository {
  async findAll(userId: string, query: Record<string, string | undefined>) {
    const { filter, sort, page, limit, skip } = buildListQuery(userId, query, INCOME_LIST_CONFIG);

    const [incomes, total, summary] = await Promise.all([
      IncomeModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      IncomeModel.countDocuments(filter),
      computeListSummary(IncomeModel, filter, 'amount'),
    ]);

    return { incomes, pagination: buildPaginationMeta(total, page, limit), summary };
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
