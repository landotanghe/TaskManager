export interface LevelInfo {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
}

export function xpToNextLevel(level: number): number {
  return Math.round(100 * level ** 1.5);
}

export function levelInfo(totalXp: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  while (remaining >= xpToNextLevel(level)) {
    remaining -= xpToNextLevel(level);
    level++;
  }
  return { level, xpIntoLevel: remaining, xpForNext: xpToNextLevel(level) };
}
