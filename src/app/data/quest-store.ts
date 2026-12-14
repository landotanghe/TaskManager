import { computed, inject, Injectable, signal } from '@angular/core';
import { todayIso } from '../domain/dates';
import {
  activeEntryFor,
  goalEntry,
  purchaseEntry,
  reversalOf,
  taskEntry,
  totals as ledgerTotals,
} from '../domain/ledger';
import { levelInfo } from '../domain/leveling';
import { Completion, Goal, IsoDate, LedgerEntry, Purchase, Reward, Task } from '../domain/model';
import { isDueOn, validateRepeatRule } from '../domain/recurrence';
import { purchaseBlock, PurchaseBlock, validateReward } from '../domain/shop';
import { ExportFile, QuestData, toExportFile } from '../domain/transfer';
import { buildTreeIndex, canMoveTo, planGoalDeletion } from '../domain/tree';
import { QuestDb } from './quest-db';

export type NewGoal = Pick<Goal, 'level' | 'parentId' | 'title' | 'notes' | 'targetDate' | 'color' | 'icon'>;
export type GoalPatch = Partial<Pick<Goal, 'title' | 'notes' | 'targetDate' | 'color' | 'icon'>>;
export type NewTask = Pick<Task, 'parentId' | 'title' | 'notes' | 'difficulty' | 'dueDate' | 'repeat'>;
export type TaskPatch = Partial<Pick<Task, 'title' | 'notes' | 'difficulty' | 'dueDate' | 'repeat'>>;
export type NewReward = Pick<Reward, 'title' | 'price' | 'cooldownDays' | 'oneTime'>;
export type RewardPatch = Partial<Pick<Reward, 'title' | 'price' | 'cooldownDays' | 'oneTime' | 'archived'>>;

export interface XpGain {
  xp: number;
  gold: number;
  levelBefore: number;
  levelAfter: number;
}

export class QuestError extends Error {}

const nowIso = (): string => new Date().toISOString();

function blockMessage(block: PurchaseBlock): string {
  switch (block.reason) {
    case 'claimed':
      return 'This reward was already claimed';
    case 'cooldown':
      return `Available again on ${new Date(block.availableAt).toLocaleDateString()}`;
    case 'gold':
      return `You need ${block.missing} more gold`;
  }
}

@Injectable({ providedIn: 'root' })
export class QuestStore {
  private readonly db = inject(QuestDb);

  private readonly _goals = signal<Goal[]>([]);
  private readonly _tasks = signal<Task[]>([]);
  private readonly _completions = signal<Completion[]>([]);
  private readonly _ledger = signal<LedgerEntry[]>([]);
  private readonly _rewards = signal<Reward[]>([]);
  private readonly _purchases = signal<Purchase[]>([]);
  private readonly _persisted = signal<boolean | null>(null);
  private readonly _today = signal(todayIso());

  readonly goals = this._goals.asReadonly();
  readonly tasks = this._tasks.asReadonly();
  readonly completions = this._completions.asReadonly();
  readonly ledger = this._ledger.asReadonly();
  readonly rewards = this._rewards.asReadonly();
  readonly purchases = this._purchases.asReadonly();
  readonly persisted = this._persisted.asReadonly();
  readonly today = this._today.asReadonly();

  readonly index = computed(() => buildTreeIndex(this._goals(), this._tasks()));
  readonly completedDates = computed(() => {
    const map = new Map<string, Set<IsoDate>>();
    for (const c of this._completions()) {
      const set = map.get(c.taskId) ?? new Set<IsoDate>();
      set.add(c.date);
      map.set(c.taskId, set);
    }
    return map;
  });
  readonly totals = computed(() => ledgerTotals(this._ledger()));
  readonly level = computed(() => levelInfo(this.totals().xp));

  refreshToday(): void {
    this._today.set(todayIso());
  }

