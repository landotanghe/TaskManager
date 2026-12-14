import { levelInfo, xpToNextLevel } from './leveling';

describe('leveling', () => {
  it('follows the 100 * n^1.5 curve', () => {
    expect([1, 2, 3, 4].map(xpToNextLevel)).toEqual([100, 283, 520, 800]);
  });

  it('starts at level 1 with 0 xp', () => {
    expect(levelInfo(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 100 });
  });

  it('levels up exactly at the threshold', () => {
    expect(levelInfo(100)).toEqual({ level: 2, xpIntoLevel: 0, xpForNext: 283 });
    expect(levelInfo(99).level).toBe(1);
  });

  it('reaches level 5 at 1703 xp', () => {
    expect(levelInfo(1702).level).toBe(4);
    expect(levelInfo(1703).level).toBe(5);
  });
});
