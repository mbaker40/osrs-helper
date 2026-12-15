import { describe, expect, it } from 'vitest';
import { setFigures } from './projectiles';

const item = (name: string, quantity: number, price: number | null) => ({
  item: name,
  quantity,
  price: price == null ? null : { high: price, low: price },
});

describe('setFigures', () => {
  it('works per set, with XP for each item', () => {
    expect(
      setFigures({
        xpPerSet: 150,
        inputs: [item('Adamant dart tip', 10, 185), item('Feather', 10, 3)],
        output: item('Adamant dart', 10, 40),
      }),
    ).toEqual({ xpEach: 15, cost: 1880, value: 400, profit: -1480, profitPerXp: -1480 / 150 });
  });

  it('keeps the cost of something that cannot be sold', () => {
    expect(
      setFigures({
        xpPerSet: 150,
        inputs: [item('Headless arrow', 15, 13), item('Broad arrowheads', 15, 55)],
        output: item('Broad arrows', 15, null),
      }),
    ).toMatchObject({ cost: 1020, value: null, profit: null, profitPerXp: null });
  });
});
