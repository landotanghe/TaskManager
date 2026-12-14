import { Purchase, Reward } from './model';
import { purchaseBlock, validateReward } from './shop';

const NOW = new Date('2026-12-14T12:00:00Z');

function reward(extra: Partial<Reward> = {}): Reward {
  return { id: 'r', title: 'Movie night', price: 50, cooldownDays: null, oneTime: false, archived: false, ...extra };
}

const purchase = (rewardId: string, at: string): Purchase => ({ id: crypto.randomUUID(), rewardId, at });

describe('shop', () => {
  it('allows an affordable reward without rules', () => {
    expect(purchaseBlock(reward(), [], 50, NOW)).toBeNull();
  });

  it('blocks when gold is short', () => {
    expect(purchaseBlock(reward(), [], 20, NOW)).toEqual({ reason: 'gold', missing: 30 });
    expect(purchaseBlock(reward(), [], -10, NOW)).toEqual({ reason: 'gold', missing: 60 });
  });

  it('blocks a one-time reward that was already claimed', () => {
    expect(purchaseBlock(reward({ oneTime: true }), [purchase('r', '2026-01-01T00:00:00Z')], 500, NOW)).toEqual({
      reason: 'claimed',
    });
  });

  it('blocks during the cooldown and reports when it ends', () => {
    const r = reward({ cooldownDays: 7 });
    expect(purchaseBlock(r, [purchase('r', '2026-12-11T12:00:00.000Z')], 500, NOW)).toEqual({
      reason: 'cooldown',
      availableAt: '2026-12-18T12:00:00.000Z',
    });
  });

  it('allows a purchase once the cooldown has passed', () => {
    const r = reward({ cooldownDays: 7 });
    expect(purchaseBlock(r, [purchase('r', '2026-12-07T12:00:00.000Z')], 500, NOW)).toBeNull();
  });

  it('ignores purchases of other rewards', () => {
    expect(purchaseBlock(reward({ oneTime: true, cooldownDays: 7 }), [purchase('x', '2026-12-14T00:00:00Z')], 50, NOW)).toBeNull();
  });

  it('validates rewards', () => {
    expect(validateReward({ title: ' ', price: 10, cooldownDays: null })).not.toBeNull();
    expect(validateReward({ title: 'A', price: 0, cooldownDays: null })).not.toBeNull();
    expect(validateReward({ title: 'A', price: 1.5, cooldownDays: null })).not.toBeNull();
    expect(validateReward({ title: 'A', price: 10, cooldownDays: 0 })).not.toBeNull();
    expect(validateReward({ title: 'A', price: 10, cooldownDays: 3 })).toBeNull();
  });
});
