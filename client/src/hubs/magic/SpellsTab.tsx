import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, Select, Switch } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { MagicSpellsQuery as SpellsData } from '../../gql/graphql';
import { MagicSpellsQuery } from '../../graphql/magic';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './magic.module.css';
import { NotSynced, TabSkeleton } from './Shared';
import {
  SPELLBOOKS,
  SPELL_TYPES,
  STAVES,
  bookLabel,
  castCost,
  cheapestXp,
  conflictLines,
  costPerXp,
  filterSpells,
  maxHitText,
  mostXp,
  typeLabel,
} from './spells';

type Spell = SpellsData['magicHub']['spells']['spells'][number];

const runeName = (item: string) => item.replace(/ rune$/, '').toLowerCase();

const columns = (level: number | null, staves: readonly string[]): DataTableColumn<Spell>[] => [
  {
    id: 'name',
    header: 'Spell',
    sortable: true,
    accessor: (s) => s.name,
    render: (s) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={s.wikiUrl}>{s.name}</WikiLink>
        {conflictLines(s.conflicts).map((line) => (
          <span key={line} className={tabClasses.subline}>
            {line}
          </span>
        ))}
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Magic level',
    numeric: true,
    sortable: true,
    accessor: (s) => s.level,
    render: (s) => (
      <Level level={s.level} met={level == null ? undefined : level >= s.level} variant="inline" />
    ),
  },
  { id: 'xp', header: 'XP per cast', numeric: true, sortable: true, accessor: (s) => s.xp },
  {
    id: 'cost',
    header: 'Runes (gp/cast)',
    numeric: true,
    sortable: true,
    accessor: (s) => castCost(s, staves),
    render: (s) => <Gp value={castCost(s, staves)} full />,
  },
  {
    id: 'costPerXp',
    header: 'Runes (gp/XP)',
    numeric: true,
    sortable: true,
    accessor: (s) => costPerXp(s, staves),
    render: (s) => <Gp value={costPerXp(s, staves)} decimals={2} />,
  },
  {
    id: 'runes',
    header: 'Runes',
    render: (s) =>
      s.runes.length === 0 ? (
        'None'
      ) : (
        <div className={tabClasses.midCell}>
          {s.runes.map((r, i) => (
            <span key={r.item}>
              {i > 0 && ', '}
              {staves.includes(r.item) ? (
                <>
                  <span className={classes.supplied}>
                    {r.quantity} {runeName(r.item)}
                  </span>{' '}
                  (staff)
                </>
              ) : (
                `${r.quantity} ${runeName(r.item)}`
              )}
            </span>
          ))}
        </div>
      ),
  },
  {
    id: 'alsoNeeds',
    header: 'Also needs',
    render: (s) => {
      const needs = [
        ...(s.slayerLevel == null ? [] : [`Slayer ${s.slayerLevel}`]),
        ...s.alsoNeeds.map((i) => (i.quantity == null ? i.item : `${i.quantity} ${i.item}`)),
      ];
      return needs.length ? <div className={tabClasses.midCell}>{needs.join(', ')}</div> : '—';
    },
  },
  {
    id: 'maxHit',
    header: 'Base max hit',
    numeric: true,
    sortable: true,
    accessor: (s) => s.maxHitTop,
    render: (s) => maxHitText(s) ?? '—',
  },
  {
    id: 'maxHitNote',
    header: 'Max hit notes',
    render: (s) => (s.maxHitNote ? <div className={tabClasses.wrapCell}>{s.maxHitNote}</div> : '—'),
  },
  { id: 'book', header: 'Spellbook', accessor: (s) => bookLabel(s.spellbook), sortable: true },
  { id: 'type', header: 'Type', accessor: (s) => typeLabel(s.type), sortable: true },
  {
    id: 'quests',
    header: 'Quest to unlock',
    render: (s) =>
      s.quests.length ? <div className={tabClasses.wrapCell}>{s.quests.join(', ')}</div> : '—',
  },
  { id: 'members', header: 'Members', accessor: (s) => (s.members ? 'Yes' : 'No'), sortable: true },
];

