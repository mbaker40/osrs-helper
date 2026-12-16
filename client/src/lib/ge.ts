/**
 * Grand Exchange arithmetic.
 *
 * Tax, from the OSRS Wiki's "Grand Exchange" page, section "Tax"
 * (https://oldschool.runescape.wiki/w/Grand_Exchange#Tax, read 15 Dec 2026): most sales are taxed
 * 2% of the sale price per item (1% from December 2021, 2% since May 2025), rounded down to a
 * whole coin and capped at 5,000,000 coins per item. Rounding down means an item sold for under
 * 50 coins pays nothing. The tax comes out of what the seller receives. A fixed list of items is
 * exempt (bonds, and low-level tools, food, ammunition and teleports).
 */
export const GE_TAX_RATE = 0.02;
export const GE_TAX_CAP = 5_000_000;

/** Exempt items as the wiki lists them, lowercased, in the prices API's spelling. */
export const GE_TAX_EXEMPT: ReadonlySet<string> = new Set([
  'old school bond',
  'energy potion(1)',
  'energy potion(2)',
  'energy potion(3)',
  'energy potion(4)',
  'bronze arrow',
  'bronze dart',
  'iron arrow',
  'iron dart',
  'mind rune',
  'steel arrow',
  'steel dart',
  'bass',
  'bread',
  'cake',
  'cooked chicken',
  'cooked meat',
  'herring',
  'lobster',
  'mackerel',
  'meat pie',
  'pike',
  'salmon',
  'shrimps',
  'tuna',
  'ardougne teleport (tablet)',
  'camelot teleport (tablet)',
  'civitas illa fortis teleport',
  'civitas illa fortis teleport (tablet)',
  'falador teleport (tablet)',
  'games necklace(8)',
  'kourend castle teleport (tablet)',
  'lumbridge teleport (tablet)',
  'ring of dueling(8)',
  'teleport to house (tablet)',
  'varrock teleport (tablet)',
  'chisel',
  'gardening trowel',
  'glassblowing pipe',
  'hammer',
  'needle',
  'pestle and mortar',
  'rake',
  'saw',
  'secateurs',
  'seed dibber',
  'shears',
  'spade',
  'watering can',
]);

export const isTaxExempt = (itemName: string) => GE_TAX_EXEMPT.has(itemName.trim().toLowerCase());

/** Tax on selling one item at `price`. */
export function geTax(price: number, itemName?: string): number {
  if (!(price > 0)) return 0;
  if (itemName && isTaxExempt(itemName)) return 0;
  return Math.min(GE_TAX_CAP, Math.floor(price * GE_TAX_RATE));
}

/**
 * Profit per item from buying at the instant-sell price (low) and selling at the instant-buy
 * price (high), before and after tax on the sale. Null when either price is missing.
 */
export function margins(
  high: number | null | undefined,
  low: number | null | undefined,
  itemName?: string,
): { margin: number; tax: number; afterTax: number } | null {
  if (high == null || low == null) return null;
  const tax = geTax(high, itemName);
  return { margin: high - low, tax, afterTax: high - low - tax };
}

export interface SeriesPoint {
  timestamp: number;
  avgHigh?: number | null;
  avgLow?: number | null;
  highVolume?: number | null;
  lowVolume?: number | null;
}

export interface SeriesSummary {
  /** Highest average instant-buy price in the period, and when. */
  high: { price: number; timestamp: number } | null;
  /** Lowest average instant-sell price in the period, and when. */
  low: { price: number; timestamp: number } | null;
  /** First and last mid price (mean of whichever of avgHigh/avgLow a point has). */
  first: number | null;
  last: number | null;
  /** (last − first) / first, as a fraction. Null with fewer than two priced points. */
  change: number | null;
  /** Items traded in the period (buy and sell volume together). */
  volume: number;
}

export const mid = (p: SeriesPoint): number | null =>
  p.avgHigh != null && p.avgLow != null
    ? (p.avgHigh + p.avgLow) / 2
    : (p.avgHigh ?? p.avgLow ?? null);

export function summarizeSeries(points: readonly SeriesPoint[]): SeriesSummary {
  let high: SeriesSummary['high'] = null;
  let low: SeriesSummary['low'] = null;
  let first: number | null = null;
  let last: number | null = null;
  let priced = 0;
  let volume = 0;
  for (const p of points) {
    if (p.avgHigh != null && (!high || p.avgHigh > high.price)) {
      high = { price: p.avgHigh, timestamp: p.timestamp };
    }
    if (p.avgLow != null && (!low || p.avgLow < low.price)) {
      low = { price: p.avgLow, timestamp: p.timestamp };
    }
    const m = mid(p);
    if (m != null) {
      if (first == null) first = m;
      last = m;
      priced += 1;
    }
    volume += (p.highVolume ?? 0) + (p.lowVolume ?? 0);
  }
  const change = priced >= 2 && first ? (last! - first) / first : null;
  return { high, low, first, last, change, volume };
}

/** "just now", "4 minutes ago", "3 hours ago", "2 days ago". Empty for a missing time. */
export function timeAgo(unixSeconds: number | null | undefined, nowMs: number): string {
  if (unixSeconds == null) return '';
  const s = Math.max(0, Math.floor(nowMs / 1000 - unixSeconds));
  if (s < 60) return 'just now';
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (s < 3600) return plural(Math.floor(s / 60), 'minute');
  if (s < 86_400) return plural(Math.floor(s / 3600), 'hour');
  return plural(Math.floor(s / 86_400), 'day');
}
