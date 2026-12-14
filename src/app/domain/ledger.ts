import { addDays, startOfWeek, toIsoDate } from './dates';
import {
  Difficulty,
  DIFFICULTY_XP,
  GOAL_BONUS_XP,
  GoalLevel,
  goldFor,
  IsoDate,
  LedgerEntry,
  LedgerReason,
} from './model';

function entry(reason: LedgerReason, refId: string, xp: number, gold: number, at: string): LedgerEntry {
  return { id: crypto.randomUUID(), at, xp, gold, reason, refId };
}

export function taskEntry(refId: string, difficulty: Difficulty, at: string): LedgerEntry {
  const xp = DIFFICULTY_XP[difficulty];
  return entry('task', refId, xp, goldFor(xp), at);
}

export function goalEntry(goalId: string, level: GoalLevel, at: string): LedgerEntry {
  const xp = GOAL_BONUS_XP[level];
  return entry('goal', goalId, xp, goldFor(xp), at);
}

export function purchaseEntry(purchaseId: string, price: number, at: string): LedgerEntry {
  return entry('purchase', purchaseId, 0, -price, at);
}

export function reversalOf(original: LedgerEntry, at: string): LedgerEntry {
  return entry('reversal', original.id, -original.xp, -original.gold, at);
}

function reversedIds(entries: readonly LedgerEntry[]): Set<string> {
  return new Set(entries.filter((e) => e.reason === 'reversal').map((e) => e.refId));
}

export function activeEntryFor(entries: readonly LedgerEntry[], refId: string): LedgerEntry | undefined {
  const reversed = reversedIds(entries);
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (e.refId === refId && e.reason !== 'reversal' && !reversed.has(e.id)) return e;
  }
  return undefined;
}

export function totals(entries: readonly LedgerEntry[]): { xp: number; gold: number } {
  let xp = 0;
  let gold = 0;
  for (const e of entries) {
    xp += e.xp;
    gold += e.gold;
  }
  return { xp, gold };
}

export function completionsPerWeek(
  entries: readonly LedgerEntry[],
  today: IsoDate,
  weeks: number,
): { weekStart: IsoDate; count: number }[] {
  const lastWeek = startOfWeek(today);
  const result = Array.from({ length: weeks }, (_, i) => ({
    weekStart: addDays(lastWeek, -7 * (weeks - 1 - i)),
    count: 0,
  }));
  const byWeek = new Map(result.map((w) => [w.weekStart, w]));
  const reversed = reversedIds(entries);
  for (const e of entries) {
    if (e.reason !== 'task' || reversed.has(e.id)) continue;
    const week = byWeek.get(startOfWeek(toIsoDate(new Date(e.at))));
    if (week) week.count++;
  }
  return result;
}