  async load(): Promise<void> {
    const [goals, tasks, completions, ledger, rewards, purchases] = await Promise.all([
      this.db.goals.toArray(),
      this.db.tasks.toArray(),
      this.db.completions.toArray(),
      this.db.ledger.orderBy('at').toArray(),
      this.db.rewards.toArray(),
      this.db.purchases.toArray(),
    ]);
    const byCreated = <T extends { createdAt: string }>(a: T, b: T) => a.createdAt.localeCompare(b.createdAt);
    this._goals.set(goals.sort(byCreated));
    this._tasks.set(tasks.sort(byCreated));
    this._completions.set(completions);
    this._ledger.set(ledger);
    this._rewards.set(rewards);
    this._purchases.set(purchases.sort((a, b) => a.at.localeCompare(b.at)));
  }

  async requestPersistence(): Promise<void> {
    const storage = globalThis.navigator?.storage;
    this._persisted.set(storage?.persist ? await storage.persist() : null);
  }

  async addGoal(input: NewGoal): Promise<Goal> {
    this.assertTitle(input.title);
    this.assertParent(input.level, input.parentId);
    const isLong = input.level === 'long';
    const goal: Goal = {
      ...input,
      id: crypto.randomUUID(),
      title: input.title.trim(),
      color: isLong ? input.color : null,
      icon: isLong ? input.icon : null,
      completedAt: null,
      createdAt: nowIso(),
    };
    await this.db.goals.add(goal);
    await this.load();
    return goal;
  }

  async updateGoal(id: string, patch: GoalPatch): Promise<void> {
    const goal = this.goal(id);
    if (patch.title !== undefined) this.assertTitle(patch.title);
    const isLong = goal.level === 'long';
    await this.db.goals.put({
      ...goal,
      ...patch,
      title: (patch.title ?? goal.title).trim(),
      color: isLong ? (patch.color !== undefined ? patch.color : goal.color) : null,
      icon: isLong ? (patch.icon !== undefined ? patch.icon : goal.icon) : null,
    });
    await this.load();
  }

  async completeGoal(id: string): Promise<XpGain | null> {
    const goal = this.goal(id);
    if (goal.completedAt) return null;
    const at = nowIso();
    const entry = goalEntry(goal.id, goal.level, at);
    return this.withGain(entry, () =>
      this.db.transaction('rw', this.db.goals, this.db.ledger, async () => {
        if ((await this.db.goals.get(id))?.completedAt) throw new QuestError('Already completed');
        await this.db.goals.update(id, { completedAt: at });
        await this.db.ledger.add(entry);
      }),
    );
  }

  async uncompleteGoal(id: string): Promise<void> {
    const goal = this.goal(id);
    if (!goal.completedAt) return;
    await this.db.transaction('rw', this.db.goals, this.db.ledger, async () => {
      if (!(await this.db.goals.get(id))?.completedAt) return;
      await this.db.goals.update(id, { completedAt: null });
      await this.reverseActiveEntry(goal.id, nowIso());
    });
    await this.load();
  }

  async moveGoal(id: string, parentId: string | null): Promise<void> {
    const goal = this.goal(id);
    this.assertParent(goal.level, parentId);
    await this.db.goals.update(id, { parentId });
    await this.load();
  }

  async deleteGoal(id: string, replacementId: string | null): Promise<void> {
    const goal = this.goal(id);
    if (replacementId !== null) {
      const replacement = this.index().goalsById.get(replacementId);
      if (!replacement || replacement.id === id || replacement.level !== goal.level) {
        throw new QuestError('Pick another goal of the same level');
      }
    }
    const plan = planGoalDeletion(id, replacementId, this.index());
    await this.db.transaction('rw', this.db.goals, this.db.tasks, async () => {
      for (const move of plan.goalMoves) await this.db.goals.update(move.id, { parentId: move.parentId });
      for (const move of plan.taskMoves) await this.db.tasks.update(move.id, { parentId: move.parentId });
      await this.db.goals.delete(id);
    });
    await this.load();
  }

