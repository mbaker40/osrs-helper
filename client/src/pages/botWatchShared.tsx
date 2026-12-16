/** Pieces shared by the Bot watch list and its NPC or activity detail page. */
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { ActionIcon, TextInput, Tooltip } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { botSourcePath } from '../app/navigation';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  InfoIcon,
  SearchIcon,
  StarIcon,
  WarningIcon,
  WikiLink,
} from '../components';
import type {
  BotEvidenceFieldsFragment,
  BotSignal,
  BotWatchHistoryQuery as BotWatchHistoryData,
  SourceKind,
} from '../gql/graphql';
import { BotWatchHistoryQuery, BotWatchSearchQuery } from '../graphql/ge';
import { formatDate, formatNumber, formatPercent } from '../lib/format';
import { skillName } from '../lib/skills';
import { isWatched, setWatched, useActiveProfile } from '../state/store';
import classes from './BotWatchPage.module.css';
import shared from './pages.module.css';

/**
 * Label, kind and definition per signal. Bot signals point at bots; risk signals (the floors)
 * limit how far a price can fall; timing signals say a dip has turned.
 */
export const SIGNALS: Record<
  BotSignal,
  { label: string; kind: 'bot' | 'risk' | 'timing'; definition: string }
> = {
  CONFIRMED_BOTTED_SOURCE: {
    label: 'Confirmed source',
    kind: 'bot',
    definition:
      'A source on the researched botted list, dated within the last three years, gives it at 1/1,000 or better. Older sources are listed as Historical and confirm nothing. For skilling, a claim about an item (such as Mod Ash’s free-to-play list) covers every source of it in that skill.',
  },
  SUPPLY_RISING: {
    label: 'Supply rising',
    kind: 'bot',
    definition:
      'Average daily volume this week is at least 25% above the baseline week, while the price fell. In past cases a bot glut showed this way, and a ban wave showed as the reverse: volume collapsing while the price rose.',
  },
  EASY_SOURCE: {
    label: 'Easy source',
    kind: 'bot',
    definition:
      'Combat only: an NPC below combat level 100, with no Slayer requirement, drops it at 1/128 or better, the kind of target bots favour. Past rebounds on easy-to-bot items faded within 3–8 weeks as new bots arrived.',
  },
  VOLUME_GLUT: {
    label: 'Volume glut',
    kind: 'bot',
    definition:
      'This week’s daily volume is at least twice its one-year median while the price falls. Black chinchompas traded 2–3× their usual volume through the 2025 crash.',
  },
  MULTI_YEAR_LOW: {
    label: 'Multi-year low',
    kind: 'bot',
    definition:
      'Jagex’s guide price is in the cheapest 10% of its last three years (needs two years of history). Black chinchompas reached the cheapest 5% in August 2025 and 1% that December, then doubled.',
  },
  SUPPLY_GONE: {
    label: 'Supply gone',
    kind: 'timing',
    definition:
      'This week’s daily volume is at most half its one-year median while the price rises: supply has dried up, as after a ban wave. Black chinchompa volume fell this way in October 2026, just before the recovery. A time to sell into, not to start buying.',
  },
  NEAR_SHOP_FLOOR: {
    label: 'Near shop floor',
    kind: 'risk',
    definition:
      'The price is within 10% of what a shop pays. A hard floor is a shop whose price never drops (Ali Morrisane pays a flat 200 for blood runes); a soft floor is the 10% of value every shop pays when overstocked (40 gp for rune arrows), which the price can dip under when millions are dumped.',
  },
  NEAR_ALCH_FLOOR: {
    label: 'Near alch floor',
    kind: 'risk',
    definition:
      'The price is within 10% of its high alchemy value minus a nature rune. Players alch it below that, which limits further falls, but such items also barely rose after past ban waves.',
  },
};
export const SIGNAL_ORDER = Object.keys(SIGNALS) as BotSignal[];
/** Signals that come from each item's long-run history, loaded separately for visible rows. */
export const HISTORY_SIGNALS: readonly BotSignal[] = [
  'MULTI_YEAR_LOW',
  'VOLUME_GLUT',
  'SUPPLY_GONE',
];
export const botScore = (signals: readonly BotSignal[]) =>
  signals.filter((s) => SIGNALS[s].kind === 'bot').length;

