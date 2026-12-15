import { useState } from 'react';
import {
  Anchor,
  Badge,
  Collapse,
  Group,
  List,
  NumberInput,
  SimpleGrid,
  Stack,
  Table,
  Text,
} from '@mantine/core';
import type { PlanQuery } from '../gql/graphql';
import { CheckRow } from '../components/CheckRow';
import { MethodCard } from '../components/MethodCard';
import { Panel } from '../components/Panel';
import { setDone, setState, useStore, type SavedAction } from '../state/store';

type Plan = PlanQuery['plan'];

const KIND_LABEL: Record<string, string> = {
  unblock: 'Needed now',
  quest: 'Quest',
  pickup: 'Unlock',
  upgrade: 'Upgrade',
  crew: 'Crew',
};

type Action = Plan['nextActions'][number];

function ActionRow({ a, order }: { a: Action; order: number }) {
  const [open, setOpen] = useState(false);
  const panelId = `steps-${a.id}`;
  return (
    <Group gap="xs" wrap="nowrap" align="flex-start">
      <Badge color={a.kind === 'unblock' ? 'blood' : 'gold'} w={96} style={{ flex: 'none' }}>
        {KIND_LABEL[a.kind] ?? a.kind}
      </Badge>
      <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
        {a.checkId ? (
          <CheckRow
            id={a.checkId}
            label={a.title}
            detail={a.detail}
            onToggle={(on) => {
              // Keep a copy so the item stays on screen, struck through, and can be unticked.
              if (on) setDone(a.checkId!, true, snapshot(a, order));
            }}
          />
        ) : (
          <Stack gap={0}>
            <Text fw={600}>{a.title}</Text>
            <Text size="sm" c="dark.2">
              {a.detail}
            </Text>
          </Stack>
        )}
        {a.steps.length > 0 && (
          <>
            <Anchor
              component="button"
              type="button"
              size="sm"
              c="gold.4"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen(!open)}
              style={{ alignSelf: 'flex-start' }}
            >
              {open ? '▾ Hide steps' : '▸ How to do this'}
            </Anchor>
            <Collapse expanded={open} id={panelId}>
              <List size="sm" spacing={2} pl="sm" mb={4}>
                {a.steps.map((st, i) => (
                  <List.Item key={i}>{st}</List.Item>
                ))}
              </List>
              {a.wikiUrl && (
                <Anchor href={a.wikiUrl} target="_blank" rel="noreferrer" size="sm" c="gold.4">
                  Look it up on the OSRS Wiki ↗
                </Anchor>
              )}
            </Collapse>
          </>
        )}
      </Stack>
    </Group>
  );
}

const snapshot = (a: Action, order: number): SavedAction => ({
  id: a.id,
  kind: a.kind,
  title: a.title,
  detail: a.detail,
  checkId: a.checkId!,
  steps: a.steps,
  wikiUrl: a.wikiUrl ?? null,
  order,
});

export function NextActions({ plan, limit }: { plan: Plan; limit: number }) {
  const [all, setAll] = useState(false);
  const s = useStore();
  const open = all ? plan.nextActions : plan.nextActions.slice(0, limit);
  // Ticked items drop out of the server's list; put them back where they were, struck through.
  const ticked = Object.values(s.doneActions)
    .filter((d) => s.done[d.checkId] && !plan.nextActions.some((a) => a.checkId === d.checkId))
    .sort((x, y) => x.order - y.order);
  const actions: Action[] = [...open];
  for (const d of ticked) actions.splice(Math.min(d.order, actions.length), 0, d);
  return (
    <Panel
      title="Do these next"
      hot
      right={
        <Text size="sm" c="dark.1">
          {plan.nextActions.length} open{ticked.length > 0 && ` · ${ticked.length} done`}
        </Text>
      }
    >
      {plan.nextActions.length === 0 ? (
        <Text>Nothing left to do at this level. Train on.</Text>
      ) : (
        <Stack gap="sm">
          {actions.map((a, i) => (
            <ActionRow key={a.id} a={a} order={i} />
          ))}
          {plan.nextActions.length > limit && (
            <Anchor component="button" c="gold.4" onClick={() => setAll(!all)}>
              {all ? 'Show fewer' : `Show all ${plan.nextActions.length}`}
            </Anchor>
          )}
        </Stack>
      )}
    </Panel>
  );
}

function hrs(h: number | null | undefined) {
  if (h == null) return '—';
  return h < 1 ? `${Math.round(h * 60)} min` : `${h.toLocaleString()} hrs`;
}

