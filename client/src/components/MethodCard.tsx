import { Alert, Badge, Group, Stack, Text } from '@mantine/core';
import type { MethodFieldsFragment } from '../gql/graphql';
import { Panel } from './Panel';

interface Props {
  label: string;
  method: MethodFieldsFragment;
  hot?: boolean;
  compact?: boolean;
}

export function MethodCard({ label, method, hot, compact }: Props) {
  const blocked = method.blockedBy.length > 0;
  return (
    <Panel hot={hot} title={label} right={<Badge color="gold">{method.rate}</Badge>}>
      <Stack gap={6}>
        <Text fw={600} size="lg">
          {method.title}
        </Text>
        {!compact && method.detail && <Text size="sm">{method.detail}</Text>}
        {method.estimated && !compact && (
          <Text size="xs" c="dark.2">
            Rate is a rough estimate.
          </Text>
        )}
        {blocked && (
          <Alert color="blood" variant="light" p="xs" title="Not ready yet">
            <Text size="sm">Missing: {method.blockedBy.join(', ')}.</Text>
            {method.fallback && <Text size="sm">Meanwhile: {method.fallback}.</Text>}
          </Alert>
        )}
        {compact && !blocked && (
          <Group gap={4}>
            <Text size="xs" c="dark.2">
              Ready to go
            </Text>
          </Group>
        )}
      </Stack>
    </Panel>
  );
}
