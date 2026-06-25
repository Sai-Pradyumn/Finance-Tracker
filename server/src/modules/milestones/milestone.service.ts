import { MilestoneRepository } from './milestone.repository';
import { SaveMilestoneStateInput } from './milestone.validator';
import { IMilestoneItem, ILifeEvent } from './milestone.model';

const repo = new MilestoneRepository();

export interface MilestoneState {
  milestones: IMilestoneItem[];
  lifeEvents: ILifeEvent[];
}

export class MilestoneService {
  /** Returns the user's state, or an empty state if they've never saved one. */
  async getState(userId: string): Promise<MilestoneState> {
    const state = await repo.getState(userId);
    return {
      milestones: state?.milestones ?? [],
      lifeEvents: state?.lifeEvents ?? [],
    };
  }

  async saveState(userId: string, data: SaveMilestoneStateInput): Promise<MilestoneState> {
    const saved = await repo.saveState(userId, data);
    return { milestones: saved.milestones ?? [], lifeEvents: saved.lifeEvents ?? [] };
  }
}
