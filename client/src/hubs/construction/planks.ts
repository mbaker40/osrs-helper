/** What each way of getting a plank costs, and servants. Pure: no React, no store. */
import { geTax } from '../../lib/ge';

type Price = { high?: number | null; low?: number | null } | null | undefined;

export interface PlankLike {
  name: string;
  sawmillFee: number;
  plankMakeFee: number;
  price?: Price;
  logPrice?: Price;
}
export interface RuneLike {
  item: string;
  quantity: number;
  price?: Price;
}

/** The rune an earth staff replaces. */
const EARTH_RUNE = 'Earth rune';

/** Runes for one cast at the latest buy price. Null when any of them has no price. */
export function runeCost(runes: readonly RuneLike[], earthStaff: boolean): number | null {
  let total = 0;
  for (const r of runes) {
    if (earthStaff && r.item === EARTH_RUNE) continue;
    if (r.price?.high == null) return null;
    total += r.quantity * r.price.high;
  }
  return total;
}

export type PlankWay = 'buy' | 'sawmill' | 'plankMake';
export const WAY_LABEL: Record<PlankWay, string> = {
  buy: 'Buy the plank',
  sawmill: 'Sawmill',
  plankMake: 'Plank Make',
};

export interface PlankCosts {
  /** Coins for one plank each way. Null when a price is missing. */
  cost: Record<PlankWay, number | null>;
  /** Buying the plank minus making it: positive when making it is cheaper. */
  saving: Record<'sawmill' | 'plankMake', number | null>;
  /** Selling the plank after tax, minus making it. */
  profit: Record<'sawmill' | 'plankMake', number | null>;
}

const minus = (a: number | null, b: number | null) => (a == null || b == null ? null : a - b);

export function plankCosts(plank: PlankLike, runes: number | null): PlankCosts {
  const buy = plank.price?.high ?? null;
  const log = plank.logPrice?.high ?? null;
  const sell = plank.price?.low ?? null;
  const received = sell == null ? null : sell - geTax(sell, plank.name);
  const sawmill = log == null ? null : log + plank.sawmillFee;
  const plankMake = log == null || runes == null ? null : log + plank.plankMakeFee + runes;
  return {
    cost: { buy, sawmill, plankMake },
    saving: { sawmill: minus(buy, sawmill), plankMake: minus(buy, plankMake) },
    profit: { sawmill: minus(received, sawmill), plankMake: minus(received, plankMake) },
  };
}

/**
 * The cheapest way among `ways`. Null when any of them has no cost: the missing one could be
 * the cheapest.
 */
export function cheapestWay(
  cost: Record<PlankWay, number | null>,
  ways: readonly PlankWay[],
): PlankWay | null {
  let best: PlankWay | null = null;
  for (const way of ways) {
    const mine = cost[way];
    if (mine == null) return null;
    if (best == null || mine < cost[best]!) best = way;
  }
  return best;
}

export interface ServantLike {
  level: number;
  wage: number;
  capacity: number;
}

/** The best servant the player can hire. Null when none, or the level is unknown. */
export function bestServant<T extends ServantLike>(
  servants: readonly T[],
  level: number | null,
): T | null {
  if (level == null) return null;
  return servants.reduce<T | null>(
    (best, s) => (s.level <= level && (!best || s.level > best.level) ? s : best),
    null,
  );
}

/** The wage shared over the trips it pays for, and over a full load on each. */
export function servantCosts(
  s: ServantLike,
  tripsPerPayment: number,
): { perTrip: number; perItem: number } {
  const perTrip = s.wage / tripsPerPayment;
  return { perTrip, perItem: perTrip / s.capacity };
}
