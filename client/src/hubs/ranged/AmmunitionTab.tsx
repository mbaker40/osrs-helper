import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Skeleton, Switch } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { RangedAmmoKind, RangedAmmunitionQuery as AmmunitionData } from '../../gql/graphql';
import { RangedAmmunitionQuery } from '../../graphql/ranged';
import { formatDate } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  KIND_LABELS,
  boltPair,
  filterAmmo,
  firedByText,
  weaponOptions,
  type WeaponLike,
} from './ammunition';
import classes from './ranged.module.css';

type Data = AmmunitionData['rangedHub']['ammunition'];
type Ammo = Data['ammunition'][number];
type Effect = Data['enchantedBolts'][number];
type Bolt = Effect['bolts'][number];
type Device = Data['recovery'][number];

const met = (mine: number | null, needed: number) => (mine == null ? undefined : mine >= needed);
const RECOVERED = { yes: 'Yes', no: 'No', unknown: 'Not stated' } as const;
const recoveredText = (a: Ammo) =>
  a.recoverable == null ? RECOVERED.unknown : a.recoverable ? RECOVERED.yes : RECOVERED.no;

function ammoColumns(
  level: number | null,
  weapons: ReadonlyMap<string, WeaponLike>,
): DataTableColumn<Ammo>[] {
  return [
    {
      id: 'name',
      header: 'Ammunition',
      sortable: true,
      accessor: (a) => a.name,
      render: (a) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={a.wikiUrl}>{a.name}</WikiLink>
          {a.skillReqs.length > 0 && (
            <span className={tabClasses.subline}>
              Also needs {a.skillReqs.map((r) => `${skillName(r.skill)} ${r.level}`).join(', ')}
            </span>
          )}
          {a.note && <span className={tabClasses.subline}>{a.note}</span>}
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Ranged level',
      numeric: true,
      sortable: true,
      accessor: (a) => a.level,
      render: (a) =>
        a.level == null ? (
          '—'
        ) : (
          <Level level={a.level} met={met(level, a.level)} variant="inline" />
        ),
    },
    {
      id: 'strength',
      header: 'Ranged strength',
      numeric: true,
      sortable: true,
      accessor: (a) => a.rangedStrength,
      render: (a) => (
        <>
          {a.rangedStrength == null ? '—' : `+${a.rangedStrength}`}
          {a.maxHit != null && <span className={tabClasses.subline}>max hit {a.maxHit}</span>}
          {!!a.rangedAttack && (
            <span className={tabClasses.subline}>+{a.rangedAttack} accuracy</span>
          )}
        </>
      ),
    },
    {
      id: 'weapons',
      header: 'Fired by',
      render: (a) => (
        <div className={tabClasses.midCell}>{firedByText(a, weapons) || 'Varies'}</div>
      ),
    },
    {
      id: 'price',
      header: 'GE price (gp)',
      numeric: true,
      sortable: true,
      accessor: (a) => a.price?.high,
      render: (a) => <Gp value={a.price?.high} full />,
    },
    {
      id: 'gpPerStrength',
      header: 'GP per strength',
      numeric: true,
      sortable: true,
      accessor: (a) => a.gpPerStrength,
      render: (a) => <Gp value={a.gpPerStrength} decimals={2} />,
    },
    {
      id: 'recoverable',
      header: 'Recoverable',
      sortable: true,
      accessor: recoveredText,
    },
  ];
}

function BoltPrice({ bolt }: { bolt: Bolt | null }) {
  if (!bolt) return <>—</>;
  return (
    <>
      <WikiLink href={bolt.wikiUrl}>
        <span className="visually-hidden">{bolt.name}: </span>
        <Gp value={bolt.price?.high} full />
      </WikiLink>
      <span className={tabClasses.subline}>+{bolt.rangedStrength}</span>
    </>
  );
}

const percent = (n: number | null | undefined) => (n == null ? 'None' : String(n));

function effectColumns(magic: number | null, diary: boolean): DataTableColumn<Effect>[] {
  const pvm = (e: Effect) => (diary ? e.chancePvmDiary : e.chancePvm);
  const pvp = (e: Effect) => (diary ? e.chancePvpDiary : e.chancePvp);
  return [
    {
      id: 'effect',
      header: 'Bolts and effect',
      sortable: true,
      accessor: (e) => boltPair(e.bolts).plain?.name ?? e.effect,
      render: (e) => (
        <div className={tabClasses.wrapCell}>
          <strong>{boltPair(e.bolts).plain?.name ?? e.effect}</strong>
          <span className={tabClasses.subline}>
            {e.effect}: {e.description}
          </span>
        </div>
      ),
    },
    {
      id: 'pvm',
      header: 'Monsters (%)',
      numeric: true,
      sortable: true,
      accessor: pvm,
      render: (e) => percent(pvm(e)),
    },
    {
      id: 'pvp',
      header: 'Players (%)',
      numeric: true,
      sortable: true,
      accessor: pvp,
      render: (e) => percent(pvp(e)),
    },
    {
      id: 'bypass',
      header: 'Skips accuracy roll',
      sortable: true,
      accessor: (e) => (e.bypassesAccuracy ? 'Yes' : 'No'),
    },
    {
      id: 'magic',
      header: 'Magic level',
      numeric: true,
      sortable: true,
      accessor: (e) => e.magicLevel,
      render: (e) => <Level level={e.magicLevel} met={met(magic, e.magicLevel)} variant="inline" />,
    },
    {
      id: 'plain',
      header: 'Gem bolts (gp)',
      numeric: true,
      sortable: true,
      accessor: (e) => boltPair(e.bolts).plain?.price?.high,
      render: (e) => <BoltPrice bolt={boltPair(e.bolts).plain} />,
    },
    {
      id: 'dragon',
      header: 'Dragon bolts (gp)',
      numeric: true,
      sortable: true,
      accessor: (e) => boltPair(e.bolts).dragon?.price?.high,
      render: (e) => <BoltPrice bolt={boltPair(e.bolts).dragon} />,
    },
  ];
}