export function SignalTag({ signal }: { signal: BotSignal }) {
  const s = SIGNALS[signal];
  const Icon =
    signal === 'CONFIRMED_BOTTED_SOURCE'
      ? CheckIcon
      : signal === 'SUPPLY_RISING'
        ? ArrowUpIcon
        : signal === 'EASY_SOURCE' || signal === 'VOLUME_GLUT'
          ? WarningIcon
          : signal === 'MULTI_YEAR_LOW'
            ? ArrowDownIcon
            : InfoIcon;
  return (
    <span className={classes.signal} data-kind={s.kind} title={s.definition}>
      <Icon size={12} />
      {s.label}
    </span>
  );
}

export function SignalList({ signals }: { signals: readonly BotSignal[] }) {
  if (!signals.length) return <span className={shared.small}>None</span>;
  return (
    <span className={classes.signals}>
      {SIGNAL_ORDER.filter((s) => signals.includes(s)).map((s) => (
        <SignalTag key={s} signal={s} />
      ))}
    </span>
  );
}

/** A signed percentage with an arrow, so direction never rests on colour alone. */
export function Change({ value }: { value: number | null | undefined }) {
  if (value == null) return <span aria-label="Not known">—</span>;
  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  return (
    <span className={classes.change} data-direction={direction}>
      {direction === 'up' && <ArrowUpIcon size={12} />}
      {direction === 'down' && <ArrowDownIcon size={12} />}
      {formatPercent(value, true)}
    </span>
  );
}

export type BotHistorySignals = BotWatchHistoryData['botWatchHistory'][number];

/** Long-run history per item, for up to MAX_HISTORY_ITEMS items. Skipped while `ids` is empty. */
export const MAX_HISTORY_ITEMS = 50;
export function useItemHistory(ids: readonly number[]) {
  const itemIds = ids.slice(0, MAX_HISTORY_ITEMS);
  const q = useQuery(BotWatchHistoryQuery, {
    variables: { itemIds },
    skip: itemIds.length === 0,
  });
  const list = q.data?.botWatchHistory;
  const byId = useMemo(() => new Map((list ?? []).map((h) => [h.itemId, h])), [list]);
  return { byId, loading: q.loading, error: q.error };
}

/** A row's own signals plus its long-run ones, without duplicates. */
export const withHistory = (
  signals: readonly BotSignal[],
  h: BotHistorySignals | undefined,
): BotSignal[] => [...new Set([...signals, ...(h?.signals ?? [])])];

/** "Cheapest 5%" style text for a three-year price percentile. */
export function formatRank(percentile: number | null | undefined): string {
  if (percentile == null) return '—';
  return formatPercent(percentile);
}

/** How far the price sits above the shop floor, with the floor's kind. */
export function formatShopFloor(r: {
  shopFloorGap?: number | null;
  shopFloorHard?: boolean;
}): string {
  if (r.shopFloorGap == null) return '—';
  return `${formatFloorGap(r.shopFloorGap)}${r.shopFloorGap <= FAR_ABOVE_FLOOR ? (r.shopFloorHard ? ' (hard)' : ' (soft)') : ''}`;
}

/** Above this (price more than double the alch floor), the floor is too far away to matter. */
export const FAR_ABOVE_FLOOR = 1;

/**
 * How far the price sits above the alch floor. Past double the floor the percentage only reflects
 * how small the floor is (alch value close to a nature rune), so it reads "Far above" instead.
 */
export function formatFloorGap(gap: number | null | undefined): string {
  if (gap == null) return '—';
  return gap > FAR_ABOVE_FLOOR ? 'Far above' : formatPercent(gap, true);
}

export const kindNoun = (kind: SourceKind) => (kind === 'NPC' ? 'NPC' : 'activity');

/** "Hunter 73" for an activity, "Combat 79" for an NPC; empty when the level is unknown. */
export function levelLabel(s: { kind: SourceKind; level?: number | null; skill?: string | null }) {
  if (s.level == null) return '';
  return `${s.kind === 'NPC' ? 'Combat' : s.skill ? skillName(s.skill) : 'Level'} ${s.level}`;
}

