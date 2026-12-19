/** Pure helpers for the Price jumps page: labels, binning and grouping. */
import type {
  JumpCause,
  JumpDirection,
  JumpSignal,
  JumpState,
  PriceJumpsQuery,
} from '../gql/graphql';
import { margins } from './ge';

export type JumpRow = PriceJumpsQuery['priceJumps']['rows'][number];

/** Tone picks a token colour; every tag also carries its name, so colour is never alone. */
export type Tone = 'success' | 'danger' | 'info' | 'warning' | 'muted';

export const CAUSES: Record<
  JumpCause,
  { label: string; tone: Tone; direction: JumpDirection | null; definition: string }
> = {
  DEMAND_SURGE: {
    label: 'Demand surge',
    tone: 'success',
    direction: 'UP',
    definition:
      'Up on at least 1.5× the usual volume: more people are buying. Usually a game update, an event or a new use; sometimes a guide or a streamer. Moves like this tend to hold while the reason lasts.',
  },
  SUPPLY_CUT: {
    label: 'Supply cut',
    tone: 'info',
    direction: 'UP',
    definition:
      'Up on at most two thirds of the usual volume: fewer sellers. The pattern after a ban wave removes the bots supplying it; past rebounds faded in 2–8 weeks as bots returned. Check Botted source and After ban wave.',
  },
  DUMP: {
    label: 'Dump',
    tone: 'danger',
    direction: 'DOWN',
    definition:
      'Down on at least 1.5× the usual volume: heavy selling. A bot glut, a big holder selling out, or an update that cut its use.',
  },
  BUYERS_GONE: {
    label: 'Buyers gone',
    tone: 'info',
    direction: 'DOWN',
    definition:
      'Down on at most two thirds of the usual volume: buyers stepped away, often after a better item or method arrived.',
  },
  THIN_MARKET: {
    label: 'Thin market',
    tone: 'warning',
    direction: null,
    definition:
      'The week before traded fewer a day than one player may buy in four hours: one buyer or seller can move the price, so volume says little. Treat as possible merching; it often snaps back.',
  },
  REPRICED: {
    label: 'Re-priced',
    tone: 'muted',
    direction: null,
    definition:
      'Volume about as usual: the market settled on a new price without a rush. Look at the dated events and items moving together for the reason.',
  },
};

export const SIGNALS: Record<JumpSignal, { label: string; definition: string }> = {
  VOLUME_SURGE: {
    label: 'Volume surge',
    definition: 'Units a day are at least 1.5× the week before’s.',
  },
  VOLUME_DRY: {
    label: 'Volume dry',
    definition: 'Units a day are at most two thirds of the week before’s.',
  },
  THIN_MARKET: {
    label: 'Thin market',
    definition:
      'The week before traded fewer a day than the buy limit (or under 25 a day without one).',
  },
  WIDE_SPREAD: {
    label: 'Wide spread',
    definition:
      'The latest instant buy is at least 5% above the latest instant sell: the market has not settled yet.',
  },
  SPIKY_TRADES: {
    label: 'Spiky trades',
    definition:
      'An hour (or day) in the window traded at twice its typical price or more, or half or less: a few extreme offers, the mark of merching or mistakes. The typical price is a median, so spikes are flagged rather than counted as the move.',
  },
  BOTTED_SOURCE: {
    label: 'Botted source',
    definition:
      'An NPC or activity on the researched botted list gives it (the same list as the Bot watch).',
  },
  SOURCE_MOVE: {
    label: 'Source moving',
    definition:
      'At least two items from the same NPC or activity, and a quarter of its traded ones, moved the same way: the change is at the source, not the item.',
  },
  AFTER_BAN_WAVE: {
    label: 'After ban wave',
    definition: 'The move started within 14 days after a researched ban wave.',
  },
  AFTER_UPDATE: {
    label: 'After update',
    definition:
      'The move started on the day of a Jagex Game Updates post or the day after. Timing only: read the post to see whether it touches the item.',
  },
};

export const STATES: Record<JumpState, { label: string; definition: string }> = {
  BUILDING: {
    label: 'Building',
    definition: 'The latest price is at or past the best hour (or day) so far.',
  },
  HOLDING: {
    label: 'Holding',
    definition: 'The latest price keeps at least 60% of the move to the peak.',
  },
  REVERTING: {
    label: 'Reverting',
    definition: 'The latest price has given back more than 40% of the move.',
  },
};

/** The causes a direction can show, in legend order. */
export const causesFor = (direction: JumpDirection): JumpCause[] =>
  (Object.keys(CAUSES) as JumpCause[]).filter(
    (c) => CAUSES[c].direction == null || CAUSES[c].direction === direction,
  );

export interface OnsetBin {
  /** Bucket start (unix seconds); null for the "earlier" bin. */
  start: number | null;
  total: number;
  counts: Partial<Record<JumpCause, number>>;
}

/**
 * How many moves started in each timeline bucket, by cause. Moves already under way when the
 * timeline starts go in a leading "earlier" bin, present only when there are some.
 */
export function onsetBins(buckets: readonly number[], rows: readonly JumpRow[]): OnsetBin[] {
  const earlier: OnsetBin = { start: null, total: 0, counts: {} };
  const bins: OnsetBin[] = buckets.map((start) => ({ start, total: 0, counts: {} }));
  const index = new Map(buckets.map((b, i) => [b, i]));
  for (const r of rows) {
    if (r.startedAt == null) continue;
    const bin = r.startedBefore ? earlier : bins[index.get(r.startedAt) ?? -1];
    if (!bin) continue;
    bin.total += 1;
    bin.counts[r.cause] = (bin.counts[r.cause] ?? 0) + 1;
  }
  return earlier.total ? [earlier, ...bins] : bins;
}

export interface SourceGroup {
  kind: 'NPC' | 'ACTIVITY';
  id: string;
  name: string;
  moved: number;
  traded: number;
  /** Items on this page and the other movers the server named, biggest move first. */
  items: { itemId: number; name: string; change: number }[];
}

/** Rows that share a moving source, one group per source, most items moved first. */
export function sourceGroups(rows: readonly JumpRow[]): SourceGroup[] {
  const groups = new Map<string, SourceGroup>();
  for (const r of rows) {
    const m = r.sourceMove;
    if (!m) continue;
    const key = `${m.source.kind}:${m.source.id}`;
    const g = groups.get(key) ?? {
      kind: m.source.kind,
      id: m.source.id,
      name: m.source.name,
      moved: m.moved,
      traded: m.traded,
      items: [],
    };
    for (const it of [{ itemId: r.itemId, name: r.name, change: r.change }, ...m.movers])
      if (!g.items.some((x) => x.itemId === it.itemId)) g.items.push(it);
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, items: g.items.sort((a, b) => Math.abs(b.change) - Math.abs(a.change)) }))
    .sort((a, b) => b.moved - a.moved || b.moved / b.traded - a.moved / a.traded);
}

/** Flip numbers from the latest instant prices: margin after tax, and over one buy limit. */
export function flip(r: Pick<JumpRow, 'latestHigh' | 'latestLow' | 'name' | 'limit'>) {
  const m = margins(r.latestHigh, r.latestLow, r.name);
  if (!m) return null;
  return { afterTax: m.afterTax, perLimit: r.limit != null ? m.afterTax * r.limit : null };
}

/** Bucket start as "14:00" for hours or "15 Dec" for days, in the viewer's time zone. */
export function bucketLabel(start: number, bucketSeconds: number): string {
  const d = new Date(start * 1000);
  return bucketSeconds < 86_400
    ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
