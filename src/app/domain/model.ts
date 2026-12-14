export type IsoDate = string;

export type GoalLevel = 'long' | 'mid' | 'short';
export type Difficulty = 'trivial' | 'easy' | 'medium' | 'hard' | 'epic';

export const GOAL_LEVELS: readonly GoalLevel[] = ['long', 'mid', 'short'];
export const DIFFICULTIES: readonly Difficulty[] = ['trivial', 'easy', 'medium', 'hard', 'epic'];

export const DIFFICULTY_XP: Record<Difficulty, number> = {
  trivial: 5,
  easy: 10,
  medium: 25,
  hard: 50,
  epic: 100,
};

export const GOAL_BONUS_XP: Record<GoalLevel, number> = {
  short: 100,
  mid: 500,
  long: 2000,
};

export const goldFor = (xp: number): number => Math.floor(xp / 5);

export interface Goal {
  id: string;
  level: GoalLevel;
  parentId: string | null;
  title: string;
  notes: string;
  targetDate: IsoDate | null;
  color: string | null;
  icon: string | null;
  completedAt: string | null;
  createdAt: string;
}

export type RepeatRule =
  | { kind: 'daily'; startDate: IsoDate }
  | { kind: 'weekdays'; days: number[]; startDate: IsoDate }
  | { kind: 'interval'; everyDays: number; startDate: IsoDate };

export interface Task {
  id: string;
  parentId: string | null;
  title: string;
  notes: string;
  difficulty: Difficulty;
  dueDate: IsoDate | null;
  repeat: RepeatRule | null;
  completedAt: string | null;
  createdAt: string;
}

export interface Completion {
  id: string;
  taskId: string;
  date: IsoDate;
  at: string;
}

export type LedgerReason = 'task' | 'goal' | 'purchase' | 'reversal';

export interface LedgerEntry {
  id: string;
  at: string;
  xp: number;
  gold: number;
  reason: LedgerReason;
  refId: string;
}

export interface Reward {
  id: string;
  title: string;
  price: number;
  cooldownDays: number | null;
  oneTime: boolean;
  archived: boolean;
}

export interface Purchase {
  id: string;
  rewardId: string;
  at: string;
}
