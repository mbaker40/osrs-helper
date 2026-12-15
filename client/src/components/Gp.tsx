import { abbreviateGp } from '../lib/format';
import classes from './Gp.module.css';

export interface GpProps {
  /** Amount in coins. Null or undefined renders a dash. */
  value: number | null | undefined;
  /** Show +/− and colour by direction (profit and loss). Zero stays neutral. */
  signed?: boolean;
  /** Show the full grouped number instead of k/m/b. */
  full?: boolean;
  /** Append " gp". Leave off in tables that name the unit in the column header. */
  unit?: boolean;
  /**
   * Show exactly this many decimal places instead of abbreviating, for small per-unit figures
   * such as GP per XP ("−3.25").
   */
  decimals?: number;
}

/** A coin amount: abbreviated (15.3k, 2.4m, 1.25b) with the exact value in the tooltip. */
export function Gp({ value, signed, full, unit, decimals }: GpProps) {
  if (value == null || Number.isNaN(value)) {
    return (
      <span className={classes.gp} aria-label="No price">
        —
      </span>
    );
  }
  const abs = Math.abs(value);
  const fixed =
    decimals != null
      ? abs.toLocaleString('en-GB', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : null;
  // With decimals, a value that rounds to zero is shown (and toned) as zero.
  const zero = fixed != null ? Number(abs.toFixed(decimals)) === 0 : value === 0;
  const exact =
    fixed != null
      ? `${value.toLocaleString('en-GB', { maximumFractionDigits: 4 })} gp`
      : `${Math.round(value).toLocaleString('en-GB')} gp`;
  const body = fixed ?? (full ? Math.round(abs).toLocaleString('en-GB') : abbreviateGp(abs));
  const sign = zero ? '' : value < 0 ? '−' : signed ? '+' : '';
  const tone = !signed || zero ? undefined : value > 0 ? 'gain' : 'loss';
  return (
    <span className={classes.gp} data-tone={tone} title={exact}>
      {sign}
      {body}
      {unit && ' gp'}
    </span>
  );
}
