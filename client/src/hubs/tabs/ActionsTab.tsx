import { useMemo, useState } from 'react';
import { NumberInput, Select, SimpleGrid, Switch, TextInput } from '@mantine/core';
import {
  DataTable,
  EmptyState,
  Gp,
  Level,
  Panel,
  SearchIcon,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import { goalCalc, type CalcLine, type CalcTotalLine } from '../../lib/calc';
import { formatDateTime, formatNumber } from '../../lib/format';
import { MAX_LEVEL, xpForLevel } from '../../lib/xp';
import { goalFor, updateProfile } from '../../state/store';
import type { HubTabProps, SkillHub } from '../types';
import { LevelUnknownNotice, Status, playerSkill, type PlayerSkill } from './shared';
import classes from './tabs.module.css';

type Action = SkillHub['actions'][number];
type ItemQty = Action['inputs'][number];

/** How many not-yet-unlocked actions "Available at my level" still shows, as a look-ahead. */
const LOOKAHEAD = 5;
const PAGE_SIZE = 100;

const qty = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });
const itemList = (items: readonly ItemQty[]) =>
  items.map((i) => `${qty(i.quantity)} × ${i.item}`).join(', ');

// Same convention as the server's netCost: buy inputs at the instant-buy price, sell outputs at
// the instant-sell price.
const inputLine = (i: ItemQty): CalcLine => ({
  item: i.item,
  itemId: i.itemId ?? null,
  quantity: i.quantity,
  unitPrice: i.price?.high ?? i.price?.low ?? null,
});
const outputLine = (i: ItemQty): CalcLine => ({
  item: i.item,
  itemId: i.itemId ?? null,
  quantity: i.quantity,
  unitPrice: i.price?.low ?? i.price?.high ?? null,
});

/** gpPerXp is "cost per XP"; the table shows profit per XP so + is good everywhere in the app. */
const profitPerXp = (a: Action) => (a.gpPerXp == null ? null : a.gpPerXp === 0 ? 0 : -a.gpPerXp);

type Line = CalcTotalLine & { kind: 'Input' | 'Output' };

