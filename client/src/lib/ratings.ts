/** Pure helpers for the Strong buy to Strong sell ratings: labels, bands and the reasons why. */
import type { ItemRatingsQuery, Rating, UnratedReason, WatchReason } from '../gql/graphql';
import { formatPercent } from './format';
import { percentileLabel, reasonDetail, REASONS, sortReasons } from './watchlist';

export type ItemRating = ItemRatingsQuery['itemRatings'][number];

/** Worst to best, as the scale is drawn. */
export const RATING_ORDER: readonly Rating[] = ['STRONG_SELL', 'SELL', 'HOLD', 'BUY', 'STRONG_BUY'];

export const RATINGS: Record<
  Rating,
  { label: string; tone: 'success' | 'danger' | 'muted'; band: string; definition: string }
> = {
  STRONG_BUY: {
    label: 'Strong buy',
    tone: 'success',
    band: '+3 or more',
    definition: 'At least three more reasons to rise than to fall.',
  },
  BUY: {
    label: 'Buy',
    tone: 'success',
    band: '+2',
    definition: 'Two more reasons to rise than to fall.',
  },
  HOLD: {
    label: 'Hold',
    tone: 'muted',
    band: '+1 to −1',
    definition:
      'No reasons, reasons that cancel out, or a lead of only one, which is too little to act on.',
  },
  SELL: {
    label: 'Sell',
    tone: 'danger',
    band: '−2',
    definition: 'Two more reasons to fall than to rise.',
  },
  STRONG_SELL: {
    label: 'Strong sell',
    tone: 'danger',
    band: '−3 or less',
    definition: 'At least three more reasons to fall than to rise.',
  },
};

export const UNRATED: Record<UnratedReason, string> = {
  NOT_TRADED: 'It did not trade in both of the last two weeks, so there is no move to read.',
  THIN_MARKET:
    'Thin market: the week before traded fewer a day than one buy limit, so one player can move the price.',
  SPIKY_TRADES:
    'Spiky trades: a day this week traded at twice its typical price or more, or half or less.',
};

export const formatScore = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** Reasons for and against, as counts. */
export function tally(reasons: readonly WatchReason[]): { up: number; down: number } {
  const up = reasons.filter((r) => REASONS[r].tailwind).length;
  return { up, down: reasons.length - up };
}

/** One sentence on why the score lands in its band. */
export function ratingSummary(
  r: Pick<ItemRating, 'rating' | 'reasons'> & { unrated?: UnratedReason | null },
): string {
  if (r.rating == null) return r.unrated ? UNRATED[r.unrated] : 'Not rated.';
  const { up, down } = tally(r.reasons);
  if (up + down === 0) return 'Nothing points either way.';
  const counts = `${up} ${up === 1 ? 'reason' : 'reasons'} to rise, ${down} to fall`;
  if (r.rating !== 'HOLD') return `${counts}.`;
  return up === down ? `${counts}: they cancel out.` : `${counts}: a lead of one is not enough.`;
}

/** The measurement behind one reason, or null when the label says it all. */
export function ratingEvidence(r: ItemRating, reason: WatchReason): string | null {
  switch (reason) {
    case 'LOW_IN_RANGE':
    case 'HIGH_IN_RANGE':
      return r.relativePosition == null
        ? null
        : `${percentileLabel(r.relativePosition)} percentile of three years`;
    case 'RISING':
    case 'FALLING':
    case 'FADING':
    case 'ALREADY_JUMPED':
      return [
        r.dayChange == null ? null : `${formatPercent(r.dayChange, true)} in 24 hours`,
        r.weekChange == null ? null : `${formatPercent(r.weekChange, true)} in 7 days`,
      ]
        .filter(Boolean)
        .join(', ');
    default:
      return reasonDetail(r, reason, r.seasonDays);
  }
}

export interface RatingLine {
  reason: WatchReason;
  tailwind: boolean;
  label: string;
  evidence: string | null;
}

/** Every reason with its evidence, reasons to rise first. */
export const ratingLines = (r: ItemRating): RatingLine[] =>
  sortReasons(r.reasons).map((reason) => ({
    reason,
    tailwind: REASONS[reason].tailwind,
    label: REASONS[reason].label,
    evidence: ratingEvidence(r, reason),
  }));
