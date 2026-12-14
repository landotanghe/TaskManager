import { Purchase, Reward } from './model';

const DAY_MS = 86_400_000;

export type PurchaseBlock =
  | { reason: 'claimed' }
  | { reason: 'cooldown'; availableAt: string }
  | { reason: 'gold'; missing: number };

export function purchaseBlock(
  reward: Reward,
  purchases: readonly Purchase[],
  gold: number,
  now: Date,
): PurchaseBlock | null {
  const own = purchases.filter((p) => p.rewardId === reward.id);
  if (reward.oneTime && own.length > 0) return { reason: 'claimed' };
  if (reward.cooldownDays !== null && own.length > 0) {
    const last = Math.max(...own.map((p) => Date.parse(p.at)));
    const availableAt = last + reward.cooldownDays * DAY_MS;
    if (now.getTime() < availableAt) {
      return { reason: 'cooldown', availableAt: new Date(availableAt).toISOString() };
    }
  }
  if (gold < reward.price) return { reason: 'gold', missing: reward.price - gold };
  return null;
}

export function validateReward(r: Pick<Reward, 'title' | 'price' | 'cooldownDays'>): string | null {
  if (!r.title.trim()) return 'Give the reward a name';
  if (!Number.isInteger(r.price) || r.price <= 0) return 'Price must be a whole number above 0';
  if (r.cooldownDays !== null && (!Number.isInteger(r.cooldownDays) || r.cooldownDays < 1)) {
    return 'Cooldown must be at least 1 day';
  }
  return null;
}
