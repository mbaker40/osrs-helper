import classes from './ProgressBar.module.css';

export interface ProgressBarProps {
  /** Current value, between 0 and `max`. */
  value: number;
  /** Defaults to 1, so `value` can be a 0…1 fraction. */
  max?: number;
  /** Accessible name, e.g. "Progress to level 71". Required: the bar has no visible text. */
  label: string;
  /** Spoken value, e.g. "12,400 of 30,000 XP". Defaults to a percentage. */
  valueText?: string;
  size?: 'sm' | 'md';
  tone?: 'accent' | 'success';
}

/** Determinate progress. The track outline is 3:1 against every surface. */
export function ProgressBar({
  value,
  max = 1,
  label,
  valueText,
  size = 'md',
  tone = 'accent',
}: ProgressBarProps) {
  const fraction = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const percent = Math.round(fraction * 100);
  return (
    <div
      className={classes.track}
      data-size={size}
      data-tone={tone}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={valueText ?? `${percent}%`}
    >
      <div className={classes.fill} style={{ width: `${fraction * 100}%` }} />
    </div>
  );
}
