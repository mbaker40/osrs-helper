import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, NumberInput, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { FishingTemporossQuery as TemporossData } from '../../gql/graphql';
import { FishingTemporossQuery } from '../../graphql/fishing';
import { formatDate, formatNumber } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { setSkillTick } from '../../state/store';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './fishing.module.css';
import { NotSynced, TabSkeleton } from './Shared';
import {
  chanceWithin,
  expectedPermits,
  permitsFor,
  rateText,
  rewardTick,
  rowAtLevel,
} from './tempoross';

type Tempoross = TemporossData['fishingHub']['tempoross'];
type RateRow = Tempoross['rates'][number];
type Reward = Tempoross['rewards'][number];
type Harpoon = 'regular' | 'dragon' | 'infernal' | 'crystal';
type Ticks = Readonly<Record<string, true>>;
const NO_TICKS: Ticks = {};

const HARPOONS: { value: Harpoon; label: string }[] = [
  { value: 'regular', label: 'Regular harpoon' },
  { value: 'dragon', label: 'Dragon harpoon' },
  { value: 'infernal', label: 'Infernal harpoon' },
  { value: 'crystal', label: 'Crystal harpoon' },
];
const formatXp = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });
const percent = (p: number) => `${Math.round(p * 100)}%`;

const RATE_COLUMNS: DataTableColumn<RateRow>[] = [
  { id: 'level', header: 'Fishing level', numeric: true, accessor: (r) => r.level },
  ...HARPOONS.map(({ value, label }): DataTableColumn<RateRow> => ({
    id: value,
    header: `${label} (XP/hr)`,
    numeric: true,
    accessor: (r) => r.xpPerHour[value],
  })),
];

const POINT_COLUMNS: DataTableColumn<Tempoross['points'][number]>[] = [
  { id: 'activity', header: 'Activity', accessor: (p) => p.activity },
  { id: 'per', header: 'For each', accessor: (p) => p.per || null },
  { id: 'skill', header: 'Skill', accessor: (p) => (p.skill ? skillName(p.skill) : null) },
  { id: 'points', header: 'Points', numeric: true, sortable: true, accessor: (p) => p.points },
];

function rewardColumns(owned: Ticks): DataTableColumn<Reward>[] {
  return [
    {
      id: 'name',
      header: 'Reward (tick the ones you have)',
      render: (r) =>
        r.collectable ? (
          <Checkbox
            className={classes.tick}
            label={r.name}
            aria-label={`${r.name}: I have this`}
            checked={!!owned[rewardTick(r.id)]}
            onChange={(e) => setSkillTick('fishing', rewardTick(r.id), e.currentTarget.checked)}
          />
        ) : (
          <div className={tabClasses.nameCell}>{r.name}</div>
        ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) =>
        !r.collectable ? 'Repeat loot' : owned[rewardTick(r.id)] ? 'Owned' : 'Still to get',
    },
    {
      id: 'quantity',
      header: 'Quantity',
      numeric: true,
      accessor: (r) => r.quantityMax,
      render: (r) =>
        r.quantityMin === r.quantityMax
          ? formatNumber(r.quantityMin)
          : `${formatNumber(r.quantityMin)}–${formatNumber(r.quantityMax)}`,
    },
    {
      id: 'rate',
      header: 'Rate per permit',
      numeric: true,
      sortable: true,
      accessor: (r) => r.rarity.num / r.rarity.den,
      render: (r) => rateText(r.rarity),
    },
    {
      id: 'expected',
      header: 'Expected permits',
      numeric: true,
      sortable: true,
      accessor: (r) => expectedPermits(r.rarity),
      render: (r) => formatNumber(Math.round(expectedPermits(r.rarity))),
    },
    {
      id: 'price',
      header: 'Price each (gp)',
      numeric: true,
      sortable: true,
      accessor: (r) => r.price?.high,
      render: (r) => <Gp value={r.price?.high} />,
    },
    {
      id: 'notes',
      header: 'Wiki notes',
      render: (r) => <div className={tabClasses.wrapCell}>{r.notes.join(' ') || '—'}</div>,
    },
    {
      id: 'wiki',
      header: 'Link',
      render: (r) => (
        <span className={classes.cellLink}>
          <WikiLink href={r.wikiUrl}>Wiki</WikiLink>
        </span>
      ),
    },
  ];
}

