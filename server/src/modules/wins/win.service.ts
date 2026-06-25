import { WinRepository } from './win.repository';
import { IWin } from './win.model';
import { CreateWinInput, UpdateWinInput } from './win.validator';

const repo = new WinRepository();

export class WinService {
  async getWins(userId: string): Promise<IWin[]> {
    return repo.findAllForUser(userId);
  }

  async create(userId: string, data: CreateWinInput): Promise<IWin> {
    return repo.create({ ...data, userId } as CreateWinInput & { userId: string });
  }

  async update(userId: string, id: string, data: UpdateWinInput): Promise<IWin> {
    const win = await repo.update(userId, id, data);
    if (!win) {
      const error = new Error('Win not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return win;
  }

  async delete(userId: string, id: string): Promise<void> {
    const win = await repo.softDelete(userId, id);
    if (!win) {
      const error = new Error('Win not found');
      error.name = 'NotFoundError';
      throw error;
    }
  }
}