  async addTask(input: NewTask): Promise<Task> {
    this.assertTitle(input.title);
    this.assertParent('task', input.parentId);
    this.assertRepeat(input.repeat);
    const task: Task = {
      ...input,
      id: crypto.randomUUID(),
      title: input.title.trim(),
      dueDate: input.repeat ? null : input.dueDate,
      completedAt: null,
      createdAt: nowIso(),
    };
    await this.db.tasks.add(task);
    await this.load();
    return task;
  }

  async updateTask(id: string, patch: TaskPatch): Promise<void> {
    const task = this.task(id);
    if (patch.title !== undefined) this.assertTitle(patch.title);
    if (task.completedAt && patch.difficulty !== undefined && patch.difficulty !== task.difficulty) {
      throw new QuestError('Un-complete the task before changing its difficulty');
    }
    if (task.completedAt && patch.repeat !== undefined && patch.repeat !== null) {
      throw new QuestError('Un-complete the task before making it repeat');
    }
    if (patch.repeat !== undefined) this.assertRepeat(patch.repeat);
    const next: Task = { ...task, ...patch, title: (patch.title ?? task.title).trim() };
    if (next.repeat) next.dueDate = null;
    await this.db.tasks.put(next);
    await this.load();
  }

  async completeTask(id: string, date: IsoDate = todayIso()): Promise<XpGain | null> {
    const task = this.task(id);
    const at = nowIso();
    if (!task.repeat) {
      if (task.completedAt) return null;
      const entry = taskEntry(task.id, task.difficulty, at);
      return this.withGain(entry, () =>
        this.db.transaction('rw', this.db.tasks, this.db.ledger, async () => {
          if ((await this.db.tasks.get(id))?.completedAt) throw new QuestError('Already completed');
          await this.db.tasks.update(id, { completedAt: at });
          await this.db.ledger.add(entry);
        }),
      );
    }
    if (!isDueOn(task.repeat, date)) throw new QuestError('This task is not due on that day');
    if (this.completedDates().get(id)?.has(date)) return null;
    const completion: Completion = { id: crypto.randomUUID(), taskId: id, date, at };
    const entry = taskEntry(completion.id, task.difficulty, at);
    return this.withGain(entry, () =>
      this.db.transaction('rw', this.db.completions, this.db.ledger, async () => {
        const existing = await this.db.completions.where({ taskId: id, date }).count();
        if (existing > 0) throw new QuestError('Already completed');
        await this.db.completions.add(completion);
        await this.db.ledger.add(entry);
      }),
    );
  }

  async uncompleteTask(id: string, date: IsoDate = todayIso()): Promise<void> {
    const task = this.task(id);
    const at = nowIso();
    if (!task.repeat) {
      await this.db.transaction('rw', this.db.tasks, this.db.ledger, async () => {
        if (!(await this.db.tasks.get(id))?.completedAt) return;
        await this.db.tasks.update(id, { completedAt: null });
        await this.reverseActiveEntry(task.id, at);
      });
    } else {
      await this.db.transaction('rw', this.db.completions, this.db.ledger, async () => {
        const completion = await this.db.completions.where({ taskId: id, date }).first();
        if (!completion) return;
        await this.db.completions.delete(completion.id);
        await this.reverseActiveEntry(completion.id, at);
      });
    }
    await this.load();
  }

  async moveTask(id: string, parentId: string | null): Promise<void> {
    this.task(id);
    this.assertParent('task', parentId);
    await this.db.tasks.update(id, { parentId });
    await this.load();
  }

