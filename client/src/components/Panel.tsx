import type { ReactNode } from 'react';
import { Group, Paper, Title } from '@mantine/core';

interface Props {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  hot?: boolean;
  inset?: boolean;
}

/** A bevelled stone panel with a gold title, the app's basic building block. */
export function Panel({ title, right, children, hot, inset }: Props) {
  return (
    <Paper
      p="md"
      className={['stone-panel', hot && 'hot', inset && 'inset'].filter(Boolean).join(' ')}
    >
      {(title || right) && (
        <Group justify="space-between" mb="sm" wrap="wrap" gap="xs">
          {title && <Title order={3}>{title}</Title>}
          {right}
        </Group>
      )}
      {children}
    </Paper>
  );
}
