import { SplitRepository } from './split.repository';
import { SaveSplitStateInput } from './split.validator';
import { ISplitPerson, ISplitEntry } from './split.model';

const repo = new SplitRepository();

export interface SplitState {
  people: ISplitPerson[];
  entries: ISplitEntry[];
}

export class SplitService {
  async getState(userId: string): Promise<SplitState> {
    const state = await repo.getState(userId);
    return {
      people: state?.people ?? [],
      entries: state?.entries ?? [],
    };
  }

  async saveState(userId: string, data: SaveSplitStateInput): Promise<SplitState> {
    const saved = await repo.saveState(userId, data);
    return { people: saved.people ?? [], entries: saved.entries ?? [] };
  }
}
