import { Difficulty, Goal, GoalLevel, IsoDate, RepeatRule, Task } from './model';
import {
  buildTreeIndex,
  canMoveTo,
  canSuggestCompletion,
  goalProgress,
  isOverdue,
  parentLevelFor,
  planGoalDeletion,
  rootGoalOf,
} from './tree';

const TODAY = '2026-12-14';

function goal(id: string, level: GoalLevel, parentId: string | null, extra: Partial<Goal> = {}): Goal {
  return {
    id, level, parentId, title: id, notes: '', targetDate: null, color: null, icon: null,
    completedAt: null, createdAt: '2026-12-01T00:00:00Z', ...extra,
  };
}

function task(id: string, parentId: string | null, difficulty: Difficulty, extra: Partial<Task> = {}): Task {
  return {
    id, parentId, title: id, notes: '', difficulty, dueDate: null, repeat: null,
    completedAt: null, createdAt: '2026-12-01T00:00:00Z', ...extra,
  };
}

const DONE = { completedAt: '2026-12-10T00:00:00Z' };

function fixture(goalOverrides: Record<string, Partial<Goal>> = {}, extraTasks: Task[] = []) {
  const goals = [
    goal('L', 'long', null, goalOverrides['L']),
    goal('M', 'mid', 'L', goalOverrides['M']),
    goal('S1', 'short', 'M', goalOverrides['S1']),
    goal('S2', 'short', 'M', goalOverrides['S2']),
  ];
  const tasks = [
    task('t1', 'S1', 'medium', DONE),
    task('t2', 'S1', 'hard'),
    task('t3', 'S2', 'easy', DONE),
    ...extraTasks,
  ];
  return buildTreeIndex(goals, tasks);
}

const noCompletions = new Map<string, Set<IsoDate>>();

describe('tree', () => {
  it('weights progress by difficulty', () => {
    const index = fixture();
    expect(goalProgress('S1', index, noCompletions, TODAY)).toBeCloseTo(25 / 75);
    expect(goalProgress('L', index, noCompletions, TODAY)).toBeCloseTo(35 / 85);
  });

  it('counts a completed child goal as fully done', () => {
    const index = fixture({ S1: DONE });
    expect(goalProgress('M', index, noCompletions, TODAY)).toBe(1);
  });

  it('counts a recurring task by its current occurrence', () => {
    const repeat: RepeatRule = { kind: 'daily', startDate: '2026-12-01' };
    const index = fixture({}, [task('r', 'S2', 'trivial', { repeat })]);
    expect(goalProgress('S2', index, new Map([['r', new Set([TODAY])]]), TODAY)).toBe(1);
    expect(goalProgress('S2', index, noCompletions, TODAY)).toBeCloseTo(10 / 15);
  });

  it('excludes recurring tasks that have not started yet', () => {
    const repeat: RepeatRule = { kind: 'daily', startDate: '2026-12-20' };
    const index = fixture({}, [task('r', 'S2', 'epic', { repeat })]);
    expect(goalProgress('S2', index, noCompletions, TODAY)).toBe(1);
  });

  it('has no progress without tasks', () => {
    const index = buildTreeIndex([goal('E', 'short', null)], []);
    expect(goalProgress('E', index, noCompletions, TODAY)).toBeNull();
  });

  it('suggests completion only when all children are done', () => {
    const index = fixture({}, [task('r', 'S2', 'trivial', { repeat: { kind: 'daily', startDate: TODAY } })]);
    expect(canSuggestCompletion('S2', index)).toBe(true);
    expect(canSuggestCompletion('S1', index)).toBe(false);
    expect(canSuggestCompletion('M', index)).toBe(false);
    expect(canSuggestCompletion('M', fixture({ S1: DONE, S2: DONE }))).toBe(true);
    expect(canSuggestCompletion('S', buildTreeIndex([goal('S', 'short', null)], []))).toBe(false);
  });

  it('does not suggest completing an already completed goal', () => {
    expect(canSuggestCompletion('S2', fixture({ S2: DONE }))).toBe(false);
  });

  it('flags overdue items', () => {
    expect(isOverdue(task('a', null, 'easy', { dueDate: '2026-12-13' }), TODAY)).toBe(true);
    expect(isOverdue(task('a', null, 'easy', { dueDate: TODAY }), TODAY)).toBe(false);
    expect(isOverdue(task('a', null, 'easy', { dueDate: '2026-12-13', ...DONE }), TODAY)).toBe(false);
    expect(isOverdue(task('a', null, 'easy'), TODAY)).toBe(false);
    expect(isOverdue(goal('g', 'mid', null, { targetDate: '2026-12-01' }), TODAY)).toBe(true);
  });

  it('finds the root long goal', () => {
    expect(rootGoalOf('S1', fixture())?.id).toBe('L');
    expect(rootGoalOf('L', fixture())?.id).toBe('L');
    expect(rootGoalOf('X', buildTreeIndex([goal('X', 'short', null)], []))).toBeUndefined();
  });

  it('knows which level each kind hangs under', () => {
    expect(parentLevelFor('long')).toBeNull();
    expect(parentLevelFor('mid')).toBe('long');
    expect(parentLevelFor('short')).toBe('mid');
    expect(parentLevelFor('task')).toBe('short');
  });

  it('only allows moves to a parent of the right level', () => {
    const index = fixture();
    const M = index.goalsById.get('M')!;
    const L = index.goalsById.get('L')!;
    expect(canMoveTo('short', M)).toBe(true);
    expect(canMoveTo('short', L)).toBe(false);
    expect(canMoveTo('mid', null)).toBe(false);
    expect(canMoveTo('task', null)).toBe(true);
    expect(canMoveTo('long', null)).toBe(true);
  });

  it('unlinks child goals when deleting without replacement', () => {
    expect(planGoalDeletion('M', null, fixture())).toEqual({
      goalMoves: [
        { id: 'S1', parentId: null },
        { id: 'S2', parentId: null },
      ],
      taskMoves: [],
    });
  });

  it('moves child tasks to the replacement goal', () => {
    expect(planGoalDeletion('S1', 'S2', fixture())).toEqual({
      goalMoves: [],
      taskMoves: [
        { id: 't1', parentId: 'S2' },
        { id: 't2', parentId: 'S2' },
      ],
    });
  });

  it('sends child tasks to the inbox without replacement', () => {
    expect(planGoalDeletion('S1', null, fixture()).taskMoves).toEqual([
      { id: 't1', parentId: null },
      { id: 't2', parentId: null },
    ]);
  });
});
