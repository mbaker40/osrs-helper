import classes from './Level.module.css';

export interface LevelProps {
  /** Current level. Null or undefined renders a dash. */
  level: number | null | undefined;
  /** Renders "70/99". */
  of?: number;
  /** Requirement to compare against: met shows a tick, unmet a cross, each with hidden text. */
  required?: number;
  /**
   * Overrides the met/unmet mark. Use it when `level` is itself the requirement being shown and
   * the comparison is against something else: `<Level level={req} met={myLevel >= req} />`.
   */
  met?: boolean;
  /** Pixel face at 16px (the default) or inherit the surrounding sans text. */
  variant?: 'pixel' | 'inline';
}

/** A skill level, optionally against a goal or a requirement. */
export function Level({ level, of, required, met: metProp, variant = 'pixel' }: LevelProps) {
  if (level == null) {
    return (
      <span className={classes.level} data-variant={variant} aria-label="Level unknown">
        —
      </span>
    );
  }
  const met = metProp ?? (required == null ? undefined : level >= required);
  return (
    <span className={classes.level} data-variant={variant} data-met={met}>
      {met != null && (
        <>
          <span aria-hidden="true">{met ? '✓ ' : '✗ '}</span>
          <span className="visually-hidden">{met ? 'Met: ' : 'Not met: '}</span>
        </>
      )}
      {level}
      {of != null && <span className={classes.of}>/{of}</span>}
    </span>
  );
}
