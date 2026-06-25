import { Types } from 'mongoose';
import { InvestmentModel, IInvestment } from './investment.model';
import { CreateInvestmentInput, UpdateInvestmentInput } from './investment.validator';
import { buildPaginationMeta } from '../../utils/pagination.utils';
import { buildListQuery, computeListSummary, ListConfig } from '../../utils/list-query.utils';

export const INVESTMENT_LIST_CONFIG: ListConfig = {
  dateField: 'startDate',
  amountField: 'principal',
  searchFields: ['name', 'notes', 'type'],
  filters: [{ param: 'type' }],
  sortable: ['principal', 'rate', 'startDate', 'maturityDate', 'createdAt', 'name'],
  defaultSort: 'startDate',
};

export class InvestmentRepository {
  async findAll(userId: string, query: Record<string, string | undefined>) {
    const { filter, sort, page, limit, skip } = buildListQuery(userId, query, INVESTMENT_LIST_CONFIG);

    const [investments, total, summary] = await Promise.all([
      InvestmentModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      InvestmentModel.countDocuments(filter),
      computeListSummary(InvestmentModel, filter, 'principal'),
    ]);

    return { investments, pagination: buildPaginationMeta(total, page, limit), summary };
  }

  /** All (non-deleted) instruments — used by the portfolio summary + net-worth feed. */
  async findAllForUser(userId: string): Promise<IInvestment[]> {
    return InvestmentModel.find({ userId: new Types.ObjectId(userId), isDeleted: { $ne: true } })
      .sort({ startDate: -1 })
      .lean() as unknown as IInvestment[];
  }

  async findById(userId: string, id: string): Promise<IInvestment | null> {
    return InvestmentModel.findOne({
      _id: id,
      userId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    });
  }

  async create(data: CreateInvestmentInput & { userId: string }): Promise<IInvestment> {
    return new InvestmentModel(data).save();
  }

  async update(userId: string, id: string, data: UpdateInvestmentInput): Promise<IInvestment | null> {
    return InvestmentModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      data,
      { new: true, runValidators: true }
    );
  }

  async softDelete(userId: string, id: string): Promise<IInvestment | null> {
    return InvestmentModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
  }
}
