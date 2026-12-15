import { describe, expect, it } from 'vitest';
import { fullWay, stepMaterials, waysToMake, type BowStep } from './bows';

const item = (name: string, price: number | null, quantity = 1) => ({
  item: name,
  quantity,
  price: price == null ? null : { high: price, low: price },
});
const YEW: BowStep[] = [
  { kind: 'cut', xp: 75, inputs: [item('Yew logs', 90)], output: item('Yew longbow (u)', 240) },
  {
    kind: 'string',
    xp: 75,
    inputs: [item('Yew longbow (u)', 240), item('Bow string', 103)],
    output: item('Yew longbow', 590),
  },
];
const SHIELD: BowStep[] = [
  { kind: 'cut', xp: 150, inputs: [item('Yew logs', 90, 2)], output: item('Yew shield', 100) },
];

describe('waysToMake', () => {
  it('values cutting, stringing and both', () => {
    const ways = waysToMake(YEW);
    expect(ways.cut).toMatchObject({ xp: 75, cost: 90, value: 236, profit: 146 });
    expect(ways.string).toMatchObject({ xp: 75, cost: 343, value: 579, profit: 236 });
    // The unstrung bow is made, not bought.
    expect(ways.all).toMatchObject({ xp: 150, cost: 193, value: 579, profit: 386 });
    expect(ways.all!.inputs.map((i) => i.item)).toEqual(['Yew logs', 'Bow string']);
    expect(ways.limbs).toBeUndefined();
  });

  it('has one way for a shield', () => {
    const ways = waysToMake(SHIELD);
    expect(Object.keys(ways)).toEqual(['cut']);
    expect(fullWay(ways)).toMatchObject({ cost: 180, profit: -82 });
  });

  it('leaves figures null when a price is missing', () => {
    const [cut, string] = YEW;
    const ways = waysToMake([{ ...cut!, output: item('Yew longbow (u)', null) }, string!]);
    expect(ways.cut).toMatchObject({ cost: 90, value: null, profit: null });
    expect(ways.all!.profit).toBe(386);
  });
});

describe('stepMaterials', () => {
  it('leaves out what an earlier step made', () => {
    expect(stepMaterials(YEW, 'string')!.map((i) => i.item)).toEqual(['Bow string']);
    expect(stepMaterials(SHIELD, 'string')).toBeNull();
  });
});
