import { DIFFICULTY_XP, Goal, GoalLevel, IsoDate, Task } from './model';
import { currentOccurrence } from './recurrence';

export interface TreeIndex {
  goalsById: Map<string, Goal>;
  childGoals: Map<string | null, Goal[]>;
  childTasks: Map<string | null, Task[]>;
}

function groupBy<T>(items: readonly T[], key: (item: T) => string | null): Map<string | null, T[]> {
  const map = new Map<string | null, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}

export function buildTreeIndex(goals: readonly Goal[], tasks: readonly Task[]): TreeIndex {
  return {
    goalsById: new Map(goals.map((g) => [g.id, g])),
    childGoals: groupBy(goals, (g) => g.parentId),
    childTasks: groupBy(tasks, (t) => t.parentId),
  };
}

interface Weight {
  done: number;
  total: number;
}

function taskWeight(
  task: Task,
  completedDates: ReadonlyMap<string, ReadonlySet<IsoDate>>,
  today: IsoDate,
): Weight {
  const xp = DIFFICULTY_XP[task.difficulty];
  if (!task.repeat) return { done: task.completedAt ? xp : 0, total: xp };
  const occurrence = currentOccurrence(task.repeat, today);
  if (!occurrence) return { done: 0, total: 0 };
  return { done: completedDates.get(task.id)?.has(occurrence) ? xp : 0, total: xp };
}

function subtreeWeight(
  goalId: string,
  index: TreeIndex,
  completedDates: ReadonlyMap<string, ReadonlySet<IsoDate>>,
  today: IsoDate,
): Weight {
  const sum: Weight = { done: 0, total: 0 };
  for (const task of index.childTasks.get(goalId) ?? []) {
    const w = taskWeight(task, completedDates, today);
    sum.done += w.done;
    sum.total += w.total;
  }
  for (const child of index.childGoals.get(goalId) ?? []) {
    const w = subtreeWeight(child.id, index, completedDates, today);
    sum.done += child.completedAt ? w.total : w.done;
    sum.total += w.total;
  }
  return sum;
}

export function goalProgress(
  goalId: string,
  index: TreeIndex,
  completedDates: ReadonlyMap<string, ReadonlySet<IsoDate>>,
  today: IsoDate,
): number | null {
  if (index.goalsById.get(goalId)?.completedAt) return 1;
  const { done, total } = subtreeWeight(goalId, index, completedDates, today);
  return total === 0 ? null : done / total;
}

export function canSuggestCompletion(goalId: string, index: TreeIndex): boolean {
  const goal = index.goalsById.get(goalId);
  if (!goal || goal.completedAt) return false;
  const goals = index.childGoals.get(goalId) ?? [];
  const tasks = index.childTasks.get(goalId) ?? [];
  if (goals.length + tasks.length === 0) return false;
  return goals.every((g) => g.completedAt) && tasks.every((t) => t.repeat || t.completedAt);
}

export function isOverdue(item: Goal | Task, today: IsoDate): boolean {
  const date = 'level' in item ? item.targetDate : item.dueDate;
  return !item.completedAt && date !== null && date < today;
}

export function rootGoalOf(goalId: string, index: TreeIndex): Goal | undefined {
  let goal = index.goalsById.get(goalId);
  while (goal && goal.level !== 'long') {
    goal = goal.parentId ? index.goalsById.get(goal.parentId) : undefined;
  }
  return goal;
}

export function parentLevelFor(kind: GoalLevel | 'task'): GoalLevel | null {
  switch (kind) {
    case 'long':
      return null;
    case 'mid':
      return 'long';
    case 'short':
      return 'mid';
    case 'task':
      return 'short';
  }
}

export function canMoveTo(kind: GoalLevel | 'task', target: Goal | null): boolean {
  if (target === null) return kind === 'long' || kind === 'task';
  return target.level === parentLevelFor(kind);
}

export function planGoalDeletion(
  goalId: string,
  replacementId: string | null,
  index: TreeIndex,
): {
  goalMoves: { id: string; parentId: string | null }[];
  taskMoves: { id: string; parentId: string | null }[];
} {
  return {
    goalMoves: (index.childGoals.get(goalId) ?? []).map((g) => ({ id: g.id, parentId: replacementId })),
    taskMoves: (index.childTasks.get(goalId) ?? []).map((t) => ({ id: t.id, parentId: replacementId })),
  };
}