  async deleteTask(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.tasks, this.db.completions, async () => {
      await this.db.completions.where('taskId').equals(id).delete();
      await this.db.tasks.delete(id);
    });
    await this.load();
  }

  async addReward(input: NewReward): Promise<Reward> {
    this.assertReward(input);
    const reward: Reward = { ...input, id: crypto.randomUUID(), title: input.title.trim(), archived: false };
    await this.db.rewards.add(reward);
    await this.load();
    return reward;
  }

  async updateReward(id: string, patch: RewardPatch): Promise<void> {
    const reward = this._rewards().find((r) => r.id === id);
    if (!reward) throw new QuestError('Reward not found');
    const next = { ...reward, ...patch, title: (patch.title ?? reward.title).trim() };
    this.assertReward(next);
    await this.db.rewards.put(next);
    await this.load();
  }

  async purchase(rewardId: string): Promise<void> {
    const reward = this._rewards().find((r) => r.id === rewardId);
    if (!reward || reward.archived) throw new QuestError('Reward not available');
    const purchase: Purchase = { id: crypto.randomUUID(), rewardId, at: nowIso() };
    await this.db.transaction('rw', this.db.purchases, this.db.ledger, async () => {
      const gold = ledgerTotals(await this.db.ledger.toArray()).gold;
      const block = purchaseBlock(reward, await this.db.purchases.toArray(), gold, new Date());
      if (block) throw new QuestError(blockMessage(block));
      await this.db.purchases.add(purchase);
      await this.db.ledger.add(purchaseEntry(purchase.id, reward.price, purchase.at));
    });
    await this.load();
  }

  exportFile(): ExportFile {
    return toExportFile(
      {
        goals: this._goals(),
        tasks: this._tasks(),
        completions: this._completions(),
        ledger: this._ledger(),
        rewards: this._rewards(),
        purchases: this._purchases(),
      },
      new Date(),
    );
  }

  async importData(data: QuestData): Promise<void> {
    await this.db.transaction('rw', this.db.allTables, async () => {
      await Promise.all(this.db.allTables.map((t) => t.clear()));
      await this.db.goals.bulkAdd(data.goals);
      await this.db.tasks.bulkAdd(data.tasks);
      await this.db.completions.bulkAdd(data.completions);
      await this.db.ledger.bulkAdd(data.ledger);
      await this.db.rewards.bulkAdd(data.rewards);
      await this.db.purchases.bulkAdd(data.purchases);
    });
    await this.load();
  }

  async resetAll(): Promise<void> {
    await this.db.transaction('rw', this.db.allTables, () =>
      Promise.all(this.db.allTables.map((t) => t.clear())),
    );
    await this.load();
  }

  private async reverseActiveEntry(refId: string, at: string): Promise<void> {
    const candidates = await this.db.ledger.where('refId').equals(refId).toArray();
    const reversals = await this.db.ledger
      .where('refId')
      .anyOf(candidates.map((e) => e.id))
      .toArray();
    const active = activeEntryFor([...candidates, ...reversals], refId);
    if (active) await this.db.ledger.add(reversalOf(active, at));
  }

  private async withGain(entry: LedgerEntry, write: () => Promise<unknown>): Promise<XpGain | null> {
    const levelBefore = this.level().level;
    try {
      await write();
    } catch (e) {
      if (e instanceof QuestError) {
        await this.load();
        return null;
      }
      throw e;
    }
    await this.load();
    return { xp: entry.xp, gold: entry.gold, levelBefore, levelAfter: this.level().level };
  }

  private goal(id: string): Goal {
    const goal = this.index().goalsById.get(id);
    if (!goal) throw new QuestError('Quest not found');
    return goal;
  }

  private task(id: string): Task {
    const task = this._tasks().find((t) => t.id === id);
    if (!task) throw new QuestError('Task not found');
    return task;
  }

  private assertTitle(title: string): void {
    if (!title.trim()) throw new QuestError('Give it a title');
  }

  private assertParent(kind: Goal['level'] | 'task', parentId: string | null): void {
    const parent = parentId === null ? null : this.index().goalsById.get(parentId);
    if (parent === undefined || !canMoveTo(kind, parent)) {
      throw new QuestError('That parent is not at the right level');
    }
  }

  private assertRepeat(repeat: Task['repeat']): void {
    const error = repeat ? validateRepeatRule(repeat) : null;
    if (error) throw new QuestError(error);
  }

  private assertReward(reward: Pick<Reward, 'title' | 'price' | 'cooldownDays'>): void {
    const error = validateReward(reward);
    if (error) throw new QuestError(error);
  }
}
