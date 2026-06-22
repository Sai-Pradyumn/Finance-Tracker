import { Types } from 'mongoose';
import { ExpenseModel, IExpense } from './expense.model';
import { CreateExpenseInput, UpdateExpenseInput } from './expense.validator';
import { buildPaginationMeta } from '../../utils/pagination.utils';
import { buildListQuery, computeListSummary, ListConfig } from '../../utils/list-query.utils';

const EXPENSE_LIST_CONFIG: ListConfig = {
  dateField: 'transactionDate',
  amountField: 'amount',
  searchFields: ['title', 'notes', 'tags', 'categoryId', 'subCategoryId', 'paymentMethod'],
  filters: [
    { param: 'categoryId' },
    { param: 'subCategoryId' },
    { param: 'paymentMethod' },
    { param: 'isRecurring', type: 'boolean' },
    { param: 'tags', type: 'csv' },
    { param: 'hasAttachments', field: 'attachments', type: 'arrayNonEmpty' },
  ],
  sortable: ['amount', 'transactionDate', 'createdAt', 'updatedAt', 'title', 'categoryId'],
  defaultSort: 'transactionDate',
};

export class ExpenseRepository {
  async findAll(userId: string, query: Record<string, string | undefined>) {
    const { filter, sort, page, limit, skip } = buildListQuery(userId, query, EXPENSE_LIST_CONFIG);

    const [expenses, total, summary] = await Promise.all([
      ExpenseModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      ExpenseModel.countDocuments(filter),
      computeListSummary(ExpenseModel, filter, 'amount'),
    ]);

    return { expenses, pagination: buildPaginationMeta(total, page, limit), summary };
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
