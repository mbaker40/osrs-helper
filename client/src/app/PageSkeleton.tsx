import { Skeleton, Stack } from '@mantine/core';

/** Placeholder for a page that is still loading: the shape of a header and two panels. */
export function PageSkeleton() {
  return (
    <Stack gap="lg" aria-busy="true" aria-label="Loading page">
      <Stack gap="xs">
        <Skeleton height={40} width={280} />
        <Skeleton height={14} width="min(480px, 80%)" />
      </Stack>
      <Skeleton height={32} />
      <Skeleton height={160} />
      <Skeleton height={240} />
    </Stack>
  );
}
