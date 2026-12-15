import { Link, useLocation } from 'react-router';
import { Button } from '@mantine/core';
import { spotlight } from '@mantine/spotlight';
import { EmptyState, PageHeader } from '../components';

export function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <>
      <PageHeader title="Page not found" />
      <EmptyState
        title="Nothing lives at this address"
        description={
          <>
            <code>{pathname}</code> is not a page in osrs-helper. It may have been mistyped, or the
            link is from an older version.
          </>
        }
        action={
          <span style={{ display: 'inline-flex', gap: 'var(--space-8)', flexWrap: 'wrap' }}>
            <Button component={Link} to="/">
              Go to Overview
            </Button>
            <Button onClick={() => spotlight.open()}>Search pages</Button>
          </span>
        }
      />
    </>
  );
}
