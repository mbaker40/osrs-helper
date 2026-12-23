import { useMemo, useRef, type KeyboardEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { Button, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { itemPath } from '../app/navigation';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  PageHeader,
  Panel,
  SearchIcon,
  type DataTableColumn,
} from '../components';
import type { ItemSearchQuery as ItemSearchResult } from '../gql/graphql';
import { ItemSearchQuery } from '../graphql/ge';
import { clearRecentItems, useActiveProfile } from '../state/store';
import { ratingColumn, useItemRatings } from './ratingShared';
import classes from './GePage.module.css';
import shared from './pages.module.css';

type Result = ItemSearchResult['itemSearch'][number];
const MIN_QUERY = 2;
const LIMIT = 25;

const baseColumns: DataTableColumn<Result>[] = [
  { id: 'name', header: 'Item', accessor: (r) => r.name },
  {
    id: 'members',
    header: 'Access',
    render: (r) => (
      <span className={classes.members}>{r.members ? 'Members' : 'Free-to-play'}</span>
    ),
  },
  {
    id: 'high',
    header: 'Buy (gp)',
    numeric: true,
    render: (r) => <Gp value={r.latest?.high} />,
  },
  {
    id: 'low',
    header: 'Sell (gp)',
    numeric: true,
    render: (r) => <Gp value={r.latest?.low} />,
  },
];

export function GePage() {
  const profile = useActiveProfile();
  const navigate = useNavigate();
  // The query lives in the URL so Back from an item returns to the same results.
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [debounced] = useDebouncedValue(query.trim(), 250);
  const active = debounced.length >= MIN_QUERY;
  const q = useQuery(ItemSearchQuery, {
    variables: { query: debounced, limit: LIMIT },
    skip: !active,
  });
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);

  // While a new query loads, the previous results stay on screen instead of flashing a skeleton.
  const items = active ? (q.data ?? q.previousData)?.itemSearch : undefined;
  const ratings = useItemRatings(useMemo(() => (items ?? []).map((r) => r.id), [items]));
  const columns = useMemo(
    () => [...baseColumns, ratingColumn<Result>(ratings, (r) => r.id)],
    [ratings],
  );
  const links = () => [...(results.current?.querySelectorAll<HTMLAnchorElement>('tbody a') ?? [])];

  const onInputKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      const first = links()[0];
      if (first) {
        e.preventDefault();
        first.focus();
      }
    } else if (e.key === 'Enter' && items?.[0] && query.trim() === debounced) {
      void navigate(itemPath(items[0].id));
    }
  };
  const onResultsKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
    const all = links();
    const i = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && i === 0) input.current?.focus();
    else if (e.key === 'Home') all[0]?.focus();
    else if (e.key === 'End') all[all.length - 1]?.focus();
    else all[Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))]?.focus();
  };

  const recent = profile.recentItems ?? [];
  return (
    <>
      <PageHeader
        title="Item prices"
        description="Search any Grand Exchange item for its latest prices, margin and price history."
      />
      <div className={shared.stack}>
        <Panel title="Find an item" emphasis>
          <TextInput
            ref={input}
            className={classes.search}
            label="Item name"
            description="Type at least two letters. Down arrow moves into the results; Enter opens the first."
            placeholder="e.g. Abyssal whip"
            leftSection={<SearchIcon />}
            autoComplete="off"
            spellCheck={false}
            autoFocus
            value={query}
            onChange={(e) => {
              const v = e.currentTarget.value;
              setParams(v ? { q: v } : {}, { replace: true });
            }}
            onKeyDown={onInputKey}
            aria-controls="ge-results"
          />
          <div
            id="ge-results"
            ref={results}
            onKeyDown={onResultsKey}
            style={{ marginTop: active ? 'var(--space-16)' : undefined }}
          >
            {!active ? null : q.error && !items ? (
              <ErrorState
                headingLevel={3}
                title="Search didn’t load"
                error={describeLoadError(q.error)}
                onRetry={() => void q.refetch()}
                retrying={q.loading}
              />
            ) : (
              <>
                <DataTable
                  caption={`Items matching ${debounced}`}
                  columns={columns}
                  rows={items ?? []}
                  rowKey={(r) => r.id}
                  rowHref={(r) => itemPath(r.id)}
                  loading={!items}
                  skeletonRows={6}
                  minWidth={720}
                  empty={
                    <EmptyState
                      headingLevel={3}
                      title={`No item matches “${debounced}”`}
                      description="Only items tradeable on the Grand Exchange are listed. Check the spelling or try part of the name."
                    />
                  }
                />
                {items && (
                  <p className={`${shared.small} ${classes.hint}`} role="status">
                    {items.length === 0
                      ? 'No results'
                      : items.length >= LIMIT
                        ? `First ${LIMIT} matches; type more to narrow it down.`
                        : `${items.length} ${items.length === 1 ? 'match' : 'matches'}`}
                    {items.length > 0 &&
                      ' · Buy = latest instant-buy price, Sell = latest instant-sell price.'}
                  </p>
                )}
              </>
            )}
          </div>
        </Panel>

        <div className={shared.columns}>
          <Panel
            title="Recently viewed"
            actions={
              recent.length > 0 ? (
                <Button onClick={() => clearRecentItems()}>Clear</Button>
              ) : undefined
            }
          >
            {recent.length === 0 ? (
              <p className={shared.note}>
                Items you open are listed here, newest first, per profile.
              </p>
            ) : (
              <ol className={shared.list}>
                {recent.map((r) => (
                  <li key={r.id} className={shared.listRow}>
                    <Link to={itemPath(r.id)} className={shared.rowLink}>
                      {r.name}
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel title="Dashboards">
            <p className={shared.note}>
              Dashboards are coming here: watchlists, biggest movers and flipping margins. Nothing
              is shown yet.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
