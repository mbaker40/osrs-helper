/** The cheapest way to get each leather, and profit per item. Pure: no React, no store. */
import { minus, received } from './money';

type Buy = { high?: number | null } | null | undefined;

export interface HideLike {
  hide: string;
  price?: Buy;
  fees: readonly { groupId: string; coinsLow: number; coinsHigh: number }[];
  spell: boolean;
}
export interface LeatherLike {
  id: string;
  price?: Buy;
  hides: readonly HideLike[];
}

/** `buy` is the leather itself; `tan` is the cheapest tanner; `spell` is Tan Leather. */
export type LeatherWay = 'buy' | 'tan' | 'spell';

export interface HideCosts {
  /** Coins for one leather each way. Null when the way does not apply or a price is missing. */
  cost: Record<LeatherWay, number | null>;
  /** The tanner group behind `tan`. */
  tannerId: string | null;
  /** Hide and fee per tanner group: with every diary tier done, and with none. */
  byTanner: Record<string, { low: number; high: number } | null>;
}

/**
 * One leather from one hide. `hide` is null for a hide that is used as it is. The cheapest
 * tanner is judged on the price without diaries. `runesPerHide` assumes full casts.
 */
export function hideCosts(
  leather: LeatherLike,
  hide: HideLike | null,
  runesPerHide: number | null,
): HideCosts {
  const hidePrice = hide?.price?.high ?? null;
  const fee = hide?.fees.reduce<HideLike['fees'][number] | null>(
    (a, f) => (a == null || f.coinsHigh < a.coinsHigh ? f : a),
    null,
  );
  return {
    cost: {
      buy: leather.price?.high ?? null,
      tan: hidePrice == null || !fee ? null : hidePrice + fee.coinsHigh,
      spell:
        hidePrice == null || !hide?.spell || runesPerHide == null ? null : hidePrice + runesPerHide,
    },
    tannerId: fee?.groupId ?? null,
    byTanner: Object.fromEntries(
      (hide?.fees ?? []).map((f) => [
        f.groupId,
        hidePrice == null ? null : { low: hidePrice + f.coinsLow, high: hidePrice + f.coinsHigh },
      ]),
    ),
  };
}

export function cheapest(cost: HideCosts['cost'], ways: readonly LeatherWay[]): LeatherWay | null {
  let top: LeatherWay | null = null;
  for (const w of ways) if (cost[w] != null && (top == null || cost[w] < cost[top]!)) top = w;
  return top;
}

/** The lowest cost of one leather over its hides and the given ways. Null when none is priced. */
export function leatherCost(
  leather: LeatherLike,
  runesPerHide: number | null,
  ways: readonly LeatherWay[],
): number | null {
  const hides = leather.hides.length ? leather.hides : [null];
  const costs = hides.flatMap((h) => {
    const { cost } = hideCosts(leather, h, runesPerHide);
    return ways.flatMap((w) => (cost[w] == null ? [] : [cost[w]]));
  });
  return costs.length ? Math.min(...costs) : null;
}

export interface HideItemMoney {
  cost: number | null;
  value: number | null;
  profit: number | null;
}
export function hideItemMoney(
  item: {
    name: string;
    leatherQuantity: number;
    otherCost?: number | null;
    price?: { low?: number | null } | null;
  },
  perLeather: number | null,
): HideItemMoney {
  const cost =
    perLeather == null || item.otherCost == null
      ? null
      : perLeather * item.leatherQuantity + item.otherCost;
  const value = received(item.price, item.name);
  return { cost, value, profit: minus(value, cost) };
}
