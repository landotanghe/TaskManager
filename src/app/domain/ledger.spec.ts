import {
  activeEntryFor,
  completionsPerWeek,
  goalEntry,
  purchaseEntry,
  reversalOf,
  taskEntry,
  totals,
} from './ledger';

const AT = '2026-12-14T10:00:00.000Z';

describe('ledger', () => {
  it('creates task entries from difficulty', () => {
    expect(taskEntry('t1', 'hard', AT)).toMatchObject({ xp: 50, gold: 10, reason: 'task', refId: 't1', at: AT });
  });

  it('creates goal bonus entries', () => {
    expect(goalEntry('g', 'long', AT)).toMatchObject({ xp: 2000, gold: 400, reason: 'goal', refId: 'g' });
  });

  it('creates purchase entries that only spend gold', () => {
    expect(purchaseEntry('p', 30, AT)).toMatchObject({ xp: 0, gold: -30, reason: 'purchase', refId: 'p' });
  });

  it('reverses an entry', () => {
    const original = taskEntry('t1', 'medium', AT);
    expect(reversalOf(original, AT)).toMatchObject({ xp: -25, gold: -5, reason: 'reversal', refId: original.id });
  });

  it('finds the active entry for a ref until it is reversed', () => {
    const first = taskEntry('t1', 'medium', AT);
    const undo = reversalOf(first, AT);
    expect(activeEntryFor([first], 't1')).toBe(first);
    expect(activeEntryFor([first, undo], 't1')).toBeUndefined();
    const again = taskEntry('t1', 'medium', AT);
    expect(activeEntryFor([first, undo, again], 't1')).toBe(again);
  });

  it('sums totals', () => {
    expect(totals([taskEntry('t', 'medium', AT), purchaseEntry('p', 10, AT)])).toEqual({ xp: 25, gold: -5 });
  });

  it('counts non-reversed task completions per week', () => {
    const thisWeekA = taskEntry('a', 'easy', '2026-12-14T09:00:00');
    const thisWeekB = taskEntry('b', 'easy', '2026-12-15T09:00:00');
    const lastWeek = taskEntry('c', 'easy', '2026-12-10T09:00:00');
    const undoB = reversalOf(thisWeekB, '2026-12-15T10:00:00');
    expect(completionsPerWeek([thisWeekA, thisWeekB, lastWeek, undoB], '2026-12-16', 3)).toEqual([
      { weekStart: '2026-11-30', count: 0 },
      { weekStart: '2026-12-07', count: 1 },
      { weekStart: '2026-12-14', count: 1 },
    ]);
  });
});
