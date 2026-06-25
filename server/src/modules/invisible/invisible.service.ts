import { InvisibleRepository } from './invisible.repository';
import { SaveInvisibleStateInput } from './invisible.validator';
import { IInvisibleItem } from './invisible.model';

const repo = new InvisibleRepository();

export interface InvisibleState {
  items: IInvisibleItem[];
  annualSalary: number;
}

export class InvisibleService {
  async getState(userId: string): Promise<InvisibleState> {
    const state = await repo.getState(userId);
    return {
      items: state?.items ?? [],
      annualSalary: state?.annualSalary ?? 0,
    };
  }

  async saveState(userId: string, data: SaveInvisibleStateInput): Promise<InvisibleState> {
    const saved = await repo.saveState(userId, data);
    return {
      items: saved.items ?? [],
      annualSalary: saved.annualSalary ?? 0,
    };
  }
}
