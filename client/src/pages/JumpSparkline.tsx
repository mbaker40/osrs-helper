/**
 * A row's price per timeline bucket as a small line, with the baseline week's price dashed and
 * the bucket the move started in marked. Untraded buckets are skipped, not drawn as zero.
 */
import { formatNumber } from '../lib/format';
import classes from './PriceJumpsPage.module.css';

const W = 96;
const H = 28;
const PAD = 2;

export function JumpSparkline({
  points,
  baseline,
  onset,
  direction,
  span,
}: {
  points: readonly (number | null)[];
  baseline: number;
  /** Index of the bucket the move started in. */
  onset: number | null;
  direction: 'up' | 'down';
  /** "the last 24 hours" or "the last 14 days", for the label. */
  span: string;
}) {
  const priced = points.flatMap((p, i) => (p == null ? [] : [{ i, p }]));
  if (priced.length < 2) return <span className={classes.noLine}>Too few trades</span>;
  const values = [...priced.map((x) => x.p), baseline];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = (i: number) => PAD + (i / Math.max(1, points.length - 1)) * (W - 2 * PAD);
  const y = (p: number) => (hi === lo ? H / 2 : PAD + (1 - (p - lo) / (hi - lo)) * (H - 2 * PAD));
  const line = priced.map(({ i, p }) => `${x(i).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  const first = priced[0]!.p;
  const last = priced[priced.length - 1]!.p;
  return (
    <svg
      className={classes.spark}
      data-direction={direction}
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Price over ${span}: from ${formatNumber(first)} to ${formatNumber(last)} gp; the week before averaged ${formatNumber(baseline)} gp`}
    >
      <line className={classes.sparkBase} x1={0} x2={W} y1={y(baseline)} y2={y(baseline)} />
      {onset != null && (
        <line className={classes.sparkOnset} x1={x(onset)} x2={x(onset)} y1={0} y2={H} />
      )}
      <polyline className={classes.sparkLine} points={line} />
    </svg>
  );
}