/** Magic → Spells: every spell with its runes, what a cast costs now, and the cost per XP. */
export default function SpellsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'magic');
  const level = me.known ? me.level : null;
  const [book, setBook] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [castable, setCastable] = useState(false);
  const [staves, setStaves] = useState<string[]>([]);

  const q = useQuery(MagicSpellsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.magicHub.spells;
  const cols = useMemo(() => columns(level, staves), [level, staves]);
  const rows = useMemo(
    () => filterSpells(data?.spells ?? [], { book, type, castableAt: castable ? level : null }),
    [data, book, type, castable, level],
  );

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The spells didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the spells" tiles={2} />
    );
  }
  if (data.spells.length === 0) return <NotSynced title="No spells yet" what="The spell list is" />;

  const best = mostXp(rows, level, staves);
  const cheapest = cheapestXp(rows, level, staves);
  const hint = (s: Spell | null, figure: 'xp' | 'cost') =>
    level == null ? (
      'Your Magic level is not known'
    ) : !s ? (
      'Nothing in this list that you can cast'
    ) : (
      <>
        {bookLabel(s.spellbook)} · level {s.level} ·{' '}
        {figure === 'xp' ? (
          <>
            {s.xp.toLocaleString('en-GB')} XP, runes <Gp value={castCost(s, staves)} unit full />
          </>
        ) : (
          <>
            <Gp value={costPerXp(s, staves)} decimals={2} unit /> per XP,{' '}
            {s.xp.toLocaleString('en-GB')} XP
          </>
        )}
        {s.quests.length > 0 && ` · ${s.quests.join(', ')}`}
      </>
    );

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Magic" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the spells"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={classes.tiles}>
        <StatTile label="Most XP per cast" value={best?.name ?? '—'} hint={hint(best, 'xp')} />
        <StatTile
          label="Cheapest runes per XP"
          value={cheapest?.name ?? '—'}
          hint={hint(cheapest, 'cost')}
        />
      </div>

      <Panel title="Spells">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              label="Spellbook"
              placeholder="All"
              data={SPELLBOOKS}
              value={book}
              onChange={setBook}
              clearable
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Type"
              placeholder="All"
              data={SPELL_TYPES}
              value={type}
              onChange={setType}
              clearable
              comboboxProps={{ withinPortal: true }}
            />
            <Switch
              className={tabClasses.switch}
              label="Can cast at my level"
              checked={castable && level != null}
              disabled={level == null}
              onChange={(e) => setCastable(e.currentTarget.checked)}
            />
          </div>
          <Checkbox.Group label="Runes your staff supplies" value={staves} onChange={setStaves}>
            <div className={classes.ticks}>
              {STAVES.map((s) => (
                <Checkbox
                  key={s.rune}
                  className={classes.tick}
                  value={s.rune}
                  label={`${s.label} staff`}
                />
              ))}
            </div>
          </Checkbox.Group>
          <p className={classes.lead}>
            XP is for a successful cast, before XP for damage. Costs are runes only: the item a
            spell is cast on, and what it makes, are not counted. An elemental spell’s max hit rises
            as you unlock the others in its group.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {rows.length} of {data.spells.length} spells
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Latest rune buy
            prices
          </p>
          <DataTable
            caption="Spells"
            columns={cols}
            rows={rows}
            rowKey={(s) => s.id}
            rowState={(s) => (s.id === best?.id || s.id === cheapest?.id ? 'selected' : null)}
            defaultSort={{ columnId: 'level', direction: 'asc' }}
            pageSize={50}
            minWidth={1680}
            empty={<p>No spells match these filters.</p>}
          />
        </div>
      </Panel>
    </div>
  );
}
