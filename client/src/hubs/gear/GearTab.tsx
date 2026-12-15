import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { NumberInput, SegmentedControl, Select, Skeleton, Switch } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Panel,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import { GearQuery } from '../../graphql/gear';
import { formatDate, formatNumber } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { LevelUnknownNotice, playerSkill, SkillReqs, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  SLOTS,
  STYLES,
  attackBonus,
  bestPerSlot,
  compareGear,
  damageBonus,
  filterGear,
  isGearSkill,
  slotLabel,
  sortGear,
  wearerOf,
  wearStatus,
  type GearSkill,
  type Item,
  type MeleeStyle,
  type RankBy,
  type SlotBest,
  type Wearer,
} from './gear';
import classes from './gear.module.css';

const DAMAGE: Record<GearSkill, string> = {
  strength: 'Strength bonus',
  ranged: 'Ranged Strength',
  magic: 'Magic damage',
};
const ATTACK: Record<GearSkill, string> = {
  strength: 'Melee attack',
  ranged: 'Ranged attack',
  magic: 'Magic attack',
};
/** Bows and staves get their damage from ammunition and spells, so accuracy ranks them better. */
const DEFAULT_RANK: Record<GearSkill, RankBy> = {
  strength: 'damage',
  ranged: 'attack',
  magic: 'attack',
};

const signed = (n: number) =>
  n > 0 ? `+${n.toLocaleString('en-GB')}` : n < 0 ? `−${Math.abs(n).toLocaleString('en-GB')}` : '0';

/** Version, copies and what the price is for: anything that qualifies the name. */
function itemNotes(i: Item): string[] {
  const { variants } = i;
  return [
    i.version && `${i.version} version`,
    variants.length > 0 &&
      (variants.length <= 2
        ? `Same bonuses: ${variants.join(', ')}`
        : `Same bonuses: ${variants.length} other versions`),
    i.itemName && i.itemName !== i.name && `Price is for ${i.itemName}`,
  ].filter((s) => typeof s === 'string');
}

function WearCell({ item, wearer }: { item: Item; wearer: Wearer }) {
  const wear = wearStatus(item, wearer);
  switch (wear.status) {
    case 'ready':
      return <Status tone="success">Wearable</Status>;
    case 'locked':
      return (
        <Status tone="danger">
          Needs {wear.missing.map((m) => `${skillName(m.skill)} ${m.level}`).join(', ')}
        </Status>
      );
    case 'check':
      return wear.check.length ? (
        <Status tone="info">Check requirements</Status>
      ) : (
        <Status tone="neutral">Level not known</Status>
      );
    case 'unknown':
      return <Status tone="neutral">Requirements unknown</Status>;
  }
}

function Requirements({ item, profile }: { item: Item; profile: HubTabProps['profile'] }) {
  const req = item.requirements;
  if (!req) return <>Unknown</>;
  const text = [...req.quests, ...req.other];
  if (req.skills.length === 0 && text.length === 0) return <>None</>;
  const known = req.skills.every((s) => playerSkill(profile, s.skill).known);
  return (
    <div className={tabClasses.wrapCell}>
      {req.skills.length > 0 &&
        (known ? (
          <SkillReqs reqs={req.skills} profile={profile} />
        ) : (
          // Without every level, ticks and crosses would claim more than is known.
          req.skills.map((s) => `${skillName(s.skill)} ${s.level}`).join(', ')
        ))}
      {text.length > 0 && <span className={tabClasses.subline}>{text.join('; ')}</span>}
    </div>
  );
}

const nameColumn: DataTableColumn<Item> = {
  id: 'name',
  header: 'Item',
  render: (i) => (
    <div className={tabClasses.nameCell}>
      <WikiLink href={i.wikiUrl}>{i.name}</WikiLink>
      {itemNotes(i).map((n) => (
        <span key={n} className={tabClasses.subline}>
          {n}
        </span>
      ))}
    </div>
  ),
};

function bonusColumns(skill: GearSkill, style: MeleeStyle | null): DataTableColumn<Item>[] {
  const bonus = (id: string, header: string, get: (i: Item) => number): DataTableColumn<Item> => ({
    id,
    header,
    numeric: true,
    sortable: true,
    accessor: get,
    render: (i) => signed(get(i)),
  });
  return [
    bonus('damage', skill === 'magic' ? 'Magic damage (%)' : DAMAGE[skill], (i) =>
      damageBonus(i, skill),
    ),
    ...(skill === 'strength'
      ? STYLES.filter((s) => !style || s.value === style).map((s) =>
          bonus(s.value, `${s.label} attack`, (i) => i[s.value]),
        )
      : [bonus('attack', ATTACK[skill], (i) => attackBonus(i, skill, null))]),
  ];
}

