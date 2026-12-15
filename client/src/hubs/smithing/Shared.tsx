import { Skeleton } from '@mantine/core';
import { EmptyState, Gp } from '../../components';
import { Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { Range } from './blastfurnace';
import classes from './smithing.module.css';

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
            <code>pnpm sync:smithing</code>
          </p>
        </>
      }
    />
  );
}

/** Usable or locked by Smithing level; a dash while the level is unknown. */
export function LevelStatus({ level, needed }: { level: number | null; needed: number }) {
  if (level == null) return <>—</>;
  return level >= needed ? (
    <Status tone="success">Usable</Status>
  ) : (
    <Status tone="danger">Needs level {needed}</Status>
  );
}

export const met = (level: number | null, needed: number) =>
  level == null ? undefined : level >= needed;

/** A profit range, signed at both ends. */
export function GpRange({ range }: { range: Range | null }) {
  if (!range) return <Gp value={null} />;
  if (range.low === range.high) return <Gp value={range.low} signed />;
  return (
    <span>
      <Gp value={range.low} signed /> to <Gp value={range.high} signed />
    </span>
  );
}
