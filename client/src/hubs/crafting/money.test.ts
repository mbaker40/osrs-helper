import { describe, expect, it } from 'vitest';
import { best, minus, received } from './money';

describe('crafting sums', () => {
  it('takes the 2% tax off a sale, except on exempt items', () => {
    expect(received({ low: 1000 }, 'Sapphire ring')).toBe(980);
    expect(received({ low: 1000 }, 'Ring of dueling(8)')).toBe(1000);
    expect(received(null, 'Sapphire ring')).toBeNull();
  });
  it('is unknown when either side is', () => {
    expect(minus(5, 3)).toBe(2);
    expect(minus(null, 3)).toBeNull();
    expect(minus(5, undefined)).toBeNull();
  });
  it('picks the best row the level allows and ignores unknown figures', () => {
    const rows = [
      { level: 1, v: 5 },
      { level: 10, v: null },
      { level: 20, v: 9 },
    ];
    expect(best(rows, 15, (r) => r.v)?.level).toBe(1);
    expect(best(rows, 20, (r) => r.v)?.level).toBe(20);
    expect(best(rows, null, (r) => r.v)).toBeNull();
  });
});