const deviceColumns = (level: number | null): DataTableColumn<Device>[] => [
  {
    id: 'name',
    header: 'Device',
    accessor: (d) => d.name,
    render: (d) => <WikiLink href={d.wikiUrl}>{d.name}</WikiLink>,
  },
  {
    id: 'level',
    header: 'Ranged level',
    numeric: true,
    accessor: (d) => d.level,
    render: (d) => <Level level={d.level} met={met(level, d.level)} variant="inline" />,
  },
  { id: 'rate', header: 'Recovered (%)', numeric: true, accessor: (d) => d.recoveryRate },
  { id: 'uses', header: 'Uses per item', numeric: true, accessor: (d) => d.uses },
];

/** Ranged → Ammunition: what to fire, from what, at what cost, and what enchanted bolts do. */
export default function AmmunitionTab({ profile }: HubTabProps) {
  const ranged = playerSkill(profile, 'ranged');
  const magicSkill = playerSkill(profile, 'magic');
  const level = ranged.known ? ranged.level : null;
  const magic = magicSkill.known ? magicSkill.level : null;
  const [kind, setKind] = useState<RangedAmmoKind | null>(null);
  const [weapon, setWeapon] = useState<string | null>(null);
  const [usableOnly, setUsableOnly] = useState(false);
  const [diary, setDiary] = useState(false);

  const q = useQuery(RangedAmmunitionQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.rangedHub.ammunition;

  const weapons = useMemo(() => new Map(data?.weapons.map((w) => [w.name, w])), [data]);
  const options = useMemo(() => weaponOptions(data?.weapons ?? []), [data]);
  const rows = useMemo(
    () =>
      filterAmmo(data?.ammunition ?? [], {
        kind,
        weapon,
        usableOnly: usableOnly && level != null,
        levelOf: (skill) => {
          const s = playerSkill(profile, skill);
          return s.known ? s.level : null;
        },
      }),
    [data, kind, weapon, usableOnly, level, profile],
  );
  const ammoCols = useMemo(() => ammoColumns(level, weapons), [level, weapons]);
  const effectCols = useMemo(() => effectColumns(magic, diary), [magic, diary]);
  const deviceCols = useMemo(() => deviceColumns(level), [level]);

  const lost = (data?.ammunition ?? [])
    .filter((a) => a.recoverable === false)
    .map((a) => a.name)
    .join(', ');

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The ammunition list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <div className={tabClasses.stack} aria-busy="true" aria-label="Loading ammunition">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className={classes.blockSkeleton} />
        ))}
      </div>
    );
  }
  if (data.ammunition.length === 0) {
    return (
      <EmptyState
        title="No ammunition data yet"
        description={
          <>
            <p>The ammunition list is generated from the OSRS Wiki. To create it:</p>
            <p className={tabClasses.command}>
              <code>pnpm sync:ranged</code>
            </p>
          </>
        }
      />
    );
  }

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Ranged" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the ammunition list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Ammunition">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Type"
              placeholder="Any type"
              data={Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))}
              value={kind}
              onChange={(v) => setKind(v as RangedAmmoKind | null)}
              clearable
            />
            <Select
              className={tabClasses.grow}
              label="Weapon"
              placeholder="Any weapon"
              data={options}
              value={weapon}
              onChange={setWeapon}
              clearable
              searchable
              nothingFoundMessage="No weapon with that name"
            />
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Usable at my levels"
              checked={level != null && usableOnly}
              disabled={level == null}
              onChange={(e) => setUsableOnly(e.currentTarget.checked)}
            />
          </div>
          <p className={classes.lead}>
            Ranged level is what the weakest weapon that fires it needs, or what throwing it needs.
            Prices are what you pay to buy one now; buying has no Grand Exchange tax.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {data.ammunition.length}
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Ammunition with Ranged strength and prices"
            columns={ammoCols}
            rows={rows}
            rowKey={(a) => a.id}
            maxHeight="70vh"
            minWidth={880}
            empty={
              <EmptyState
                headingLevel={3}
                title="No ammunition matches"
                description="Clear the type or weapon, or turn off the level filter."
              />
            }
          />
        </div>
      </Panel>

      <Panel title="Enchanted bolts">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Hard Kandarin Diary done"
              checked={diary}
              onChange={(e) => setDiary(e.currentTarget.checked)}
            />
          </div>
          <p className={classes.lead}>
            The Armadyl crossbow&apos;s special attack doubles the base chance for one shot, and the
            Zaryte crossbow&apos;s guarantees the effect if it hits.
          </p>
          <DataTable
            caption="Enchanted bolt effects and activation chances"
            columns={effectCols}
            rows={data.enchantedBolts}
            rowKey={(e) => e.id}
            minWidth={880}
          />
        </div>
      </Panel>

      <Panel title="Recovering ammunition">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Ava&apos;s devices bring back arrows, bolts, darts and javelins as you fire, but not
            while you wear a metal body.
            {lost && ` Always lost: ${lost}.`}
          </p>
          <DataTable
            caption="Ava's devices"
            columns={deviceCols}
            rows={data.recovery}
            rowKey={(d) => d.name}
          />
        </div>
      </Panel>
    </div>
  );
}