function itemColumns(
  skill: GearSkill,
  style: MeleeStyle | null,
  wearer: Wearer | null,
  profile: HubTabProps['profile'],
): DataTableColumn<Item>[] {
  return [
    nameColumn,
    { id: 'slot', header: 'Slot', accessor: (i) => slotLabel(i.slot) },
    ...(wearer
      ? [
          {
            id: 'status',
            header: 'Status',
            render: (i: Item) => <WearCell item={i} wearer={wearer} />,
          },
        ]
      : []),
    ...bonusColumns(skill, style),
    {
      id: 'speed',
      header: 'Attack speed (ticks)',
      numeric: true,
      sortable: true,
      accessor: (i) => i.speed,
    },
    {
      id: 'price',
      header: 'Price (gp)',
      numeric: true,
      sortable: true,
      accessor: (i) => i.price?.high,
      render: (i) => (i.itemId == null ? 'Not sold' : <Gp value={i.price?.high} />),
    },
    {
      id: 'requirements',
      header: 'Requirements',
      render: (i) => <Requirements item={i} profile={profile} />,
    },
  ];
}

function bestColumns(skill: GearSkill, style: MeleeStyle | null): DataTableColumn<SlotBest>[] {
  const bonuses = (i: Item) =>
    `${signed(damageBonus(i, skill))}${skill === 'magic' ? '%' : ''} / ${signed(attackBonus(i, skill, style))}`;
  const cell = (i: Item | null, none: string) =>
    i ? (
      <div className={tabClasses.nameCell}>
        <WikiLink href={i.wikiUrl}>{i.name}</WikiLink>
      </div>
    ) : (
      none
    );
  const both = `${DAMAGE[skill]} / ${ATTACK[skill].toLowerCase()}`;
  return [
    { id: 'slot', header: 'Slot', render: (b) => slotLabel(b.slot) },
    { id: 'ready', header: 'Best you can wear', render: (b) => cell(b.ready, 'None confirmed') },
    {
      id: 'readyBonus',
      header: both,
      numeric: true,
      render: (b) => (b.ready ? bonuses(b.ready) : '—'),
    },
    {
      id: 'price',
      header: 'Price (gp)',
      numeric: true,
      render: (b) =>
        !b.ready ? '—' : b.ready.itemId == null ? 'Not sold' : <Gp value={b.ready.price?.high} />,
    },
    {
      id: 'maybe',
      header: 'Better, but check its requirements',
      render: (b) => cell(b.maybe, '—'),
    },
    {
      id: 'maybeBonus',
      header: both,
      numeric: true,
      render: (b) => (b.maybe ? bonuses(b.maybe) : '—'),
    },
  ];
}

