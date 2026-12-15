import { describe, expect, it } from 'vitest';
import { bestServant, cheapestWay, plankCosts, runeCost, servantCosts } from './planks';

const RUNES = [
  { item: 'Astral rune', quantity: 2, price: { high: 100 } },
  { item: 'Nature rune', quantity: 1, price: { high: 90 } },
  { item: 'Earth rune', quantity: 15, price: { high: 4 } },
];
const OAK = {
  name: 'Oak plank',
  sawmillFee: 250,
  plankMakeFee: 175,
  price: { high: 500, low: 450 },
  logPrice: { high: 60 },
};

describe('rune cost', () => {
  it('adds up one cast, without earth runes when a staff supplies them', () => {
    expect(runeCost(RUNES, false)).toBe(350);
    expect(runeCost(RUNES, true)).toBe(290);
  });
  it('is unknown when a rune that is needed has no price', () => {
    const noEarth = RUNES.map((r) => (r.item === 'Earth rune' ? { ...r, price: null } : r));
    expect(runeCost(noEarth, false)).toBeNull();
    expect(runeCost(noEarth, true)).toBe(290);
  });
});

describe('plank costs', () => {
  it('compares log plus fee with buying, and takes the GE tax off a sale', () => {
    // Sold at 450: 9 gp of tax (2%).
    expect(plankCosts(OAK, 290)).toEqual({
      cost: { buy: 500, sawmill: 310, plankMake: 525 },
      saving: { sawmill: 190, plankMake: -25 },
      profit: { sawmill: 131, plankMake: -84 },
    });
  });
  it('gives no partial sums when a price is missing', () => {
    expect(plankCosts({ ...OAK, logPrice: null }, 290)).toEqual({
      cost: { buy: 500, sawmill: null, plankMake: null },
      saving: { sawmill: null, plankMake: null },
      profit: { sawmill: null, plankMake: null },
    });
    expect(plankCosts(OAK, null).cost.plankMake).toBeNull();
  });
  it('picks the cheapest of the ways allowed, and none while one is unpriced', () => {
    const cost = { buy: 500, sawmill: 310, plankMake: 300 };
    expect(cheapestWay(cost, ['buy', 'sawmill', 'plankMake'])).toBe('plankMake');
    expect(cheapestWay(cost, ['buy', 'sawmill'])).toBe('sawmill');
    expect(cheapestWay({ ...cost, buy: null }, ['buy', 'sawmill'])).toBeNull();
  });
});

describe('servants', () => {
  const butler = { level: 40, wage: 5000, capacity: 20 };
  const demon = { level: 50, wage: 10_000, capacity: 26 };
  it('picks the best one for the level, and none when it is unknown', () => {
    expect(bestServant([butler, demon], 49)).toBe(butler);
    expect(bestServant([butler, demon], 99)).toBe(demon);
    expect(bestServant([butler, demon], 30)).toBeNull();
    expect(bestServant([butler, demon], null)).toBeNull();
  });
  it('shares the wage over its trips and a full load', () => {
    expect(servantCosts(butler, 8)).toEqual({ perTrip: 625, perItem: 31.25 });
  });
});