export function XpGoal({ plan }: { plan: Plan }) {
  const s = useStore();
  const g = plan.xpGoal;
  const pct = Math.min(100, Math.max(0, (g.currentXp / g.goalXp) * 100));
  return (
    <Panel title="XP to your goal">
      <Stack gap="xs">
        <Group align="flex-end" gap="xs">
          <NumberInput
            id="goal-level"
            label="Goal level"
            min={plan.level + 1}
            max={99}
            w={120}
            value={s.goalLevel ?? g.goalLevel}
            onChange={(v) => setState({ goalLevel: v === '' ? null : Number(v) })}
          />
          {s.goalLevel != null && (
            <Anchor
              component="button"
              c="gold.4"
              size="sm"
              onClick={() => setState({ goalLevel: null })}
            >
              Use next breakpoint
            </Anchor>
          )}
        </Group>
        <Text size="xl" fw={600} className="gold">
          {g.remaining.toLocaleString()} XP to level {g.goalLevel}
        </Text>
        <div style={{ height: 12, background: '#15110b', border: '2px solid #0d0a06' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: '#d9a305' }} />
        </div>
        <Table withRowBorders={false} verticalSpacing={4}>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td>Active</Table.Td>
              <Table.Td fw={600}>{hrs(g.activeHours)}</Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td>Semi-AFK</Table.Td>
              <Table.Td fw={600}>{hrs(g.semiAfkHours)}</Table.Td>
            </Table.Tr>
          </Table.Tbody>
        </Table>
        <Text size="xs" c="dark.2">
          Hours follow the recommended method at each level along the way.
          {g.xpIsEstimate && ' Enter your exact Sailing XP (or fetch it) for a precise count.'}
        </Text>
      </Stack>
    </Panel>
  );
}

export function Extras({ plan }: { plan: Plan }) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, lg: Math.min(4, plan.extras.length) }}>
      {plan.extras.map((m) => (
        <Panel key={m.kind} title={m.title} right={<Badge color="gold">{m.rate}</Badge>}>
          <Text size="sm">{m.detail}</Text>
        </Panel>
      ))}
    </SimpleGrid>
  );
}

function Waters({ plan }: { plan: Plan }) {
  return (
    <Panel title="Waters you can sail">
      <Stack gap={8}>
        {plan.waters.map((w) => {
          const ok = w.boatsProtected.length > 0;
          return (
            <div key={w.name}>
              <Group gap="xs">
                <Badge
                  color={ok ? 'gold' : w.unlockable ? 'blood' : 'dark'}
                  variant={ok ? 'filled' : 'outline'}
                >
                  {ok
                    ? 'Open'
                    : w.unlockable
                      ? 'Build to open'
                      : w.level
                        ? `At ${w.level}`
                        : 'No protection'}
                </Badge>
                <Text fw={600}>{w.name}</Text>
              </Group>
              <Text size="sm" c="dark.2">
                {w.where}. {w.protection}.
                {ok && ` Your ${w.boatsProtected.join(', ').toLowerCase()} can enter.`}
              </Text>
            </div>
          );
        })}
      </Stack>
    </Panel>
  );
}

function Loadouts({ plan }: { plan: Plan }) {
  return (
    <Panel title="Bring with you">
      <Stack gap="sm">
        {plan.loadouts.map((l) => (
          <div key={l.activity}>
            <Text fw={600} className="orange">
              {l.activity}
            </Text>
            <List size="sm" spacing={2}>
              {l.items.map((i) => (
                <List.Item key={i}>{i}</List.Item>
              ))}
            </List>
          </div>
        ))}
      </Stack>
    </Panel>
  );
}

export function NowView({ plan }: { plan: Plan }) {
  const s = useStore();
  if (s.compact) {
    return (
      <Stack gap="sm">
        <NextActions plan={plan} limit={3} />
        <MethodCard label="Active" method={plan.active} hot compact />
        <MethodCard label="Semi-AFK" method={plan.semiAfk} compact />
        <Text size="sm" c="dark.1">
          {plan.xpGoal.remaining.toLocaleString()} XP to {plan.xpGoal.goalLevel} · about{' '}
          {hrs(plan.xpGoal.activeHours)} active
        </Text>
      </Stack>
    );
  }
  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <NextActions plan={plan} limit={5} />
        <XpGoal plan={plan} />
      </SimpleGrid>
      <SimpleGrid cols={{ base: 1, md: 3 }}>
        <MethodCard label="Active" method={plan.active} hot />
        <MethodCard label="Semi-AFK" method={plan.semiAfk} />
        <MethodCard label="Fully AFK" method={plan.fullAfk} />
      </SimpleGrid>
      <Extras plan={plan} />
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Waters plan={plan} />
        <Loadouts plan={plan} />
      </SimpleGrid>
      {plan.unlocksNow.length > 0 && (
        <Panel
          title={
            <>
              New at level <span className="num">{plan.level}</span>
            </>
          }
        >
          <Group gap="xs">
            {plan.unlocksNow.map((u) => (
              <Badge key={u} color="gold" size="lg">
                {u}
              </Badge>
            ))}
          </Group>
        </Panel>
      )}
    </Stack>
  );
}
