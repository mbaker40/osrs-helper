import { NumberInput, Skeleton } from '@mantine/core';
import { EmptyState } from '../../components';
import { MAX_LEVEL } from '../../lib/xp';
import tabClasses from '../tabs/tabs.module.css';
import classes from './hitpoints.module.css';

/** The loading shape shared by both tabs: a row of tiles over a block. */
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
            <code>pnpm sync:hitpoints</code>
          </p>
        </>
      }
    />
  );
}

/** A whole number within limits. Ignores anything else that is typed. */
export function WholeInput({
  label,
  ariaLabel,
  value,
  min,
  max = MAX_LEVEL,
  suffix,
  onChange,
}: {
  label: string;
  ariaLabel?: string;
  value: number;
  min: number;
  max?: number;
  suffix?: string;
  onChange: (n: number) => void;
}) {
  return (
    <NumberInput
      label={label}
      aria-label={ariaLabel}
      w={112}
      min={min}
      max={max}
      suffix={suffix}
      allowDecimal={false}
      clampBehavior="strict"
      value={value}
      onChange={(v) => {
        const n = Number(v);
        if (v !== '' && Number.isInteger(n) && n >= min && n <= max) onChange(n);
      }}
    />
  );
}
