/** Pure sums and filters behind the High alchemy tab. */

export interface AlchItem {
  members: boolean;
  limit?: number | null;
  highAlch: number;
  buyPrice?: number | null;
  buyTime?: number | null;
  volume?: number | null;
}

/** Coins of runes for one cast; with a fire staff the fire runes are free. Null without a price. */
export function runeCost(
  runes: readonly { item: string; quantity: number; price?: { high?: number | null } | null }[],
  fireStaff: boolean,
): number | null {
  let total = 0;
  for (const r of runes) {
    if (fireStaff && r.item === 'Fire rune') continue;
    if (r.price?.high == null) return null;
    total += r.quantity * r.price.high;
  }
  // No runes at all means the spell was never synced, not that it is free.
  return runes.length === 0 ? null : total;
}

/** What one cast makes: alchemy value less the item and the runes. */
export function profitPerCast(item: AlchItem, runes: number | null): number | null {
  return item.buyPrice == null || runes == null ? null : item.highAlch - item.buyPrice - runes;
}

/** Profit on a whole buy limit. Null when the limit is not known. */
export function profitPerLimit(item: AlchItem, runes: number | null): number | null {
  const each = profitPerCast(item, runes);
  return each == null || item.limit == null ? null : each * item.limit;
}

/** A buy price older than this is marked old. */
export const OLD_AFTER_SECONDS = 24 * 60 * 60;
const LIMIT_HOURS = 4;

export type PriceCheck = 'recent' | 'old' | 'thin' | 'unknown';

/**
 * How far to trust the buy price. "old": no purchase in a day (or no time for it). "thin": fewer
 * traded in the last hour than an hour's share of the 4-hour buy limit, or than an hour of casts
 * when that is less, or when there is no known limit. "unknown": no price, or no hourly volumes.
 */
export function priceCheck(item: AlchItem, castsPerHour: number, nowMs: number): PriceCheck {
  if (item.buyPrice == null) return 'unknown';
  if (item.buyTime == null || nowMs / 1000 - item.buyTime > OLD_AFTER_SECONDS) return 'old';
  if (item.volume == null) return 'unknown';
  const wanted = Math.min(castsPerHour, item.limit == null ? Infinity : item.limit / LIMIT_HOURS);
  return item.volume < wanted ? 'thin' : 'recent';
}

export interface AlchFilter {
  members: 'all' | 'free' | 'members';
  minLimit: number | null;
  maxPrice: number | null;
}

/** An item without a known limit or price cannot pass a filter on it. */
export function filterAlch<T extends AlchItem>(items: readonly T[], f: AlchFilter): T[] {
  return items.filter(
    (i) =>
      (f.members === 'all' || i.members === (f.members === 'members')) &&
      (f.minLimit == null || (i.limit != null && i.limit >= f.minLimit)) &&
      (f.maxPrice == null || (i.buyPrice != null && i.buyPrice <= f.maxPrice)),
  );
}
