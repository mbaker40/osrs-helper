/** Pure helpers for the Watchlist page: reason labels, details and seasonal windows. */
import type { WatchlistQuery, WatchReason } from '../gql/graphql';
import { formatPercent } from './format';

export type WatchRow = WatchlistQuery['watchlist']['rows'][number];
export type Season = NonNullable<WatchRow['season']>;

export const REASONS: Record<
  WatchReason,
  { label: string; tailwind: boolean; definition: string }
> = {
  LOW_IN_RANGE: {
    label: 'Low in range',
    tailwind: true,
    definition:
      'At or below the 15th percentile of its last three years of Jagex guide prices, once the whole market’s drift is taken out: cheap for itself, not just cheap like everything else.',
  },
  RISING: {
    label: 'Rising',
    tailwind: true,
    definition:
      'Up at least 5% over the last day or week against the week before, and still near its high.',
  },
  SUPPLY_GONE: {
    label: 'Supply gone',
    tailwind: true,
    definition:
      'This week trades at most half a typical day (the year’s median) while the price holds or rises: sellers have left, as after a ban wave.',
  },
  RELATED_RISING: {
    label: 'Related items rising',
    tailwind: true,
    definition:
      'Items it is made from, made into or made alongside (from skill recipes) rose 10% or more this week; it has moved 3% or less.',
  },
  SEASONAL_TAILWIND: {
    label: 'Seasonal tailwind',
    tailwind: true,
    definition:
      'Over the window starting within a week of today, it beat the market in all but at most one of the last 8–10 years, the latest three included, by 5% or more on average.',
  },
  BOTTED_DIP: {
    label: 'Botted dip',
    tailwind: true,
    definition:
      'A source on the researched botted lists, the price falling this week and in the lowest quarter of its range. A ban wave would cut supply; past rebounds came within 1–3 weeks of a wave.',
  },
  HIGH_IN_RANGE: {
    label: 'High in range',
    tailwind: false,
    definition:
      'At or above the 90th percentile of its last three years, once the market’s drift is taken out: much of the rise is in.',
  },
  FALLING: {
    label: 'Falling',
    tailwind: false,
    definition:
      'Down at least 5% over the last day or week against the week before, and still near its low.',
  },
  ALREADY_JUMPED: {
    label: 'Already jumped',
    tailwind: false,
    definition: 'Up 20% or more in a day, or 30% in a week: buying now is chasing the move.',
  },
  FADING: {
    label: 'Fading',
    tailwind: false,
    definition: 'Rose at least 5% but has since given most of it back.',
  },
  VOLUME_GLUT: {
    label: 'Volume glut',
    tailwind: false,
    definition:
      'This week trades at least twice a typical day while the price falls: a flood of supply, often bots.',
  },
  RELATED_FALLING: {
    label: 'Related items falling',
    tailwind: false,
    definition: 'Items linked by a recipe fell 10% or more this week; it has moved 3% or less.',
  },
  SEASONAL_HEADWIND: {
    label: 'Seasonal headwind',
    tailwind: false,
    definition:
      'Over the window starting within a week of today, it trailed the market in all but at most one of the last 8–10 years, the latest three included.',
  },
};

export const REASON_ORDER = Object.keys(REASONS) as WatchReason[];

/** A log move as a percentage change: log(0.75) is −25%. */
export const fromLog = (x: number) => Math.exp(x) - 1;

/** "16 Dec – 6 Jan" for a window starting "12-16" lasting `days`. */
export function seasonSpan(start: string, days: number): string {
  const from = new Date(`2001-${start}T00:00:00Z`);
  const to = new Date(from.getTime() + days * 86_400_000);
  const fmt = (d: Date) =>
    d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return `${fmt(from)} – ${fmt(to)}`;
}

/** "+8.3% vs market, 9 of 10 years". */
export function seasonSummary(s: Omit<Season, 'perYear'>): string {
  return `${formatPercent(fromLog(s.meanExcess), true)} vs market, ${s.agreeing} of ${s.years} years`;
}

/** Ordinal percentile of a 0–1 range position: 0.083 → "8th". */
export function percentileLabel(position: number): string {
  const n = Math.round(position * 100);
  const mod100 = n % 100;
  const suffix =
    mod100 >= 11 && mod100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
  return `${n}${suffix}`;
}

/** One line of evidence for a reason on a row, or null when the label says it all. */
export function reasonDetail(
  row: Pick<WatchRow, 'volumeVsNormal' | 'related'> & {
    season?: Omit<Season, 'perYear'> | null;
  },
  reason: WatchReason,
  seasonDays: number,
): string | null {
  switch (reason) {
    // The range column shows the percentile; these say nothing more.
    case 'LOW_IN_RANGE':
    case 'HIGH_IN_RANGE':
      return null;
    case 'BOTTED_DIP':
      return 'a ban wave would cut supply';
    case 'SUPPLY_GONE':
    case 'VOLUME_GLUT':
      return row.volumeVsNormal == null
        ? null
        : `${row.volumeVsNormal.toFixed(1)}× a typical day's volume`;
    case 'RELATED_RISING':
    case 'RELATED_FALLING':
      return row.related.map((r) => `${r.name} ${formatPercent(r.change, true)}`).join(', ');
    case 'SEASONAL_TAILWIND':
    case 'SEASONAL_HEADWIND':
      return row.season
        ? `${seasonSpan(row.season.start, seasonDays)}: ${seasonSummary(row.season)}`
        : null;
    default:
      return null;
  }
}

/** Reasons in a stable order, tailwinds first. */
export function sortReasons(reasons: readonly WatchReason[]): WatchReason[] {
  return [...reasons].sort((a, b) => REASON_ORDER.indexOf(a) - REASON_ORDER.indexOf(b));
}
