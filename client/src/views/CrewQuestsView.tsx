import { Badge, Progress, ScrollArea, SimpleGrid, Stack, Table, Text } from '@mantine/core';
import type { PlanQuery } from '../gql/graphql';
import { CheckRow } from '../components/CheckRow';
import { Panel } from '../components/Panel';

type Plan = PlanQuery['plan'];

const STATUS: Record<string, { label: string; color: string; variant: string }> = {
  done: { label: 'Done', color: 'gold', variant: 'filled' },
  now: { label: 'Do now', color: 'blood', variant: 'filled' },
  blocked: { label: 'Missing reqs', color: 'blood', variant: 'outline' },
  upcoming: { label: 'Later', color: 'dark', variant: 'outline' },
};

export function CrewQuestsView({ plan }: { plan: Plan }) {
  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Panel title="Crew assignments" hot>
          <Text size="sm" c="dark.1" mb="sm">
            {plan.crew.note}
          </Text>
          <Table withRowBorders verticalSpacing={6}>
            <Table.Tbody>
              {plan.crew.assignments.map((a) => (
                <Table.Tr key={a.activity}>
                  <Table.Td fw={600} className="orange">
                    {a.activity}
                  </Table.Td>
                  <Table.Td>{a.crew}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Panel>
        <Panel title="Crewmates">
          <Stack gap="sm">
            {plan.crew.recruits.map((r) =>
              r.available ? (
                <CheckRow
                  key={r.id}
                  id={`crew-${r.id}`}
                  label={`${r.name} (${r.stats})`}
                  detail={`Sailing ${r.level} · ${r.location}`}
                />
              ) : (
                <Text key={r.id} size="sm" c="dark.3">
                  {r.name} ({r.stats}) — Sailing {r.level}
                  {r.missing.length > 0 && `, needs ${r.missing.join(', ')}`}
                </Text>
              ),
            )}
          </Stack>
        </Panel>
      </SimpleGrid>

      <Panel title="Sailing quests">
        <Text size="sm" c="dark.1" mb="xs">
          Tick quests off in the checklist below.
        </Text>
        <ScrollArea type="auto">
          <Table striped verticalSpacing={6} miw={560}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Level</Table.Th>
                <Table.Th>Quest</Table.Th>
                <Table.Th ta="right">Sailing XP</Table.Th>
                <Table.Th>Status</Table.Th>
                <Table.Th>Notes</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {plan.quests.map((q) => {
                const st = STATUS[q.status] ?? STATUS.upcoming!;
                return (
                  <Table.Tr key={q.name}>
                    <Table.Td>{q.level}</Table.Td>
                    <Table.Td fw={600}>{q.name}</Table.Td>
                    <Table.Td ta="right">{q.xp.toLocaleString()}</Table.Td>
                    <Table.Td>
                      <Badge color={st.color} variant={st.variant as 'filled'}>
                        {st.label}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{q.notes}</Text>
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      </Panel>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        {plan.checklist.map((g) => {
          const done = g.items.filter((i) => i.done).length;
          return (
            <Panel
              key={g.title}
              title={g.title}
              right={
                <Text size="sm" c="dark.1">
                  {done} of {g.items.length}
                </Text>
              }
            >
              <Progress value={(done / g.items.length) * 100} color="gold" mb="sm" size="md" />
              <Stack gap="xs">
                {g.items.map((i) => (
                  <CheckRow key={i.id} id={i.id} label={i.label} detail={i.detail} />
                ))}
              </Stack>
            </Panel>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