function Calculator({
  hub,
  me,
  goal,
  action,
  onPick,
}: {
  hub: SkillHub;
  me: PlayerSkill;
  goal: number;
  action: Action | undefined;
  onPick: (id: string | null) => void;
}) {
  const id = hub.skill.id;
  const options = useMemo(() => {
    const names = new Map<string, number>();
    for (const a of hub.actions) names.set(a.name, (names.get(a.name) ?? 0) + 1);
    return [...hub.actions]
      .sort((a, b) => a.name.localeCompare(b.name) || a.level - b.level)
      .map((a) => ({
        value: a.id,
        // Same-named variants (different inputs) are told apart by what they use.
        label:
          names.get(a.name)! > 1
            ? `${a.name} — level ${a.level}, ${a.inputs.map((i) => i.item).join(' + ') || a.category}`
            : `${a.name} — level ${a.level}`,
      }));
  }, [hub.actions]);

  const result = useMemo(
    () =>
      action
        ? goalCalc(
            {
              xp: action.xp ?? null,
              inputs: action.inputs.map(inputLine),
              outputs: action.outputs.map(outputLine),
            },
            me.floorXp,
            xpForLevel(goal),
          )
        : null,
    [action, me.floorXp, goal],
  );
  const lines: Line[] = result
    ? [
        ...result.inputs.map((l) => ({ ...l, kind: 'Input' as const })),
        ...result.outputs.map((l) => ({ ...l, kind: 'Output' as const })),
      ]
    : [];
  const known = result?.actions != null;

  const lineColumns: DataTableColumn<Line>[] = [
    { id: 'item', header: 'Item', accessor: (l) => l.item },
    { id: 'kind', header: 'Use', accessor: (l) => l.kind },
    {
      id: 'per',
      header: 'Per action',
      numeric: true,
      accessor: (l) => l.quantity,
      render: (l) => qty(l.quantity),
    },
    {
      id: 'total',
      header: 'Total qty',
      numeric: true,
      accessor: (l) => l.totalQuantity,
      render: (l) => (l.totalQuantity == null ? '—' : qty(l.totalQuantity)),
    },
    {
      id: 'each',
      header: 'Each (gp)',
      numeric: true,
      accessor: (l) => l.unitPrice,
      render: (l) =>
        l.unitPrice != null ? (
          <Gp value={l.unitPrice} full />
        ) : l.missingPrice ? (
          <span className={classes.muted}>no price</span>
        ) : (
          <span className={classes.muted}>not tradeable</span>
        ),
    },
    {
      id: 'sum',
      header: 'Total (gp)',
      numeric: true,
      accessor: (l) => (l.total == null ? null : l.kind === 'Input' ? -l.total : l.total),
      render: (l) =>
        l.total == null ? '—' : <Gp value={l.kind === 'Input' ? -l.total : l.total} signed />,
    },
  ];

  return (
    <Panel title="Goal calculator">
      <div className={classes.panelBody}>
        <div className={classes.toolbar}>
          <Select
            className={classes.grow}
            label="Action"
            placeholder="Pick an action, or click a row in the table"
            data={options}
            value={action?.id ?? null}
            onChange={onPick}
            searchable
            clearable
            limit={50}
            nothingFoundMessage="No action with that name"
            comboboxProps={{ withinPortal: true }}
          />
          <NumberInput
            label="Goal level"
            aria-label={`${hub.skill.name} goal level`}
            w={112}
            min={2}
            max={MAX_LEVEL}
            allowDecimal={false}
            clampBehavior="strict"
            value={goal}
            onChange={(v) => {
              const n = Number(v);
              if (v !== '' && Number.isInteger(n) && n >= 2 && n <= MAX_LEVEL && n !== goal) {
                updateProfile((p) => ({ goals: { ...p.goals, [id]: n } }));
              }
            }}
          />
        </div>

        {!action || !result ? (
          <p className={classes.muted}>
            Pick an action to see how many it takes to reach level {goal}, what it uses and what it
            costs or earns.
          </p>
        ) : (
          <>
            <p className={classes.muted}>
              From {me.xp != null ? `${formatNumber(me.xp)} XP` : `level ${me.level}`}
              {me.xp == null && ' (exact XP not known, so this is the most it can take)'} to level{' '}
              {goal}: {formatNumber(result.xpNeeded)} XP.
            </p>
            {action.level > me.level && (
              <p>
                <Status tone="danger">
                  Needs level {action.level}; you are level {me.level}
                </Status>
              </p>
            )}
            {result.xpNeeded === 0 ? (
              <p>
                <Status tone="success">You already have the XP for level {goal}</Status>
              </p>
            ) : (
              <>
                {result.unknown === 'xp-varies' && (
                  <p>
                    <Status tone="info">XP varies</Status> The wiki gives no fixed XP for this
                    action, so the number of actions and the totals can't be worked out. Amounts per
                    action are below.
                  </p>
                )}
                {result.unknown === 'no-xp' && (
                  <p>
                    <Status tone="info">No XP</Status> This action gives no {hub.skill.name} XP, so
                    it can't get you to the goal. Amounts per action are below.
                  </p>
                )}
                <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
                  <StatTile
                    label="Actions needed"
                    value={known ? formatNumber(result.actions!) : '—'}
                    hint={action.xp != null ? `${qty(action.xp)} XP each` : 'XP varies'}
                  />
                  <StatTile
                    label="XP gained"
                    value={result.totalXp != null ? formatNumber(result.totalXp) : '—'}
                  />
                  <StatTile
                    label={result.net != null && result.net > 0 ? 'Total profit' : 'Total cost'}
                    value={
                      result.net == null ? (
                        '—'
                      ) : result.net === 0 ? (
                        '0'
                      ) : (
                        <Gp value={result.net} signed />
                      )
                    }
                    unit={result.net ? 'gp' : undefined}
                    hint={
                      result.missingPrices.length > 0
                        ? 'Incomplete: some prices are missing'
                        : result.net === 0 && lines.length === 0
                          ? 'Uses and makes nothing tradeable'
                          : undefined
                    }
                  />
                  <StatTile
                    label="GP per XP"
                    value={
                      profitPerXp(action) == null ? (
                        '—'
                      ) : (
                        <Gp value={profitPerXp(action)} signed decimals={2} />
                      )
                    }
                    hint="+ profit, − cost"
                  />
                </SimpleGrid>
              </>
            )}
            {result.missingPrices.length > 0 && (
              <p>
                <Status tone="danger">Missing prices</Status> No Grand Exchange price for{' '}
                {result.missingPrices.join(', ')}. The totals leave{' '}
                {result.missingPrices.length === 1 ? 'it' : 'them'} out.
              </p>
            )}
            {lines.length > 0 && (
              <DataTable
                caption={`Items for ${action.name}`}
                columns={lineColumns}
                rows={lines}
                rowKey={(l) => `${l.kind}-${l.item}-${l.quantity}`}
                minWidth={560}
              />
            )}
            {lines.length > 0 && (
              <p className={classes.count}>
                Latest Grand Exchange prices: inputs at the instant-buy price, outputs at the
                instant-sell price.
              </p>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}

/** Every trainable action from the wiki snapshot, filterable, plus the goal calculator. */
export default function ActionsTab({ hub, profile }: HubTabProps) {
  const id = hub.skill.id;
  const name = hub.skill.name;
  const me = playerSkill(profile, id);
  const goal = goalFor(profile, id);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [availableOnly, setAvailableOnly] = useState(true);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = hub.actions.find((a) => a.id === pickedId);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of hub.actions) counts.set(a.category, (counts.get(a.category) ?? 0) + 1);
    return [...counts]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([c, n]) => ({ value: c, label: `${c} (${n})` }));
  }, [hub.actions]);

  // What each row is searched by, built once.
  const haystack = useMemo(
    () =>
      new Map(
        hub.actions.map((a) => [
          a.id,
          [a.name, a.category, ...a.inputs.map((i) => i.item), ...a.outputs.map((i) => i.item)]
            .join('\n')
            .toLowerCase(),
        ]),
      ),
    [hub.actions],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = hub.actions.filter(
      (a) => (!category || a.category === category) && (!q || haystack.get(a.id)!.includes(q)),
    );
    if (availableOnly) {
      const ahead = new Set(
        list
          .filter((a) => a.level > me.level)
          .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
          .slice(0, LOOKAHEAD)
          .map((a) => a.id),
      );
      list = list.filter((a) => a.level <= me.level || ahead.has(a.id));
    }
    return list;
  }, [hub.actions, haystack, search, category, availableOnly, me.level]);

  const columns = useMemo<DataTableColumn<Action>[]>(
    () => [
      {
        id: 'name',
        header: 'Action',
        sortable: true,
        accessor: (a) => a.name,
        render: (a) => (
          <div className={classes.nameCell}>
            <WikiLink href={a.wikiUrl}>{a.name}</WikiLink>
          </div>
        ),
      },
      {
        id: 'level',
        header: 'Level',
        numeric: true,
        sortable: true,
        accessor: (a) => a.level,
        render: (a) => <Level level={a.level} met={me.level >= a.level} variant="inline" />,
      },
      {
        id: 'xp',
        header: 'XP',
        numeric: true,
        sortable: true,
        accessor: (a) => a.xp,
        render: (a) => (a.xp == null ? <span className={classes.muted}>varies</span> : qty(a.xp)),
      },
      {
        id: 'gpxp',
        header: 'GP/XP',
        numeric: true,
        sortable: true,
        accessor: profitPerXp,
        render: (a) => <Gp value={profitPerXp(a)} signed decimals={2} />,
      },
      { id: 'category', header: 'Category', sortable: true, accessor: (a) => a.category },
      {
        id: 'inputs',
        header: 'Inputs',
        render: (a) =>
          a.inputs.length ? <div className={classes.wrapCell}>{itemList(a.inputs)}</div> : '—',
      },
      {
        id: 'outputs',
        header: 'Outputs',
        render: (a) =>
          a.outputs.length ? <div className={classes.wrapCell}>{itemList(a.outputs)}</div> : '—',
      },
      {
        id: 'members',
        header: 'Members',
        accessor: (a) => (a.members ? 'Members' : 'Free'),
        render: (a) =>
          a.members ? (
            <span className={classes.small} title="Members (wiki flag; unreliable for some rows)">
              <span aria-hidden="true">M</span>
              <span className="visually-hidden">Members</span>
            </span>
          ) : (
            <span className={classes.muted}>—</span>
          ),
      },
    ],
    [me.level],
  );

  if (hub.actions.length === 0) {
    return (
      <EmptyState
        title={`No ${name} actions in the snapshot`}
        description="The wiki data sync found no trainable actions for this skill."
      />
    );
  }

  const filtered = search.trim() !== '' || category != null || availableOnly;

  return (
    <div className={classes.stack}>
      {!me.known && <LevelUnknownNotice skill={name} />}

      <Calculator hub={hub} me={me} goal={goal} action={picked} onPick={setPickedId} />

      <div className={classes.panelBody}>
        <div className={classes.toolbar}>
          <TextInput
            className={classes.grow}
            label="Search"
            placeholder="Action or item name"
            leftSection={<SearchIcon />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
          <Select
            label="Category"
            placeholder="All categories"
            data={categories}
            value={category}
            onChange={setCategory}
            clearable
            searchable={categories.length > 8}
            comboboxProps={{ withinPortal: true }}
          />
          <Switch
            size="md"
            className={classes.switch}
            label="Available at my level"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.currentTarget.checked)}
          />
        </div>
        <p className={classes.count} aria-live="polite">
          {formatNumber(rows.length)} of {formatNumber(hub.actions.length)} actions
          {availableOnly && ` · level ${me.level} and below, plus the next ${LOOKAHEAD} to unlock`}
          {' · '}GP/XP: + is profit, − is cost, at latest prices · click a row to use it in the
          calculator
          {hub.syncedAt && ` · wiki data synced ${formatDateTime(hub.syncedAt)}`}
        </p>
        <DataTable
          caption={`${name} actions`}
          columns={columns}
          rows={rows}
          rowKey={(a) => a.id}
          defaultSort={{ columnId: 'level', direction: 'desc' }}
          maxHeight="70vh"
          minWidth={1040}
          pageSize={PAGE_SIZE}
          onRowClick={(a) => setPickedId(a.id === pickedId ? null : a.id)}
          rowState={(a) => (a.id === pickedId ? 'selected' : null)}
          empty={
            <EmptyState
              headingLevel={3}
              title="No actions match"
              description={
                filtered
                  ? 'Clear the search or category, or turn off "Available at my level".'
                  : undefined
              }
            />
          }
        />
      </div>
    </div>
  );
}
