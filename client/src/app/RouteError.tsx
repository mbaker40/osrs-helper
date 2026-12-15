import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { Button } from '@mantine/core';
import { ErrorState, useDocumentTitle } from '../components';

/** Route-level error boundary: a page threw while rendering. The shell around it stays up. */
export function RouteError({ standalone }: { standalone?: boolean }) {
  const error = useRouteError();
  useDocumentTitle('Something went wrong');
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unknown error';
  const body = (
    <>
      <h1 className="visually-hidden">Something went wrong</h1>
      <ErrorState
        title="This page hit a problem"
        description={
          <>
            <p>
              Your saved progress is not affected. Reload the page; if it keeps happening, the
              details below say what failed.
            </p>
            <p>
              <code>{message}</code>
            </p>
          </>
        }
        onRetry={() => window.location.reload()}
      />
      <p style={{ marginTop: 'var(--space-16)' }}>
        <Button component={Link} to="/">
          Go to Overview
        </Button>
      </p>
    </>
  );
  return standalone ? (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: 'var(--space-48) var(--space-16)' }}>
      {body}
    </main>
  ) : (
    body
  );
}
