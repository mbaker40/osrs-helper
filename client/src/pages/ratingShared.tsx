/** The Strong buy to Strong sell rating, shared by every Grand Exchange page. */
import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { Skeleton } from '@mantine/core';
import { describeLoadError, ErrorState, Panel, type DataTableColumn } from '../components';
import type { Rating } from '../gql/graphql';
import { ItemRatingsQuery } from '../graphql/ge';
import {
  formatScore,
  RATING_ORDER,
  ratingLines,
  RATINGS,
  ratingSummary,
  type ItemRating,
} from '../lib/ratings';
import { REASONS } from '../lib/watchlist';
import bw from './BotWatchPage.module.css';
import pj from './PriceJumpsPage.module.css';
import classes from './ratingShared.module.css';
import shared from './pages.module.css';

const POLL_MS = 5 * 60_000;

export interface ItemRatings {
  byId: ReadonlyMap<number, ItemRating>;
  loading: boolean;
  error: { message: string } | undefined;
  refetch: () => void;
}

/** Ratings for the items on screen. The server rates the whole market once and shares it. */
export function useItemRatings(itemIds: readonly number[]): ItemRatings {
  const q = useQuery(ItemRatingsQuery, {
    variables: { itemIds: [...itemIds] },
    skip: itemIds.length === 0,
    pollInterval: POLL_MS,
    skipPollAttempt: () => document.visibilityState !== 'visible',
  });
  // While a new list loads, items already rated keep their rating.
  const list = (q.data ?? q.previousData)?.itemRatings;
  const byId = useMemo(() => new Map((list ?? []).map((r) => [r.itemId, r])), [list]);
  const { loading, error, refetch } = q;
  return useMemo(
    () => ({ byId, loading, error, refetch: () => void refetch() }),
    [byId, loading, error, refetch],
  );
}

export function RatingTag({ rating }: { rating: Rating | null | undefined }) {
  if (!rating)
    return (
      <span className={`${pj.tag} ${classes.tag}`} data-tone="muted">
        Not rated
      </span>
    );
  const r = RATINGS[rating];
  return (
    <span className={`${pj.tag} ${classes.tag}`} data-tone={r.tone} title={r.definition}>
      {r.label}
    </span>
  );
}

function ReasonLines({ rating }: { rating: ItemRating }) {
  return (
    <>
      {ratingLines(rating).map((l) => (
        <span key={l.reason} title={REASONS[l.reason].definition}>
          <span className={pj.tag} data-tone={l.tailwind ? 'success' : 'danger'}>
            {l.tailwind ? '+' : '−'} {l.label}
          </span>
          {l.evidence && ` ${l.evidence}`}
        </span>
      ))}
    </>
  );
}

/** A table cell: the rating, then each reason with its measurement. */
export function RatingCell({ ratings, itemId }: { ratings: ItemRatings; itemId: number }) {
  const r = ratings.byId.get(itemId);
  if (!r) {
    if (ratings.error) return <span className={shared.small}>Didn’t load</span>;
    return ratings.loading ? (
      <span className={shared.small}>Loading…</span>
    ) : (
      <span aria-label="Not known">—</span>
    );
  }
  return (
    <span className={classes.cell}>
      <RatingTag rating={r.rating} />
      {r.reasons.length > 0 ? <ReasonLines rating={r} /> : <span>{ratingSummary(r)}</span>}
    </span>
  );
}

/** The rating column, sorted by score; unrated items sort last. */
export function ratingColumn<Row>(
  ratings: ItemRatings,
  itemId: (row: Row) => number,
): DataTableColumn<Row> {
  return {
    id: 'rating',
    header: 'Rating and why',
    sortable: true,
    accessor: (row) => {
      const r = ratings.byId.get(itemId(row));
      return r?.rating ? r.score : null;
    },
    render: (row) => <RatingCell ratings={ratings} itemId={itemId(row)} />,
  };
}

/** What the bands mean. */
export function RatingKey() {
  return (
    <>
      <dl className={bw.definitions}>
        {[...RATING_ORDER].reverse().map((k) => (
          <div key={k}>
            <dt>
              <RatingTag rating={k} /> · <span className={shared.small}>{RATINGS[k].band}</span>
            </dt>
            <dd>{RATINGS[k].definition}</dd>
          </div>
        ))}
        <div>
          <dt>
            <RatingTag rating={null} />
          </dt>
          <dd>
            The price is not steady enough to read: a thin market, spiky trades, or no trades in one
            of the last two weeks.
          </dd>
        </div>
      </dl>
      <p className={shared.small} style={{ marginTop: 'var(--space-12)' }}>
        The rating is the Watchlist score: reasons to rise minus reasons to fall, one each. It is
        the same on every Grand Exchange page and refreshes every 5 minutes. Items outside the 500
        most traded have no three-year range, usual volume or seasonal windows, so fewer reasons can
        count. It has not been tested against past prices: a summary of the evidence, not a
        forecast.
      </p>
    </>
  );
}

function Scale({ rating }: { rating: Rating }) {
  return (
    <ol className={classes.scale} aria-label="Rating scale">
      {RATING_ORDER.map((k) => (
        <li
          key={k}
          data-tone={RATINGS[k].tone}
          data-on={k === rating || undefined}
          aria-current={k === rating ? 'true' : undefined}
        >
          {RATINGS[k].label}
        </li>
      ))}
    </ol>
  );
}

/** The item page's panel: the scale, the reasons and how the bands work. */
export function RatingPanel({ itemId }: { itemId: number }) {
  const ids = useMemo(() => [itemId], [itemId]);
  const ratings = useItemRatings(ids);
  const r = ratings.byId.get(itemId);
  let body;
  if (r) {
    body = (
      <div className={classes.panel}>
        {r.rating ? <Scale rating={r.rating} /> : <RatingTag rating={null} />}
        <p>
          {ratingSummary(r)}
          {r.rating && ` Score ${formatScore(r.score)}.`}
        </p>
        {r.reasons.length > 0 && (
          <dl className={bw.definitions}>
            {ratingLines(r).map((l) => (
              <div key={l.reason}>
                <dt>
                  <span className={pj.tag} data-tone={l.tailwind ? 'success' : 'danger'}>
                    {l.tailwind ? '+' : '−'} {l.label}
                  </span>
                  {l.evidence && <span className={shared.small}> · {l.evidence}</span>}
                </dt>
                <dd>{REASONS[l.reason].definition}</dd>
              </div>
            ))}
          </dl>
        )}
        {r.rating && !r.hasRange && (
          <p className={shared.small}>
            Limited data: there is no three-year range for this item, so fewer reasons can count.
          </p>
        )}
        <details>
          <summary className={classes.summary}>How ratings work</summary>
          <RatingKey />
        </details>
      </div>
    );
  } else if (ratings.error) {
    body = (
      <ErrorState
        headingLevel={3}
        title="The rating didn’t load"
        error={describeLoadError(ratings.error)}
        onRetry={ratings.refetch}
        retrying={ratings.loading}
      />
    );
  } else {
    body = (
      <div aria-busy="true" aria-label="Loading rating">
        <Skeleton height={96} />
      </div>
    );
  }
  return <Panel title="Rating">{body}</Panel>;
}
