import { TestBed } from '@angular/core/testing';
import { NewGoal, NewTask, QuestError, QuestStore } from './quest-store';
import { QUEST_DB_NAME, QuestDb } from './quest-db';
import { QuestData } from '../domain/transfer';

const DAY = '2026-12-14';

function setup(dbName: string): { store: QuestStore; db: QuestDb } {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: QUEST_DB_NAME, useValue: dbName }] });
  return { store: TestBed.inject(QuestStore), db: TestBed.inject(QuestDb) };
}

const goalInput = (extra: Partial<NewGoal> = {}): NewGoal => ({
  level: 'long', parentId: null, title: 'Goal', notes: '', targetDate: null, color: null, icon: null, ...extra,
});

const taskInput = (extra: Partial<NewTask> = {}): NewTask => ({
  parentId: null, title: 'Task', notes: '', difficulty: 'medium', dueDate: null, repeat: null, ...extra,
});

describe('QuestStore', () => {
  let store: QuestStore;
  let db: QuestDb;
  let dbName: string;

  beforeEach(async () => {
    dbName = `test-${crypto.randomUUID()}`;
    ({ store, db } = setup(dbName));
    await store.load();
  });

  async function chain() {
    const long = await store.addGoal(goalInput());
    const mid = await store.addGoal(goalInput({ level: 'mid', parentId: long.id }));
    const short = await store.addGoal(goalInput({ level: 'short', parentId: mid.id }));
    return { long, mid, short };
  }

  async function staleTwin(): Promise<QuestStore> {
    const twin = TestBed.runInInjectionContext(() => new QuestStore());
    await twin.load();
    return twin;
  }

  describe('concurrent writes', () => {
    it('grants a one-off task once when completed twice at the same time', async () => {
      const task = await store.addTask(taskInput());
      const gains = await Promise.all([store.completeTask(task.id), store.completeTask(task.id)]);
      expect(gains.filter((g) => g !== null)).toHaveLength(1);
      expect(store.totals().xp).toBe(25);
    });

    it('grants a one-off task once when another tab already completed it', async () => {
      const task = await store.addTask(taskInput());
      const otherTab = await staleTwin();
      await store.completeTask(task.id);
      expect(await otherTab.completeTask(task.id)).toBeNull();
      await store.load();
      expect(store.totals().xp).toBe(25);
    });

    it('reverses once when another tab already un-completed', async () => {
      const task = await store.addTask(taskInput());
      await store.completeTask(task.id);
      const otherTab = await staleTwin();
      await store.uncompleteTask(task.id);
      await otherTab.uncompleteTask(task.id);
      await store.load();
      expect(store.totals().xp).toBe(0);
    });

    it('reverses a recurring occurrence once when another tab already did', async () => {
      const task = await store.addTask(taskInput({ repeat: { kind: 'daily', startDate: DAY } }));
      await store.completeTask(task.id, DAY);
      const otherTab = await staleTwin();
      await store.uncompleteTask(task.id, DAY);
      await otherTab.uncompleteTask(task.id, DAY);
      await store.load();
      expect(store.totals().xp).toBe(0);
    });

    it('grants a goal bonus once when another tab already completed it', async () => {
      const { short } = await chain();
      const otherTab = await staleTwin();
      await store.completeGoal(short.id);
      expect(await otherTab.completeGoal(short.id)).toBeNull();
      await store.load();
      expect(store.totals().xp).toBe(100);
    });

    it('reverses a goal bonus once when another tab already re-opened it', async () => {
      const { short } = await chain();
      await store.completeGoal(short.id);
      const otherTab = await staleTwin();
      await store.uncompleteGoal(short.id);
      await otherTab.uncompleteGoal(short.id);
      await store.load();
      expect(store.totals().xp).toBe(0);
    });

    it('refuses a purchase when another tab already spent the gold', async () => {
      const task = await store.addTask(taskInput({ difficulty: 'epic' }));
      await store.completeTask(task.id);
      const reward = await store.addReward({ title: 'Snack', price: 15, cooldownDays: null, oneTime: false });
      const otherTab = await staleTwin();
      await store.purchase(reward.id);
      await expect(otherTab.purchase(reward.id)).rejects.toBeInstanceOf(QuestError);
      await store.load();
      expect(store.totals().gold).toBe(5);
    });
  });

  it('refuses to complete a recurring task on a day it is not due', async () => {
    const task = await store.addTask(taskInput({ repeat: { kind: 'weekdays', days: [1], startDate: DAY } }));
    await expect(store.completeTask(task.id, '2026-12-15')).rejects.toBeInstanceOf(QuestError);
    expect(store.totals().xp).toBe(0);
  });

  it('moves today forward when the date changes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 14, 23, 59));
    store.refreshToday();
    expect(store.today()).toBe('2026-12-14');
    vi.setSystemTime(new Date(2026, 11, 15, 0, 30));
    store.refreshToday();
    expect(store.today()).toBe('2026-12-15');
    vi.useRealTimers();
  });

  it('grants xp and gold for completing a task', async () => {
    const task = await store.addTask(taskInput());
    expect(await store.completeTask(task.id)).toEqual({ xp: 25, gold: 5, levelBefore: 1, levelAfter: 1 });
    expect(store.totals()).toEqual({ xp: 25, gold: 5 });
  });

  it('ignores completing an already completed task', async () => {
    const task = await store.addTask(taskInput());
    await store.completeTask(task.id);
    expect(await store.completeTask(task.id)).toBeNull();
    expect(store.totals()).toEqual({ xp: 25, gold: 5 });
  });

  it('ignores completing a recurring occurrence twice', async () => {
    const task = await store.addTask(taskInput({ repeat: { kind: 'daily', startDate: DAY } }));
    await store.completeTask(task.id, DAY);
    expect(await store.completeTask(task.id, DAY)).toBeNull();
    expect(store.totals().xp).toBe(25);
    expect(store.completions()).toHaveLength(1);
  });

  it('reverses xp when a task is un-completed', async () => {
    const task = await store.addTask(taskInput());
    await store.completeTask(task.id);
    await store.uncompleteTask(task.id);
    expect(store.totals()).toEqual({ xp: 0, gold: 0 });
    expect(store.ledger()).toHaveLength(2);
    expect(store.tasks()[0].completedAt).toBeNull();
  });

  it('reverses the xp actually granted after a difficulty change', async () => {
    const task = await store.addTask(taskInput({ difficulty: 'easy', repeat: { kind: 'daily', startDate: DAY } }));
    await store.completeTask(task.id, DAY);
    await store.updateTask(task.id, { difficulty: 'epic' });
    await store.uncompleteTask(task.id, DAY);
    expect(store.totals()).toEqual({ xp: 0, gold: 0 });
    expect(store.completions()).toHaveLength(0);
  });

  it('reports a level-up', async () => {
    const task = await store.addTask(taskInput({ difficulty: 'epic', repeat: { kind: 'daily', startDate: DAY } }));
    const gains = [];
    for (const date of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']) {
      gains.push(await store.completeTask(task.id, date));
    }
    expect(gains[3]).toEqual({ xp: 100, gold: 20, levelBefore: 2, levelAfter: 3 });
  });

  it('grants and reverses the goal bonus', async () => {
    const { short } = await chain();
    expect(await store.completeGoal(short.id)).toMatchObject({ xp: 100, gold: 20 });
    expect(await store.completeGoal(short.id)).toBeNull();
    await store.uncompleteGoal(short.id);
    expect(store.totals()).toEqual({ xp: 0, gold: 0 });
    expect(store.goals().find((g) => g.id === short.id)?.completedAt).toBeNull();
  });

  it('refuses to change difficulty of a completed task', async () => {
    const task = await store.addTask(taskInput());
    await store.completeTask(task.id);
    await expect(store.updateTask(task.id, { difficulty: 'hard' })).rejects.toBeInstanceOf(QuestError);
  });

  it('refuses a parent of the wrong level', async () => {
    const { long } = await chain();
    await expect(store.addGoal(goalInput({ level: 'short', parentId: long.id }))).rejects.toBeInstanceOf(QuestError);
    await expect(store.addGoal(goalInput({ level: 'mid', parentId: null }))).rejects.toBeInstanceOf(QuestError);
    await expect(store.addTask(taskInput({ parentId: long.id }))).rejects.toBeInstanceOf(QuestError);
  });

  it('refuses an invalid repeat rule', async () => {
    await expect(
      store.addTask(taskInput({ repeat: { kind: 'weekdays', days: [], startDate: DAY } })),
    ).rejects.toBeInstanceOf(QuestError);
  });

  it('unlinks children when deleting a goal without replacement', async () => {
    const { mid, short } = await chain();
    const task = await store.addTask(taskInput({ parentId: short.id }));
    await store.completeTask(task.id);
    await store.deleteGoal(mid.id, null);
    expect(store.goals().find((g) => g.id === short.id)?.parentId).toBeNull();
    expect(store.goals().some((g) => g.id === mid.id)).toBe(false);
    expect(store.totals().xp).toBe(25);
  });

  it('moves children to a same-level replacement', async () => {
    const { mid, short } = await chain();
    const other = await store.addGoal(goalInput({ level: 'short', parentId: mid.id }));
    const task = await store.addTask(taskInput({ parentId: short.id }));
    await store.deleteGoal(short.id, other.id);
    expect(store.tasks().find((t) => t.id === task.id)?.parentId).toBe(other.id);
    await expect(store.deleteGoal(other.id, mid.id)).rejects.toBeInstanceOf(QuestError);
  });

  it('moves a task between goals and to the inbox', async () => {
    const { mid, short } = await chain();
    const task = await store.addTask(taskInput());
    await store.moveTask(task.id, short.id);
    expect(store.tasks()[0].parentId).toBe(short.id);
    await store.moveTask(task.id, null);
    expect(store.tasks()[0].parentId).toBeNull();
    await expect(store.moveTask(task.id, mid.id)).rejects.toBeInstanceOf(QuestError);
  });

  it('deletes a task with its completions but keeps the ledger', async () => {
    const task = await store.addTask(taskInput({ repeat: { kind: 'daily', startDate: DAY } }));
    await store.completeTask(task.id, DAY);
    await store.deleteTask(task.id);
    expect(store.tasks()).toHaveLength(0);
    expect(store.completions()).toHaveLength(0);
    expect(store.totals().xp).toBe(25);
  });

  it('refuses a purchase without enough gold', async () => {
    const reward = await store.addReward({ title: 'Movie', price: 50, cooldownDays: null, oneTime: false });
    await expect(store.purchase(reward.id)).rejects.toBeInstanceOf(QuestError);
    expect(store.purchases()).toHaveLength(0);
  });

  it('spends gold on a purchase', async () => {
    const task = await store.addTask(taskInput({ difficulty: 'epic' }));
    await store.completeTask(task.id);
    const reward = await store.addReward({ title: 'Snack', price: 15, cooldownDays: null, oneTime: false });
    await store.purchase(reward.id);
    expect(store.purchases()).toHaveLength(1);
    expect(store.totals()).toEqual({ xp: 100, gold: 5 });
  });

  it('replaces all data on import', async () => {
    await store.addGoal(goalInput({ title: 'Old' }));
    const data: QuestData = {
      goals: [{ ...goalInput({ title: 'Imported' }), id: 'g1', completedAt: null, createdAt: '2026-12-01T00:00:00Z' }],
      tasks: [], completions: [], ledger: [], rewards: [], purchases: [],
    };
    await store.importData(data);
    expect(store.goals().map((g) => g.title)).toEqual(['Imported']);
  });

  it('keeps existing data when an import write fails', async () => {
    await store.addGoal(goalInput({ title: 'Keep me' }));
    vi.spyOn(db.tasks, 'bulkAdd').mockRejectedValue(new Error('disk full'));
    await expect(
      store.importData({ goals: [], tasks: [], completions: [], ledger: [], rewards: [], purchases: [] }),
    ).rejects.toThrow();
    const fresh = setup(dbName).store;
    await fresh.load();
    expect(fresh.goals().map((g) => g.title)).toEqual(['Keep me']);
  });

  it('restores state from the database on load', async () => {
    const task = await store.addTask(taskInput());
    await store.completeTask(task.id);
    const fresh = setup(dbName).store;
    await fresh.load();
    expect(fresh.tasks()).toHaveLength(1);
    expect(fresh.totals()).toEqual({ xp: 25, gold: 5 });
  });

  it('resets everything', async () => {
    await store.addTask(taskInput());
    await store.resetAll();
    expect(store.tasks()).toHaveLength(0);
  });

  it('reports persistence as unsupported without the storage API', async () => {
    vi.stubGlobal('navigator', {});
    await store.requestPersistence();
    expect(store.persisted()).toBeNull();
    vi.unstubAllGlobals();
  });

  it('reports the persistence grant', async () => {
    vi.stubGlobal('navigator', { storage: { persist: () => Promise.resolve(true) } });
    await store.requestPersistence();
    expect(store.persisted()).toBe(true);
    vi.unstubAllGlobals();
  });
});
