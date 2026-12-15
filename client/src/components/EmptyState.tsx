import type { ReactNode } from 'react';
import classes from './State.module.css';

export interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  /** A button or link that resolves the empty state. */
  action?: ReactNode;
  /** Heading level for the title, to fit the page outline. Defaults to h2. */
  headingLevel?: 2 | 3 | 4;
}

/** Shown in place of content that does not exist yet (not for errors: see ErrorState). */
export function EmptyState({ title, description, action, headingLevel = 2 }: EmptyStateProps) {
  const Heading = `h${headingLevel}` as 'h2';
  return (
    <div className={classes.state}>
      <Heading className={classes.title}>{title}</Heading>
      {description && <div className={classes.description}>{description}</div>}
      {action && <div className={classes.action}>{action}</div>}
    </div>
  );
}
