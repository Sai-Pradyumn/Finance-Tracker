import { LifeEventRepository } from './lifeevent.repository';
import { SaveLifeEventStateInput } from './lifeevent.validator';
import { IPlannedEvent } from './lifeevent.model';

const repo = new LifeEventRepository();

export interface LifeEventState {
  plannedEvents: IPlannedEvent[];
}

export class LifeEventService {
  async getState(userId: string): Promise<LifeEventState> {
    const state = await repo.getState(userId);
    return { plannedEvents: state?.plannedEvents ?? [] };
  }

  async saveState(userId: string, data: SaveLifeEventStateInput): Promise<LifeEventState> {
    const saved = await repo.saveState(userId, data);
    return { plannedEvents: saved.plannedEvents ?? [] };
  }
}
