import {
  addDays,
  addMonths,
  daysBetween,
  defaultTargetDate,
  startOfWeek,
  toIsoDate,
  weekdayOf,
} from './dates';

describe('dates', () => {
  it('uses the local calendar date', () => {
    expect(toIsoDate(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
  });

  it('adds days across a DST change', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });

  it('counts days across a DST change', () => {
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
  });

  it('clamps to month end when adding months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  });

  it('starts weeks on monday', () => {
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14');
    expect(startOfWeek('2026-12-14')).toBe('2026-12-14');
  });

  it('reports weekday with sunday as 0', () => {
    expect(weekdayOf('2026-12-20')).toBe(0);
    expect(weekdayOf('2026-12-14')).toBe(1);
  });

  it('computes default target dates per level', () => {
    expect(defaultTargetDate('long', '2026-12-14')).toBe('2027-12-14');
    expect(defaultTargetDate('mid', '2026-12-14')).toBe('2027-03-14');
    expect(defaultTargetDate('short', '2026-12-14')).toBe('2027-01-04');
  });
});
