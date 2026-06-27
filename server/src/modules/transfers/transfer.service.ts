import { TransferRepository } from './transfer.repository';
import { ITransfer } from './transfer.model';
import { CreateTransferInput, UpdateTransferInput } from './transfer.validator';
import { recordActivity } from '../activity/activity.service';

const transferRepository = new TransferRepository();

function transferTitle(t: ITransfer): string {
  return `${t.fromAccount} → ${t.toAccount}`;
}

export class TransferService {
  async getTransfers(userId: string, query: Record<string, string | undefined>) {
    return transferRepository.findAll(userId, query);
  }

  async getTransferById(userId: string, id: string): Promise<ITransfer> {
    const transfer = await transferRepository.findById(userId, id);
    if (!transfer) {
      const error = new Error('Transfer not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return transfer;
  }

  async createTransfer(userId: string, data: CreateTransferInput): Promise<ITransfer> {
    const transfer = await transferRepository.create({ ...data, userId });
    await recordActivity(userId, 'created', 'transfer', { _id: transfer._id, title: transferTitle(transfer), amount: transfer.amount });
    return transfer;
  }

  async updateTransfer(userId: string, id: string, data: UpdateTransferInput): Promise<ITransfer> {
    const transfer = await transferRepository.update(userId, id, data);
    if (!transfer) {
      const error = new Error('Transfer not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'updated', 'transfer', { _id: transfer._id, title: transferTitle(transfer), amount: transfer.amount });
    return transfer;
  }

  async deleteTransfer(userId: string, id: string): Promise<void> {
    const transfer = await transferRepository.softDelete(userId, id);
    if (!transfer) {
      const error = new Error('Transfer not found');
      error.name = 'NotFoundError';
      throw error;
    }
    await recordActivity(userId, 'deleted', 'transfer', { _id: transfer._id, title: transferTitle(transfer), amount: transfer.amount });
  }
}