/** Star toggle for the active profile's watchlist. 28px square, labelled for screen readers. */
export function WatchButton({ kind, id, name }: { kind: SourceKind; id: string; name: string }) {
  const profile = useActiveProfile();
  const on = isWatched(profile, kind, id);
  const label = on ? `Remove ${name} from your watchlist` : `Add ${name} to your watchlist`;
  return (
    <Tooltip label={on ? 'On your watchlist' : 'Add to watchlist'} withinPortal>
      <ActionIcon
        variant="subtle"
        size={28}
        aria-label={label}
        aria-pressed={on}
        className={classes.star}
        data-on={on || undefined}
        onClick={() => setWatched({ kind, id, name }, !on)}
      >
        <StarIcon size={16} filled={on} />
      </ActionIcon>
    </Tooltip>
  );
}

/** Searches every NPC and gathering activity; Enter opens the first match. */
export function SourceSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [debounced] = useDebouncedValue(query.trim(), 200);
  const active = debounced.length >= 2;
  const q = useQuery(BotWatchSearchQuery, { variables: { query: debounced }, skip: !active });
  const results = active ? (q.data ?? q.previousData)?.botWatchSearch : undefined;
  const list = useRef<HTMLUListElement>(null);
  const links = () => [...(list.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])];

  const onInputKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      const first = links()[0];
      if (first) {
        e.preventDefault();
        first.focus();
      }
    } else if (e.key === 'Enter' && results?.[0] && query.trim() === debounced) {
      void navigate(botSourcePath(results[0].kind, results[0].id));
    }
  };
  const onListKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const all = links();
    const i = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    e.preventDefault();
    all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
  };

  return (
    <div className={classes.search}>
      <TextInput
        label="Look up an NPC or activity"
        description="Any monster, or a creature, rock, tree, fishing spot or thieving target. Enter opens the first match."
        placeholder="e.g. Black chinchompa, Yew tree, Zulrah"
        leftSection={<SearchIcon />}
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
        onKeyDown={onInputKey}
        aria-controls="bw-search-results"
      />
      <div id="bw-search-results" aria-live="polite">
        {active && results && results.length === 0 && (
          <p className={shared.small}>Nothing in the drops or skilling snapshots matches that.</p>
        )}
        {results && results.length > 0 && (
          <ul className={classes.results} ref={list} onKeyDown={onListKey}>
            {results.map((r) => (
              <li key={`${r.kind}:${r.id}`}>
                <Link to={botSourcePath(r.kind, r.id)}>{r.name}</Link>
                <span className={shared.small}>
                  {kindNoun(r.kind)}
                  {levelLabel(r) && ` · ${levelLabel(r)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The researched claims, each with its source link and the sources it names. */
export function EvidenceList({
  evidence,
  showFalling = true,
}: {
  evidence: readonly BotEvidenceFieldsFragment[];
  showFalling?: boolean;
}) {
  return (
    <ul className={classes.npcList}>
      {evidence.map((e) => (
        <li key={`${e.sourceUrl}\u0000${e.title}\u0000${e.evidence}`}>
          <div className={classes.npcHead}>
            {e.sources.length
              ? e.sources.map((s, i) => (
                  <span key={s.id}>
                    <Link to={botSourcePath(s.kind, s.id)}>{s.name}</Link>
                    {i < e.sources.length - 1 && ','}
                  </span>
                ))
              : e.title}
          </div>
          {e.itemNames.length > 0 && (
            <p className={classes.npcMeta}>
              {e.skill ? `${skillName(e.skill)}: ` : ''}
              {e.itemNames.join(', ')}
            </p>
          )}
          <p className={classes.evidence}>{e.evidence}</p>
          <p className={classes.npcMeta}>
            {e.historical && (
              <span
                className={classes.historical}
                title="Older than three years or undated: shown for context, it confirms nothing."
              >
                Historical ·{' '}
              </span>
            )}
            <WikiLink href={e.sourceUrl}>
              {e.estimated ? 'Community report' : 'Jagex'}
              {e.sourceDate ? `, ${formatDate(e.sourceDate)}` : ', undated'}
            </WikiLink>
            {showFalling &&
              !e.historical &&
              ` · ${
                e.fallingItems
                  ? `${formatNumber(e.fallingItems)} falling ${e.fallingItems === 1 ? 'item' : 'items'} listed`
                  : 'no falling items listed'
              }`}
          </p>
        </li>
      ))}
    </ul>
  );
}
