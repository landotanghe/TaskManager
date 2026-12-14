import { toIsoDate } from './dates';
import {
  Completion,
  DIFFICULTIES,
  Goal,
  GOAL_LEVELS,
  LedgerEntry,
  Purchase,
  Reward,
  Task,
} from './model';

export interface QuestData {
  goals: Goal[];
  tasks: Task[];
  completions: Completion[];
  ledger: LedgerEntry[];
  rewards: Reward[];
  purchases: Purchase[];
}

export const CURRENT_SCHEMA_VERSION = 1;

export type ExportFile = QuestData & { schemaVersion: number; exportedAt: string };

export type ImportResult = { ok: true; data: QuestData } | { ok: false; error: string };

type Raw = Record<string, unknown>;

const migrations: Record<number, (raw: Raw) => Raw> = {};

const COLLECTIONS = ['goals', 'tasks', 'completions', 'ledger', 'rewards', 'purchases'] as const;

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNullableString = (v: unknown): boolean => v === null || isString(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const itemChecks: Record<(typeof COLLECTIONS)[number], (item: Raw) => boolean> = {
  goals: (g) =>
    isString(g['id']) &&
    GOAL_LEVELS.includes(g['level'] as Goal['level']) &&
    isNullableString(g['parentId']) &&
    isString(g['title']) &&
    isString(g['notes']) &&
    isNullableString(g['targetDate']) &&
    isNullableString(g['color']) &&
    isNullableString(g['icon']) &&
    isNullableString(g['completedAt']) &&
    isString(g['createdAt']),
  tasks: (t) =>
    isString(t['id']) &&
    isNullableString(t['parentId']) &&
    isString(t['title']) &&
    isString(t['notes']) &&
    DIFFICULTIES.includes(t['difficulty'] as Task['difficulty']) &&
    isNullableString(t['dueDate']) &&
    (t['repeat'] === null || isRepeatRule(t['repeat'])) &&
    isNullableString(t['completedAt']) &&
    isString(t['createdAt']),
  completions: (c) => isString(c['id']) && isString(c['taskId']) && isString(c['date']) && isString(c['at']),
  ledger: (e) =>
    isString(e['id']) &&
    isString(e['at']) &&
    isNumber(e['xp']) &&
    isNumber(e['gold']) &&
    ['task', 'goal', 'purchase', 'reversal'].includes(e['reason'] as string) &&
    isString(e['refId']),
  rewards: (r) =>
    isString(r['id']) &&
    isString(r['title']) &&
    isNumber(r['price']) &&
    (r['cooldownDays'] === null || isNumber(r['cooldownDays'])) &&
    typeof r['oneTime'] === 'boolean' &&
    typeof r['archived'] === 'boolean',
  purchases: (p) => isString(p['id']) && isString(p['rewardId']) && isString(p['at']),
};

function isRepeatRule(v: unknown): boolean {
  if (!isObject(v) || !isString(v['startDate'])) return false;
  switch (v['kind']) {
    case 'daily':
      return true;
    case 'weekdays':
      return Array.isArray(v['days']) && v['days'].every(isNumber);
    case 'interval':
      return isNumber(v['everyDays']);
    default:
      return false;
  }
}

export function toExportFile(data: QuestData, now: Date): ExportFile {
  return { schemaVersion: CURRENT_SCHEMA_VERSION, exportedAt: now.toISOString(), ...data };
}

export function exportFileName(now: Date): string {
  return `quest-log-${toIsoDate(now)}.json`;
}

export function parseImport(json: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'Not a valid JSON file' };
  }
  if (!isObject(raw)) return { ok: false, error: 'Not a Quest Log export file' };

  const version = raw['schemaVersion'];
  if (!isNumber(version) || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: 'Not a Quest Log export file (missing schemaVersion)' };
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    return { ok: false, error: 'This file was made by a newer version of Quest Log' };
  }

  let migrated: Raw = raw;
  for (let v = version; v < CURRENT_SCHEMA_VERSION; v++) migrated = migrations[v](migrated);

  for (const name of COLLECTIONS) {
    const list = migrated[name];
    if (!Array.isArray(list)) return { ok: false, error: `The file has no "${name}" list` };
    const badIndex = list.findIndex((item) => !isObject(item) || !itemChecks[name](item));
    if (badIndex >= 0) return { ok: false, error: `Item ${badIndex + 1} in "${name}" is invalid` };
  }

  const data = Object.fromEntries(COLLECTIONS.map((name) => [name, migrated[name]])) as unknown as QuestData;
  return { ok: true, data };
}
