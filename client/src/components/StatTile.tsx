import type { ReactNode } from 'react';
import { ArrowDownIcon, ArrowUpIcon } from './icons';
import classes from './StatTile.module.css';

export interface StatTileProps {
  label: string;
  /** The headline figure, already formatted (pixel face, 32px; 48px with size="lg"). */
  value: ReactNode;
  /** Small text after the value, e.g. "XP" or "gp/hr". */
  unit?: string;
  /**
   * Change since some earlier point. The sign decides the arrow, the +/− and the colour, so
   * direction is never shown by colour alone. Zero renders as "no change".
   */
  delta?: number;
  /** Formats the absolute delta. Defaults to a grouped integer. */
  formatDelta?: (abs: number) => string;
  /** What the delta is measured against, e.g. "this week". */
  deltaLabel?: string;
  /** Set when a fall is the good direction (e.g. cost). Swaps the colours only. */
  invertDelta?: boolean;
  /** Muted line under the value. */
  hint?: ReactNode;
  size?: 'md' | 'lg';
}

/** A labelled key figure. */
export function StatTile({
  label,
  value,
  unit,
  delta,
  formatDelta = (n) => Math.round(n).toLocaleString('en-GB'),
  deltaLabel,
  invertDelta,
  hint,
  size = 'md',
}: StatTileProps) {
  const direction = delta == null || delta === 0 ? 'flat' : delta > 0 ? 'up' : 'down';
  const good = direction === 'flat' ? null : (direction === 'up') !== !!invertDelta;
  return (
    <div className={classes.tile}>
      <p className={classes.label}>{label}</p>
      <p className={classes.value} data-size={size}>
        {value}
        {unit && <span className={classes.unit}> {unit}</span>}
      </p>
      {delta != null && (
        <p
          className={classes.delta}
          data-tone={good == null ? 'neutral' : good ? 'success' : 'danger'}
        >
          {direction === 'up' && <ArrowUpIcon size={12} />}
          {direction === 'down' && <ArrowDownIcon size={12} />}
          <span>
            {direction === 'flat'
              ? 'No change'
              : `${direction === 'up' ? '+' : '−'}${formatDelta(Math.abs(delta))}`}
            {deltaLabel && ` ${deltaLabel}`}
          </span>
        </p>
      )}
      {hint && <p className={classes.hint}>{hint}</p>}
    </div>
  );
}