/** Fishing → Tempoross: XP at the player's level, permits for a score, and the unique rewards. */
export default function TemporossTab({ profile }: HubTabProps) {
  const owned = profile.done.fishing ?? NO_TICKS;
  const { level, known } = playerSkill(profile, 'fishing');
  const [harpoon, setHarpoon] = useState<Harpoon>('regular');
  const [typedPoints, setTypedPoints] = useState<number | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);

  const q = useQuery(FishingTemporossQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.fishingHub.tempoross;
  const rewardCols = useMemo(() => rewardColumns(owned), [owned]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The Tempoross data didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading Tempoross" tiles={4} />
    );
  }
  const { permits: rule, rewards, rates } = data;
  const uniques = rewards.filter((r) => r.collectable);
  const firstUnique = uniques.find((r) => !owned[rewardTick(r.id)]) ?? uniques[0];
  const target = uniques.find((r) => r.id === pickedId) ?? firstUnique;
  if (!rule || !target || rates.length === 0)
    return <NotSynced title="No Tempoross data yet" what="The Tempoross data" />;

  const harpoonName = HARPOONS.find((h) => h.value === harpoon)!.label;
  const xpTile = (cooking: boolean) => {
    const row = known
      ? rowAtLevel(
          rates.filter((r) => r.cooking === cooking),
          level,
        )
      : null;
    const xp = row?.xpPerHour[harpoon];
    return (
      <StatTile
        label={cooking ? 'XP per hour, cooking' : 'XP per hour, not cooking'}
        value={xp == null ? '—' : formatNumber(xp)}
        hint={
          !known
            ? 'Your Fishing level is not known'
            : !row
              ? 'Tempoross needs level 35 Fishing'
              : xp == null
                ? `The Wiki lists no ${harpoonName.toLowerCase()} rate at level ${row.level}`
                : `${harpoonName}, Wiki rate for level ${row.level}${row.level === level ? '' : ', the nearest listed at or below yours'}`
        }
      />
    );
  };

  const points = typedPoints ?? rule.firstPoints;
  const { sure, chance } = permitsFor(points, rule);
  const perGame = sure + chance;
  const expected = expectedPermits(target.rarity);
  const action = known ? data.xpPerAction.find((a) => a.level === level) : undefined;

  return (
    <div className={tabClasses.stack}>
      {!known && <LevelUnknownNotice skill="Fishing" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the Tempoross data"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Your rates">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Permits depend on points, not on your level. The Wiki gives no permits per hour by
            level, so type the points you usually score.
          </p>
          <div className={tabClasses.toolbar}>
            <Select
              label="Harpoon"
              data={HARPOONS}
              value={harpoon}
              onChange={(v) => v && setHarpoon(v as Harpoon)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <NumberInput
              label="Points per game"
              min={0}
              max={rule.maxPoints}
              step={rule.stepPoints}
              allowDecimal={false}
              thousandSeparator=","
              clampBehavior="strict"
              value={points}
              onChange={(v) => {
                const n = Number(v);
                if (v !== '' && Number.isInteger(n) && n >= 0 && n <= rule.maxPoints)
                  setTypedPoints(n);
              }}
            />
            <Select
              className={tabClasses.grow}
              label="Unique"
              data={uniques.map((r) => ({
                value: r.id,
                label: `${r.name} (${rateText(r.rarity)})`,
              }))}
              value={target.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
          </div>
          <div className={classes.tiles}>
            {xpTile(false)}
            {xpTile(true)}
            <StatTile
              label="Reward permits per game"
              value={sure}
              hint={
                sure === 0
                  ? `The first permit needs ${formatNumber(rule.firstPoints)} points`
                  : `Guaranteed${chance > 0 ? `, with a ${percent(chance)} chance of one more` : ''}`
              }
            />
            <StatTile
              label={`Expected permits for ${target.name}`}
              value={formatNumber(Math.round(expected))}
              hint={
                perGame > 0
                  ? `About ${formatNumber(Math.ceil(expected / perGame))} games at this score`
                  : 'This score gives no permits'
              }
            />
          </div>
          <p className={tabClasses.count}>
            Expected permits treats every permit as an independent roll.{' '}
            {percent(chanceWithin(target.rarity, Math.round(expected)))} of players have the drop by
            then.
            {action &&
              ` At level ${action.level}, one action gives ${formatXp(action.catching)} XP for catching, ${formatXp(action.loading)} for loading the crate and ${formatXp(action.spiritPool)} at the spirit pool.`}
          </p>
        </div>
      </Panel>

      <Panel title="Unique rewards">
        <div className={tabClasses.panelBody}>
          <p className={tabClasses.count}>
            {uniques.filter((r) => owned[rewardTick(r.id)]).length} of {uniques.length} owned,
            ticked by hand
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Tempoross unique rewards"
            columns={rewardCols}
            rows={rewards}
            rowKey={(r) => r.id}
            minWidth={1000}
          />
        </div>
      </Panel>

      {[false, true].map((cooking) => {
        const rows = rates.filter((r) => r.cooking === cooking);
        const current = known ? rowAtLevel(rows, level) : null;
        const notes = rows.filter((r) => r.note).map((r) => `Level ${r.level}: ${r.note}`);
        return (
          <Panel
            key={String(cooking)}
            title={cooking ? 'XP per hour, cooking' : 'XP per hour, not cooking'}
          >
            <div className={tabClasses.panelBody}>
              <DataTable
                caption={cooking ? 'XP per hour when cooking' : 'XP per hour when not cooking'}
                columns={RATE_COLUMNS}
                rows={rows}
                rowKey={(r) => r.level}
                rowState={(r) => (r === current ? 'selected' : null)}
                minWidth={640}
              />
              {notes.length > 0 && <p className={tabClasses.count}>{notes.join(' ')}</p>}
            </div>
          </Panel>
        );
      })}

      <Panel title="Reward points">
        <div className={tabClasses.panelBody}>
          <p className={tabClasses.count}>
            {formatNumber(rule.firstPoints)} points give the first permit and every{' '}
            {formatNumber(rule.stepPoints)} after that one more, up to{' '}
            {formatNumber(rule.maxPoints)} points a game.
          </p>
          <DataTable
            caption="Tempoross reward points"
            columns={POINT_COLUMNS}
            rows={data.points}
            rowKey={(p) => `${p.activity} ${p.per}`}
          />
        </div>
      </Panel>
    </div>
  );
}
