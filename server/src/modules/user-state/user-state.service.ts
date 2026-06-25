import { UserStateRepository } from './user-state.repository';

const repo = new UserStateRepository();

/** Safe key shape — lowercase slug, prevents abuse of the generic store. */
const KEY_RE = /^[a-z0-9_-]{1,40}$/;
/** Generous cap on a single blob (gamification/challenges are a few KB). */
export const MAX_STATE_BYTES = 100_000;

export class UserStateService {
  isValidKey(key: string): boolean {
    return KEY_RE.test(key);
  }

  async get(userId: string, key: string): Promise<unknown> {
    const doc = await repo.get(userId, key);
    return doc?.data ?? null;
  }

  async save(userId: string, key: string, data: unknown): Promise<unknown> {
    const saved = await repo.save(userId, key, data);
    return saved.data;
  }
}
