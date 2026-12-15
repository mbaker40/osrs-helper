import { Skeleton } from '@mantine/core';
import { DataTable, EmptyState, Gp, Level, type DataTableColumn } from '../../components';
import { formatNumber } from '../../lib/format';
import { geTax } from '../../lib/ge';
import { Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import classes from './thieving.module.css';

/** The loading shape shared by the three tabs: a row of tiles over a block. */
export function TabSkeleton({ label, tiles }: { label: string; tiles: number }) {
  return (
    <div className={tabClasses.stack} aria-busy="true" aria-label={label}>
      <div className={classes.tiles}>
        {Array.from({ length: tiles }, (_, i) => (
          <Skeleton key={i} className={classes.tileSkeleton} />
        ))}
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className={classes.tileSkeleton} />
      ))}
    </div>
  );
}

/** Shown when a snapshot has not been generated yet. */
export function NotSynced({ title, what }: { title: string; what: string }) {
  return (
    <EmptyState
      title={title}
      description={
        <>
          <p>{what} is generated from the OSRS Wiki. To create it:</p>
          <p className={tabClasses.command}>
            <code>pnpm sync:thieving</code>
          </p>
        </>
      }
    />
  );
}

/** Keeps the decimals of XP and odds: 353.3, 78.5, 4,200. */
export const exact = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

/** Level and status columns. An unknown level gets a dash, not "locked". */
export function levelColumns<T extends { level: number }>(
  level: number | null,
): DataTableColumn<T>[] {
  return [
    {
      id: 'level',
      header: 'Level',
      numeric: true,
      sortable: true,
      accessor: (r) => r.level,
      render: (r) => (
        <Level
          level={r.level}
          met={level == null ? undefined : level >= r.level}
          variant="inline"
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (r) =>
        level == null ? (
          '—'
        ) : level >= r.level ? (
          <Status tone="success">Level met</Status>
        ) : (
          <Status tone="danger">Needs {r.level}</Status>
        ),
    },
  ];
}

/** What you keep from selling one now: the latest sell price less the Grand Exchange tax. */
export const sellValue = (price: { low?: number | null } | null | undefined, name: string) =>
  price?.low == null ? null : price.low - geTax(price.low, name);

interface Loot {
  name: string;
  quantityMin: number;
  quantityMax: number;
  noted: boolean;
  rarity: string;
  altRarity?: string | null;
  oneIn?: number | null;
  version: string;
  price?: { low?: number | null } | null;
}

const LOOT_COLUMNS: DataTableColumn<Loot>[] = [
  {
    id: 'item',
    header: 'Item',
    sortable: true,
    accessor: (l) => l.name,
    render: (l) => (
      <div className={tabClasses.nameCell}>
        {l.name}
        {l.noted && ' (noted)'}
        {l.version && <span className={tabClasses.subline}>{l.version}</span>}
      </div>
    ),
  },
  {
    id: 'quantity',
    header: 'Quantity',
    numeric: true,
    accessor: (l) => l.quantityMax,
    render: (l) =>
      l.quantityMin === l.quantityMax
        ? formatNumber(l.quantityMin)
        : `${formatNumber(l.quantityMin)}–${formatNumber(l.quantityMax)}`,
  },
  {
    id: 'rarity',
    header: 'Chance',
    numeric: true,
    sortable: true,
    accessor: (l) => l.oneIn,
    render: (l) => (
      <span className={tabClasses.nowrap}>
        {l.rarity}
        {l.altRarity && ` to ${l.altRarity}`}
      </span>
    ),
  },
  {
    id: 'price',
    header: 'Sells for (gp each)',
    numeric: true,
    sortable: true,
    accessor: (l) => sellValue(l.price, l.name),
    render: (l) => <Gp value={sellValue(l.price, l.name)} full />,
  },
];

export function LootTable({ of, loot }: { of: string; loot: readonly Loot[] }) {
  return (
    <>
      <DataTable
        caption={`Loot from ${of}`}
        columns={LOOT_COLUMNS}
        rows={loot}
        rowKey={(l) => `${l.name} ${l.quantityMin} ${l.rarity} ${l.version}`}
        maxHeight="50vh"
        minWidth={480}
      />
      <p className={tabClasses.count}>
        Latest sell price less the 2% Grand Exchange tax; a dash means it has no price there
      </p>
    </>
  );
}
