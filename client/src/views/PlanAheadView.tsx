import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import {
  Badge,
  Button,
  Group,
  Loader,
  SimpleGrid,
  Slider,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { BreakpointsQuery } from '../graphql/operations';
import { usePlan, usePlanInput } from '../hooks/usePlan';
import { MethodCard } from '../components/MethodCard';
import { Panel } from '../components/Panel';
import { Extras } from './NowView';
import { useStore } from '../state/store';

/** Browse other levels, jumping between the levels where something actually changes. */
export function PlanAheadView() {
  const mine = useStore().levels.sailing;
  const [level, setLevel] = useState(Math.min(99, mine + 1));
  const input = usePlanInput();
  const bp = useQuery(BreakpointsQuery, { variables: { input } });
  const points = useMemo(() => bp.data?.breakpoints ?? [], [bp.data]);
  const { plan } = usePlan(level);

  const prev = [...points].reverse().find((p) => p.level < level);
  const next = points.find((p) => p.level > level);
  const here = points.find((p) => p.level === level);

  return (
    <Stack gap="md">
      <Panel
        title={
          <>
            Planning level <span className="num">{level}</span>
          </>
        }
        right={
          <Text size="sm" c="dark.1">
            You are {mine}
          </Text>
        }
      >
        <Stack gap="md">
          <Group gap="xs" wrap="wrap">
            <Button onClick={() => prev && setLevel(prev.level)} disabled={!prev}>
              ← {prev ? `Level ${prev.level}` : 'Start'}
            </Button>
            <Button onClick={() => next && setLevel(next.level)} disabled={!next}>
              {next ? `Level ${next.level}` : 'End'} →
            </Button>
            <Button onClick={() => setLevel(mine)}>My level</Button>
          </Group>
          <Slider
            aria-label="Level to plan"
            min={1}
            max={99}
            value={level}
            onChange={setLevel}
            color="gold"
            marks={points.map((p) => ({ value: p.level }))}
            label={(v) => `Level ${v}`}
          />
          <Group gap={6} wrap="wrap">
            {bp.loading && <Loader size="sm" color="gold" />}
            {points.map((p) => (
              <UnstyledButton
                key={p.level}
                onClick={() => setLevel(p.level)}
                aria-label={`Level ${p.level}`}
              >
                <Badge
                  size="lg"
                  color="gold"
                  variant={p.level === level ? 'filled' : p.level <= mine ? 'light' : 'outline'}
                >
                  {p.level}
                </Badge>
              </UnstyledButton>
            ))}
          </Group>
          {here && (
            <Stack gap={4}>
              <Text fw={600} className="orange">
                What changes at {level}
              </Text>
              {here.changes.map((c) => (
                <Text key={c} size="sm">
                  {c}
                </Text>
              ))}
            </Stack>
          )}
        </Stack>
      </Panel>

      {plan && plan.level === level && (
        <>
          <SimpleGrid cols={{ base: 1, md: 3 }}>
            <MethodCard
              label="Active"
              method={{ ...plan.active, blockedBy: [], fallback: null }}
              hot
            />
            <MethodCard
              label="Semi-AFK"
              method={{ ...plan.semiAfk, blockedBy: [], fallback: null }}
            />
            <MethodCard
              label="Fully AFK"
              method={{ ...plan.fullAfk, blockedBy: [], fallback: null }}
            />
          </SimpleGrid>
          <Extras plan={plan} />
          <SimpleGrid cols={{ base: 1, md: 2 }}>
            <Panel title="Boats and crew">
              <Text>
                {plan.boatSlots} boat slot{plan.boatSlots > 1 ? 's' : ''}, {plan.crew.slots} crew
                slot
                {plan.crew.slots === 1 ? '' : 's'}, {plan.portTaskSlots} port tasks at once.
              </Text>
              <Text size="sm" c="dark.2" mt={4}>
                Boats: {plan.boats.map((b) => b.name).join(', ')}.
              </Text>
            </Panel>
            <Panel
              title={
                <>
                  Unlocks at <span className="num">{level}</span>
                </>
              }
            >
              {plan.unlocksNow.length ? (
                <Group gap="xs">
                  {plan.unlocksNow.map((u) => (
                    <Badge key={u} color="gold">
                      {u}
                    </Badge>
                  ))}
                </Group>
              ) : (
                <Text c="dark.2">Nothing new unlocks at this exact level.</Text>
              )}
            </Panel>
          </SimpleGrid>
        </>
      )}
    </Stack>
  );
}
