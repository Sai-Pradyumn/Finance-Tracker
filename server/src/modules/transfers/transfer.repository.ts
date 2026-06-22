import { Types } from 'mongoose';
import { TransferModel, ITransfer } from './transfer.model';
import { CreateTransferInput, UpdateTransferInput } from './transfer.validator';
import { parsePaginationQuery, buildPaginationMeta, getSkipCount } from '../../utils/pagination.utils';
import { escapeRegex } from '../../utils/regex.utils';

export class TransferRepository {
  async findAll(userId: string, query: Record<string, string | undefined>) {
    const { page, limit, sortOrder } = parsePaginationQuery(query);
    const skip = getSkipCount(page, limit);

    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
      isDeleted: { $ne: true },
    };

    if (query['transferType']) filter['transferType'] = query['transferType'];
    if (query['search']) {
      const search = escapeRegex(query['search']);
      filter['$or'] = [
        { fromAccount: { $regex: search, $options: 'i' } },
        { toAccount: { $regex: search, $options: 'i' } },
        { notes: { $regex: search, $options: 'i' } },
      ];
    }
    if (query['startDate'] || query['endDate']) {
      const dateFilter: Record<string, Date> = {};
      if (query['startDate']) dateFilter['$gte'] = new Date(query['startDate']);
      if (query['endDate']) dateFilter['$lte'] = new Date(query['endDate']);
      filter['transactionDate'] = dateFilter;
    }

    const [transfers, total] = await Promise.all([
      TransferModel.find(filter)
        .sort({ transactionDate: sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      TransferModel.countDocuments(filter),
    ]);

    return { transfers, pagination: buildPaginationMeta(total, page, limit) };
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
