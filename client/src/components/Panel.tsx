import type { ReactNode } from 'react';
import classes from './Panel.module.css';

export interface PanelProps {
  /** Rendered as a heading (h2 unless `headingLevel` says otherwise). */
  title?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  /** Right-aligned slot in the title row: buttons, a count, a badge. */
  actions?: ReactNode;
  /** Gold edge for the one panel on a page that matters most. */
  emphasis?: boolean;
  /** Surface layer. A panel inside a panel should be one layer up (2 inside 1). */
  layer?: 1 | 2 | 3;
  /** Drop the body padding, e.g. around a DataTable that should touch the edges. */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}

/** A titled surface: the app's basic container. Use it as a region of a page, not for layout. */
export function Panel({
  title,
  headingLevel = 2,
  actions,
  emphasis,
  layer = 1,
  flush,
  className,
  children,
}: PanelProps) {
  const Heading = `h${headingLevel}` as 'h2';
  return (
    <section
      className={[classes.panel, className].filter(Boolean).join(' ')}
      data-layer={layer}
      data-emphasis={emphasis || undefined}
    >
      {(title || actions) && (
        <header className={classes.header}>
          {title && <Heading className={classes.title}>{title}</Heading>}
          {actions && <div className={classes.actions}>{actions}</div>}
        </header>
      )}
      <div className={classes.body} data-flush={flush || undefined}>
        {children}
      </div>
    </section>
  );
}
