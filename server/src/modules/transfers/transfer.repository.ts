import { Types } from 'mongoose';
import { TransferModel, ITransfer } from './transfer.model';
import { CreateTransferInput, UpdateTransferInput } from './transfer.validator';
import { buildPaginationMeta } from '../../utils/pagination.utils';
import { buildListQuery, computeListSummary, ListConfig } from '../../utils/list-query.utils';

const TRANSFER_LIST_CONFIG: ListConfig = {
  dateField: 'transactionDate',
  amountField: 'amount',
  searchFields: ['fromAccount', 'toAccount', 'notes', 'transferType'],
  filters: [{ param: 'transferType' }],
  sortable: ['amount', 'transactionDate', 'createdAt', 'updatedAt', 'fromAccount', 'toAccount'],
  defaultSort: 'transactionDate',
};

export class TransferRepository {
  async findAll(userId: string, query: Record<string, string | undefined>) {
    const { filter, sort, page, limit, skip } = buildListQuery(userId, query, TRANSFER_LIST_CONFIG);

    const [transfers, total, summary] = await Promise.all([
      TransferModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      TransferModel.countDocuments(filter),
      computeListSummary(TransferModel, filter, 'amount'),
    ]);

    return { transfers, pagination: buildPaginationMeta(total, page, limit), summary };
  }

  async findById(userId: string, id: string): Promise<ITransfer | null> {
    return TransferModel.findOne({
      _id: id,
      userId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    });
  }

  async create(data: CreateTransferInput & { userId: string }): Promise<ITransfer> {
    const transfer = new TransferModel(data);
    return transfer.save();
  }

  async update(userId: string, id: string, data: UpdateTransferInput): Promise<ITransfer | null> {
    return TransferModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      data,
      { new: true, runValidators: true }
    );
  }

  async softDelete(userId: string, id: string): Promise<ITransfer | null> {
    return TransferModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
  }

  async getSummaryForPeriod(userId: string, startDate: Date, endDate: Date) {
    return TransferModel.aggregate([
      {
        $match: {
          userId: new Types.ObjectId(userId),
          isDeleted: { $ne: true },
          transactionDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$transferType',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]);
  }
}
