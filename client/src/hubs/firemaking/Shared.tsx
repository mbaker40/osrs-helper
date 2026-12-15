import { NumberInput, Skeleton } from '@mantine/core';
import { EmptyState } from '../../components';
import { MAX_LEVEL } from '../../lib/xp';
import tabClasses from '../tabs/tabs.module.css';
import classes from './firemaking.module.css';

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
            <code>pnpm sync:firemaking</code>
          </p>
        </>
      }
    />
  );
}

/** The goal level input shared by the planners. Ignores anything that is not a level. */
export function GoalInput({ goal, onChange }: { goal: number; onChange: (level: number) => void }) {
  return (
    <NumberInput
      label="Goal level"
      aria-label="Firemaking goal level"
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
