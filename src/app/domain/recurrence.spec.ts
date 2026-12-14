import { RepeatRule } from './model';
import { currentOccurrence, isDueOn, previousOccurrence, streak, validateRepeatRule } from './recurrence';

const daily: RepeatRule = { kind: 'daily', startDate: '2026-12-10' };
const monWedFri: RepeatRule = { kind: 'weekdays', days: [1, 3, 5], startDate: '2026-11-01' };
const every3: RepeatRule = { kind: 'interval', everyDays: 3, startDate: '2026-12-01' };

describe('recurrence', () => {
  it('daily is due from its start date', () => {
    expect(isDueOn(daily, '2026-12-14')).toBe(true);
    expect(isDueOn(daily, '2026-12-09')).toBe(false);
  });

  it('weekdays is due on the chosen days only', () => {
    expect(isDueOn(monWedFri, '2026-12-14')).toBe(true);
    expect(isDueOn(monWedFri, '2026-12-15')).toBe(false);
    expect(currentOccurrence(monWedFri, '2026-12-15')).toBe('2026-12-14');
  });

  it('interval is due every N days from start', () => {
    expect(isDueOn(every3, '2026-12-13')).toBe(true);
    expect(isDueOn(every3, '2026-12-14')).toBe(false);
    expect(currentOccurrence(every3, '2026-12-14')).toBe('2026-12-13');
    expect(previousOccurrence(every3, '2026-12-13')).toBe('2026-12-10');
  });

  it('has no current occurrence before the start date', () => {
    expect(currentOccurrence({ kind: 'daily', startDate: '2026-12-20' }, '2026-12-14')).toBeNull();
    expect(previousOccurrence(daily, '2026-12-10')).toBeNull();
  });

  it('counts a daily streak including today', () => {
    expect(streak(daily, new Set(['2026-12-12', '2026-12-13', '2026-12-14']), '2026-12-14')).toBe(3);
  });

  it('keeps the streak while today is still open', () => {
    expect(streak(daily, new Set(['2026-12-12', '2026-12-13']), '2026-12-14')).toBe(2);
  });

  it('breaks the streak on a missed occurrence', () => {
    expect(streak(daily, new Set(['2026-12-11', '2026-12-13', '2026-12-14']), '2026-12-14')).toBe(2);
  });

  it('breaks the streak when the latest past occurrence was missed', () => {
    expect(streak(monWedFri, new Set(['2026-12-09', '2026-12-11']), '2026-12-15')).toBe(0);
  });

  it('counts weekday streaks over skipped days', () => {
    expect(streak(monWedFri, new Set(['2026-12-11', '2026-12-09']), '2026-12-14')).toBe(2);
  });

  it('validates repeat rules', () => {
    expect(validateRepeatRule({ kind: 'weekdays', days: [], startDate: '2026-12-14' })).not.toBeNull();
    expect(validateRepeatRule({ kind: 'weekdays', days: [7], startDate: '2026-12-14' })).not.toBeNull();
    expect(validateRepeatRule({ kind: 'interval', everyDays: 1, startDate: '2026-12-14' })).not.toBeNull();
    expect(validateRepeatRule({ kind: 'interval', everyDays: 2.5, startDate: '2026-12-14' })).not.toBeNull();
    expect(validateRepeatRule(every3)).toBeNull();
    expect(validateRepeatRule(monWedFri)).toBeNull();
  });
});