/** The Gear tab of the Strength, Ranged and Magic hubs: best equipment per slot, with prices. */
export default function GearTab({ hub, profile }: HubTabProps) {
  const skill: GearSkill = isGearSkill(hub.skill.id) ? hub.skill.id : 'strength';
  const known = playerSkill(profile, skill).known;
  const [slot, setSlot] = useState<string | null>(null);
  const [style, setStyle] = useState<MeleeStyle | null>(null);
  const [rankBy, setRankBy] = useState<RankBy>(DEFAULT_RANK[skill]);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [tradeableOnly, setTradeableOnly] = useState(false);
  const [hideLocked, setHideLocked] = useState(true);

  const q = useQuery(GearQuery, { variables: { skill }, fetchPolicy: 'cache-and-network' });
  const gear = (q.data ?? q.previousData)?.gear;
  const items = gear?.items;

  const wearer = useMemo(() => (known ? wearerOf(profile) : null), [known, profile]);
  const compare = useMemo(() => compareGear(skill, rankBy, style), [skill, rankBy, style]);
  const inScope = useMemo(
    () => filterGear(items ?? [], { slot, style, maxPrice, tradeableOnly }),
    [items, slot, style, maxPrice, tradeableOnly],
  );
  const rows = useMemo(
    () =>
      sortGear(
        wearer && hideLocked
          ? inScope.filter((i) => wearStatus(i, wearer).status !== 'locked')
          : inScope,
        compare,
      ),
    [inScope, wearer, hideLocked, compare],
  );
  const best = useMemo(
    () => (wearer ? bestPerSlot(inScope, wearer, compare) : []),
    [inScope, wearer, compare],
  );
  const itemCols = useMemo(
    () => itemColumns(skill, style, wearer, profile),
    [skill, style, wearer, profile],
  );
  const bestCols = useMemo(() => bestColumns(skill, style), [skill, style]);

  if (!gear || !items) {
    return q.error ? (
      <ErrorState
        title="The gear list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <div className={tabClasses.stack} aria-busy="true" aria-label="Loading gear">
        <Skeleton className={classes.skeleton} />
        <DataTable
          caption="Loading gear"
          columns={itemCols}
          rows={[]}
          rowKey={(i) => i.id}
          loading
          minWidth={1120}
        />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState
        title="No gear data yet"
        description={
          <>
            <p>The gear list is generated from the OSRS Wiki. To create it:</p>
            <p className={tabClasses.command}>
              <code>pnpm sync:gear</code>
            </p>
          </>
        }
      />
    );
  }

  const noMatch = (
    <EmptyState
      headingLevel={3}
      title="No gear matches"
      description="Clear a filter, or raise the highest price, to see more."
    />
  );

  return (
    <div className={tabClasses.stack}>
      {!known && <LevelUnknownNotice skill={skillName(skill)} />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the gear list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Filters">
        <div className={tabClasses.toolbar}>
          <Select
            className={classes.control}
            label="Slot"
            placeholder="Any slot"
            data={SLOTS.filter((s) => items.some((i) => i.slot === s.value))}
            value={slot}
            onChange={setSlot}
            clearable
            comboboxProps={{ withinPortal: true }}
          />
          {skill === 'strength' && (
            <Select
              className={classes.control}
              label="Melee style"
              placeholder="Any style"
              data={STYLES}
              value={style}
              onChange={(v) => setStyle(v as MeleeStyle | null)}
              clearable
              comboboxProps={{ withinPortal: true }}
            />
          )}
          <NumberInput
            className={classes.control}
            label="Highest price (gp)"
            placeholder="Any price"
            min={0}
            allowDecimal={false}
            allowNegative={false}
            thousandSeparator=","
            value={maxPrice ?? ''}
            onChange={(v) => setMaxPrice(v === '' || Number.isNaN(Number(v)) ? null : Number(v))}
          />
          <SegmentedControl
            aria-label="Rank by"
            data={[
              { value: 'damage', label: DAMAGE[skill] },
              { value: 'attack', label: ATTACK[skill] },
            ]}
            value={rankBy}
            onChange={(v) => setRankBy(v as RankBy)}
          />
          <Switch
            size="md"
            className={tabClasses.switch}
            label="Tradeable only"
            checked={tradeableOnly}
            onChange={(e) => setTradeableOnly(e.currentTarget.checked)}
          />
        </div>
      </Panel>

      {wearer && (
        <Panel title="Best per slot">
          <div className={tabClasses.panelBody}>
            <p className={classes.lead}>
              Ranked by bonus, not damage per second: attack speed, special effects and the
              monster’s weaknesses are not counted. Tick quests on the Quests page to confirm more
              items.
            </p>
            <DataTable
              caption={`Best ${skillName(skill)} gear per slot`}
              columns={bestCols}
              rows={best}
              rowKey={(b) => b.slot}
              minWidth={960}
              empty={noMatch}
            />
          </div>
        </Panel>
      )}

      <Panel title="All gear">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            The top {gear.perTier} items for each bonus in every slot and level tier, plus the top{' '}
            {gear.perUnknownTier} whose requirements the Wiki’s level up tables do not list. Items
            not sold on the Grand Exchange stay in when you set a highest price.
          </p>
          {wearer && (
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Hide items above my levels"
              checked={hideLocked}
              onChange={(e) => setHideLocked(e.currentTarget.checked)}
            />
          )}
          <p className={tabClasses.count} aria-live="polite">
            {formatNumber(rows.length)} of {formatNumber(items.length)} items
            {gear.syncedAt && ` · Wiki data from ${formatDate(gear.syncedAt)}`} · Prices are the
            latest Grand Exchange buy prices
          </p>
          <DataTable
            caption={`${skillName(skill)} gear by slot`}
            columns={itemCols}
            rows={rows}
            rowKey={(i) => i.id}
            minWidth={1120}
            pageSize={50}
            empty={noMatch}
          />
        </div>
      </Panel>
    </div>
  );
}
