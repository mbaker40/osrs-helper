import { NumberInput, Skeleton } from '@mantine/core';
import { EmptyState, Level, WikiLink, type DataTableColumn } from '../../components';
import { MAX_LEVEL } from '../../lib/xp';
import { Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import classes from './crafting.module.css';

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
          <p>{what} generated from the OSRS Wiki. To create it:</p>
          <p className={tabClasses.command}>
            <code>pnpm sync:crafting</code>
          </p>
        </>
      }
    />
  );
}

/** Name, level and status: the first columns of every item table here. */
export function itemColumns<T extends { name: string; wikiUrl: string; level: number }>(
  header: string,
  level: number | null,
): DataTableColumn<T>[] {
  return [
    {
      id: 'name',
      header,
      render: (r) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={r.wikiUrl}>{r.name}</WikiLink>
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Crafting level',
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
          <Status tone="success">Usable</Status>
        ) : (
          <Status tone="danger">Needs {r.level}</Status>
        ),
    },
  ];
}

/** "1 Opal, 1 Silver bar"; a fifth of a spool reads "0.2 Thread". */
export const listInputs = (inputs: readonly { item: string; quantity: number }[]) =>
  inputs
    .map((i) => `${i.quantity.toLocaleString('en-GB', { maximumFractionDigits: 2 })} ${i.item}`)
    .join(', ');

/** The goal level input. Ignores anything that is not a level. */
export function GoalInput({ goal, onChange }: { goal: number; onChange: (level: number) => void }) {
  return (
    <NumberInput
      label="Goal level"
      aria-label="Crafting goal level"
      w={112}
      min={2}
      max={MAX_LEVEL}
      allowDecimal={false}
      clampBehavior="strict"
      value={goal}
      onChange={(v) => {
        const n = Number(v);
        if (v !== '' && Number.isInteger(n) && n >= 2 && n <= MAX_LEVEL) onChange(n);
      }}
    />
  );
}
