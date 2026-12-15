import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Switch, TextInput } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Level,
  Panel,
  SearchIcon,
  SkillIcon,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { AgilityShortcutsQuery as ShortcutsData } from '../../gql/graphql';
import { AgilityShortcutsQuery } from '../../graphql/agility';
import { formatDate } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './agility.module.css';
import { NotSynced, TabSkeleton } from './Shared';
import {
  agilityLevel,
  matchesSearch,
  nextShortcuts,
  shortcutStatus,
  type LevelOf,
  type SkillLevel,
} from './shortcuts';

type Shortcut = ShortcutsData['agilityHub']['shortcuts']['shortcuts'][number];

const NEXT_COUNT = 5;
const PAGE_SIZE = 100;
const formatXp = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });
const reqText = (reqs: readonly SkillLevel[]) =>
  reqs.map((r) => `${skillName(r.skill)} ${r.level}`).join(', ');

function Requirements({ shortcut, levelOf }: { shortcut: Shortcut; levelOf: LevelOf }) {
  return (
    <>
      {shortcut.requirements.map((set, i) => (
        <div key={set.label ?? i}>
          <span className={tabClasses.reqs}>
            {set.reqs.map((r) => {
              const mine = levelOf(r.skill);
              return (
                <span key={r.skill} className={tabClasses.req}>
                  <SkillIcon skill={r.skill} />
                  <Level
                    level={r.level}
                    met={mine == null ? undefined : mine >= r.level}
                    variant="inline"
                  />
                </span>
              );
            })}
          </span>
          {set.label && <span className={tabClasses.subline}>{set.label}</span>}
        </div>
      ))}
    </>
  );
}

const columns = (levelOf: LevelOf): DataTableColumn<Shortcut>[] => [
  {
    id: 'name',
    header: 'Shortcut',
    sortable: true,
    accessor: (s) => s.name,
    render: (s) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={s.wikiUrl}>{s.name}</WikiLink>
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Levels',
    numeric: true,
    sortable: true,
    accessor: agilityLevel,
    render: (s) => <Requirements shortcut={s} levelOf={levelOf} />,
  },
  {
    id: 'status',
    header: 'Status',
    render: (s) => {
      const status = shortcutStatus(s, levelOf);
      if (status.kind === 'unknown') return '—';
      if (status.kind === 'usable') return <Status tone="success">Levels met</Status>;
      return <Status tone="danger">Needs {reqText(status.missing)}</Status>;
    },
  },
  {
    id: 'location',
    header: 'Location',
    render: (s) => <div className={tabClasses.wrapCell}>{s.location}</div>,
  },
  {
    id: 'xp',
    header: 'XP',
    numeric: true,
    sortable: true,
    accessor: (s) => s.xp,
    render: (s) => (
      <>
        {s.xpText || (s.xp == null ? '—' : formatXp(s.xp))}
        {s.xpOnFailure != null && (
          <span className={tabClasses.subline}>{formatXp(s.xpOnFailure)} if failed</span>
        )}
      </>
    ),
  },
  {
    id: 'notes',
    header: 'Notes',
    render: (s) => <div className={tabClasses.wrapCell}>{s.note || '—'}</div>,
  },
];

/** Agility → Shortcuts: which shortcuts the player's levels open, and the closest ones. */
export default function ShortcutsTab({ profile }: HubTabProps) {
  const [search, setSearch] = useState('');
  const [usableOnly, setUsableOnly] = useState(false);
  const levelOf = useMemo<LevelOf>(
    () => (skill) => {
      const s = playerSkill(profile, skill);
      return s.known ? s.level : null;
    },
    [profile],
  );
  const known = levelOf('agility') != null;

  const q = useQuery(AgilityShortcutsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.agilityHub.shortcuts;
  const shortcuts = data?.shortcuts;

  // Without an Agility level nothing can be matched, so the filter does not apply.
  const filterUsable = usableOnly && known;
  const rows = useMemo(
    () =>
      (shortcuts ?? []).filter(
        (s) =>
          matchesSearch(s, search) &&
          (!filterUsable || shortcutStatus(s, levelOf).kind === 'usable'),
      ),
    [shortcuts, search, filterUsable, levelOf],
  );
  const usable = useMemo(
    () => (shortcuts ?? []).filter((s) => shortcutStatus(s, levelOf).kind === 'usable').length,
    [shortcuts, levelOf],
  );
  const next = useMemo(
    () => nextShortcuts(shortcuts ?? [], levelOf, NEXT_COUNT),
    [shortcuts, levelOf],
  );
  const cols = useMemo(() => columns(levelOf), [levelOf]);

  if (!shortcuts) {
    return q.error ? (
      <ErrorState
        title="The shortcut list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading shortcuts" tiles={1} />
    );
  }
  if (shortcuts.length === 0)
    return <NotSynced title="No shortcut data yet" what="The shortcut list" />;

  return (
    <div className={tabClasses.stack}>
      {!known && <LevelUnknownNotice skill="Agility" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the shortcut list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      {known && (
        <Panel title="Next to unlock">
          {next.length === 0 ? (
            <p>Your levels meet every shortcut we can check.</p>
          ) : (
            <ul className={tabClasses.plainList}>
              {next.map(({ shortcut, missing }) => (
                <li key={shortcut.id} className={tabClasses.method}>
                  <strong>{reqText(missing)}</strong>
                  <WikiLink href={shortcut.wikiUrl}>{shortcut.name}</WikiLink>
                  <span className={tabClasses.muted}>{shortcut.location}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      <Panel title="Shortcuts">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Status checks the levels shown. Quests, diaries, items and any other requirement are in
            the notes. A shortcut with two sets of levels needs only one of them.
          </p>
          <div className={tabClasses.toolbar}>
            <TextInput
              className={tabClasses.grow}
              label="Search"
              placeholder="Name, place or note"
              leftSection={<SearchIcon />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Only ones I can use"
              checked={filterUsable}
              disabled={!known}
              onChange={(e) => setUsableOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {shortcuts.length} shortcuts
            {known && ` · levels met for ${usable}`}
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Agility shortcuts"
            columns={cols}
            rows={rows}
            rowKey={(s) => s.id}
            maxHeight="70vh"
            minWidth={1200}
            pageSize={PAGE_SIZE}
            empty={
              <EmptyState
                headingLevel={3}
                title="No shortcuts match"
                description={
                  filterUsable
                    ? 'Clear the search or turn off "Only ones I can use".'
                    : 'Clear the search.'
                }
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
