import type { ReactNode } from 'react';
import { Skeleton } from '@mantine/core';
import { EmptyState } from '../../components';
import tabClasses from '../tabs/tabs.module.css';
import classes from './runecraft.module.css';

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
            <code>pnpm sync:runecraft</code>
          </p>
        </>
      }
    />
  );
}
