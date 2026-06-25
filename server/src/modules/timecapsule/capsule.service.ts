import { CapsuleRepository } from './capsule.repository';
import { ICapsule } from './capsule.model';
import { CreateCapsuleInput, UpdateCapsuleInput } from './capsule.validator';

const repo = new CapsuleRepository();

function ymd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export class CapsuleService {
  async getCapsules(userId: string): Promise<ICapsule[]> {
    return repo.findAllForUser(userId);
  }

  /** Seals a capsule — the unlock date is derived server-side so it can't be faked. */
  async create(userId: string, data: CreateCapsuleInput): Promise<ICapsule> {
    const now = new Date();
    const unlock = new Date(now);
    unlock.setMonth(unlock.getMonth() + data.lockMonths);

    return repo.create({
      userId,
      title: data.title,
      message: data.message,
      predictions: data.predictions,
      createdAt: ymd(now),
      unlockAt: ymd(unlock),
      unlocked: false,
    });
  }

  async update(userId: string, id: string, data: UpdateCapsuleInput): Promise<ICapsule> {
    const capsule = await repo.update(userId, id, data);
    if (!capsule) {
      const error = new Error('Capsule not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return capsule;
  }

  async delete(userId: string, id: string): Promise<void> {
    const capsule = await repo.softDelete(userId, id);
    if (!capsule) {
      const error = new Error('Capsule not found');
      error.name = 'NotFoundError';
      throw error;
    }
  }
}
