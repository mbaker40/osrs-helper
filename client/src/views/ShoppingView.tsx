import { useQuery } from '@apollo/client/react';
import {
  Alert,
  Badge,
  Group,
  List,
  Loader,
  NumberInput,
  ScrollArea,
  Stack,
  Table,
  Text,
  Tooltip,
} from '@mantine/core';
import { ShoppingQuery } from '../graphql/operations';
import { usePlanInput } from '../hooks/usePlan';
import { Panel } from '../components/Panel';
import { setState, useStore } from '../state/store';

const gp = (n: number) =>
  n >= 10_000_000
    ? `${(n / 1_000_000).toFixed(1)}m`
    : n >= 100_000
      ? `${Math.round(n / 1000)}k`
      : n.toLocaleString();

function age(unix: number | null | undefined) {
  if (!unix) return '';
  const mins = Math.round((Date.now() / 1000 - unix) / 60);
  return mins < 60 ? `${mins} min ago` : `${Math.round(mins / 60)} hr ago`;
}

export function ShoppingView() {
  const s = useStore();
  const input = usePlanInput();
  const q = useQuery(ShoppingQuery, { variables: { input }, fetchPolicy: 'cache-and-network' });
  const shop = (q.data ?? q.previousData)?.plan.shopping;
  const total = shop?.lines.reduce((sum, l) => sum + (l.total ?? 0), 0) ?? 0;
  const unpriced = shop?.lines.filter((l) => l.total == null) ?? [];

  return (
    <Stack gap="md">
      <Panel
        title="Shopping list"
        right={
          <NumberInput
            id="lookahead"
            aria-label="Levels to look ahead"
            label="Levels ahead"
            min={0}
            max={30}
            w={130}
            value={s.lookahead}
            onChange={(v) => setState({ lookahead: Math.max(0, Math.min(30, Number(v) || 0)) })}
          />
        }
      >
        {!shop ? (
          <Loader color="gold" />
        ) : (
          <Stack gap="sm">
            <Text>
              Everything to build from level {shop.fromLevel} to {shop.toLevel}, minus what you have
              ticked as built. Hull and keel parts are shown as the planks and bars they're made
              from.
            </Text>
            <Group gap="xs">
              <Text size="xl" fw={600} className="gold">
                ≈ {gp(total)} coins
              </Text>
              <Text size="sm" c="dark.2">
                at the latest Grand Exchange prices
              </Text>
            </Group>
            {unpriced.length > 0 && (
              <Alert color="dark" variant="outline" p="xs">
                No GE price for {unpriced.map((l) => l.item).join(', ')} (untradeable, or not traded
                recently).
              </Alert>
            )}
            <ScrollArea type="auto">
              <Table striped highlightOnHover verticalSpacing={6} miw={560}>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Item</Table.Th>
                    <Table.Th ta="right">Amount</Table.Th>
                    <Table.Th ta="right">Each</Table.Th>
                    <Table.Th ta="right">Total</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {shop.lines.map((l) => (
                    <Table.Tr key={l.item}>
                      <Table.Td>
                        <Tooltip label={`For: ${l.forUpgrades.join('; ')}`}>
                          <Text span fw={600} style={{ cursor: 'help' }}>
                            {l.item}
                          </Text>
                        </Tooltip>
                      </Table.Td>
                      <Table.Td ta="right">{l.quantity.toLocaleString()}</Table.Td>
                      <Table.Td ta="right">
                        {l.price?.high != null ? (
                          <Tooltip label={`Last bought ${age(l.price.highTime)}`}>
                            <span>{l.price.high.toLocaleString()}</span>
                          </Tooltip>
                        ) : (
                          '—'
                        )}
                      </Table.Td>
                      <Table.Td ta="right">{l.total != null ? gp(l.total) : '—'}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </ScrollArea>
          </Stack>
        )}
      </Panel>
      {shop && shop.upgrades.length > 0 && (
        <Panel title="What this buys">
          <List spacing={4}>
            {shop.upgrades.map((u) => (
              <List.Item key={u.id}>
                <Badge color="gold" mr="xs">
                  {u.sailing}
                </Badge>
                {u.label}
              </List.Item>
            ))}
          </List>
        </Panel>
      )}
      {q.error && <Text c="blood.4">{q.error.message}</Text>}
    </Stack>
  );
}
