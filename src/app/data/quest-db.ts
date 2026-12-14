import { inject, Injectable, InjectionToken } from '@angular/core';
import Dexie, { EntityTable } from 'dexie';
import { Completion, Goal, LedgerEntry, Purchase, Reward, Task } from '../domain/model';

export const QUEST_DB_NAME = new InjectionToken<string>('QUEST_DB_NAME', {
  providedIn: 'root',
  factory: () => 'quest-log',
});

@Injectable({ providedIn: 'root' })
export class QuestDb extends Dexie {
  goals!: EntityTable<Goal, 'id'>;
  tasks!: EntityTable<Task, 'id'>;
  completions!: EntityTable<Completion, 'id'>;
  ledger!: EntityTable<LedgerEntry, 'id'>;
  rewards!: EntityTable<Reward, 'id'>;
  purchases!: EntityTable<Purchase, 'id'>;

  constructor() {
    super(inject(QUEST_DB_NAME));
    this.version(1).stores({
      goals: 'id, parentId',
      tasks: 'id, parentId',
      completions: 'id, taskId, [taskId+date]',
      ledger: 'id, refId, at',
      rewards: 'id',
      purchases: 'id, rewardId',
    });
  }

  get allTables() {
    return [this.goals, this.tasks, this.completions, this.ledger, this.rewards, this.purchases];
  }
}
