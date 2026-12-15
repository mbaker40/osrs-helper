import type { ReactNode } from 'react';
import { Button } from '@mantine/core';
import { RefreshIcon, WarningIcon } from './icons';
import classes from './State.module.css';

export interface ErrorStateProps {
  title?: string;
  /** What went wrong, in plain words. An Error's message is used as is. */
  error?: Error | string | null;
  description?: ReactNode;
  /** Shows a "Try again" button. */
  onRetry?: () => void;
  retrying?: boolean;
  headingLevel?: 2 | 3 | 4;
  /** Tighter layout for narrow places such as the sidebar. */
  compact?: boolean;
}

/** Shown in place of content that failed to load. Announced to screen readers. */
export function ErrorState({
  title = 'Something went wrong',
  error,
  description,
  onRetry,
  retrying,
  headingLevel = 2,
  compact,
}: ErrorStateProps) {
  const Heading = `h${headingLevel}` as 'h2';
  const message = typeof error === 'string' ? error : error?.message;
  return (
    <div
      className={classes.state}
      data-tone="danger"
      data-compact={compact || undefined}
      role="alert"
    >
      <Heading className={classes.title}>
        <WarningIcon className={classes.icon} />
        {title}
      </Heading>
      {(description || message) && (
        <div className={classes.description}>{description ?? message}</div>
      )}
      {onRetry && (
        <div className={classes.action}>
          <Button onClick={onRetry} loading={retrying} leftSection={<RefreshIcon />}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

/** Turns a failed GraphQL request into words a player can act on. */
export function describeLoadError(error: { message: string } | null | undefined): string {
  if (!error) return '';
  if (/failed to fetch|networkerror|load failed|status code 5|ECONNREFUSED/i.test(error.message)) {
    return "The osrs-helper server can't be reached. Start it with pnpm dev, then try again.";
  }
  return error.message;
}
