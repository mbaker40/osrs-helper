import type { ReactNode } from 'react';
import { Skeleton } from '@mantine/core';
import { EmptyState } from '../../components';
import tabClasses from '../tabs/tabs.module.css';
import classes from './woodcutting.module.css';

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
export function NotSynced({ title, what }: { title: string; what: ReactNode }) {
  return (
    <EmptyState
      title={title}
      description={
        <>
          <p>{what} is generated from the OSRS Wiki. To create it:</p>
          <p className={tabClasses.command}>
            <code>pnpm sync:woodcutting</code>
          </p>
        </>
      }
    />
  );
}

/** Quantities and item names, one per line: "10 Oak logs". A dash when there are none. */
export function ItemLines({
  entries,
  notes = [],
}: {
  entries: readonly { item: string; quantity: number }[];
  notes?: readonly string[];
}) {
  if (entries.length === 0 && notes.length === 0) return <>—</>;
  return (
    <div className={tabClasses.wrapCell}>
      {entries.map((e) => (
        <span key={e.item} className={tabClasses.subline}>
          {e.quantity.toLocaleString('en-GB')} × {e.item}
        </span>
      ))}
      {notes.map((n) => (
        <span key={n} className={tabClasses.subline}>
          {n}
        </span>
      ))}
    </div>
  );
}
