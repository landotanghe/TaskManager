import { addDays, daysBetween, weekdayOf } from './dates';
import { IsoDate, RepeatRule } from './model';

export function isDueOn(rule: RepeatRule, date: IsoDate): boolean {
  if (date < rule.startDate) return false;
  switch (rule.kind) {
    case 'daily':
      return true;
    case 'weekdays':
      return rule.days.includes(weekdayOf(date));
    case 'interval':
      return daysBetween(rule.startDate, date) % rule.everyDays === 0;
  }
}

export function currentOccurrence(rule: RepeatRule, today: IsoDate): IsoDate | null {
  return isDueOn(rule, today) ? today : previousOccurrence(rule, today);
}

export function previousOccurrence(rule: RepeatRule, before: IsoDate): IsoDate | null {
  const latest = addDays(before, -1);
  if (latest < rule.startDate) return null;
  switch (rule.kind) {
    case 'daily':
      return latest;
    case 'interval': {
      const offset = daysBetween(rule.startDate, latest) % rule.everyDays;
      return addDays(latest, -offset);
    }
    case 'weekdays':
      for (let i = 0; i < 7; i++) {
        const candidate = addDays(latest, -i);
        if (candidate < rule.startDate) return null;
        if (rule.days.includes(weekdayOf(candidate))) return candidate;
      }
      return null;
  }
}

export function streak(rule: RepeatRule, completed: ReadonlySet<IsoDate>, today: IsoDate): number {
  let occurrence = currentOccurrence(rule, today);
  if (occurrence === today && !completed.has(today)) occurrence = previousOccurrence(rule, today);
  let count = 0;
  while (occurrence && completed.has(occurrence)) {
    count++;
    occurrence = previousOccurrence(rule, occurrence);
  }
  return count;
}

export function validateRepeatRule(rule: RepeatRule): string | null {
  switch (rule.kind) {
    case 'daily':
      return null;
    case 'weekdays':
      if (rule.days.length === 0) return 'Pick at least one weekday';
      if (rule.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) return 'Invalid weekday';
      return null;
    case 'interval':
      if (!Number.isInteger(rule.everyDays) || rule.everyDays < 2) {
        return 'Repeat interval must be a whole number of at least 2 days';
      }
      return null;
  }
}
