import { useState } from 'react';
import { Badge, Group, NativeSelect, SimpleGrid, Stack, Switch, Text } from '@mantine/core';
import type { PlanQuery } from '../gql/graphql';
import { Panel } from '../components/Panel';
import { CheckRow } from '../components/CheckRow';
import { setBuiltTier, useStore } from '../state/store';

type Plan = PlanQuery['plan'];
type Part = Plan['boats'][number]['parts'][number];
type Tier = NonNullable<Part['best']>;

function Materials({ tier, count }: { tier: Tier; count: number }) {
  return (
    <Text size="sm" c="dark.1">
      {tier.materials.map((m) => `${(m.quantity * count).toLocaleString()} ${m.item}`).join(', ') ||
        'No bought materials'}
      {count > 1 && ' (for both)'}
      {tier.notes && <> · {tier.notes}</>}
    </Text>
  );
}

function PartRow({ part }: { part: Part }) {
  const done = useStore().done;
  if (part.facility) {
    if (!part.best) {
      const t = part.next ?? part.constructionBlocked;
      return (
        <Text size="sm" c="dark.3">
          {part.label}:{' '}
          {part.constructionBlocked
            ? `needs Construction ${part.constructionBlocked.construction}`
            : `at Sailing ${t?.sailing}`}
        </Text>
      );
    }
    return (
      <Stack gap={2}>
        <CheckRow id={part.checkIds[0]!} label={part.label} detail={part.info} />
        {!part.built && <Materials tier={part.best} count={1} />}
      </Stack>
    );
  }

  const builtId = part.checkIds.findLast((id) => done[id]) ?? '';
  const options = [
    { value: '', label: 'Nothing built' },
    ...part.checkIds.map((id, i) => ({ value: id, label: `${i}` })),
  ];
  return (
    <Stack gap={4}>
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Text fw={600}>
          {part.label}
          {part.count > 1 && ' ×2'}
        </Text>
        {part.upgradeAvailable ? (
          <Badge color="blood">Upgrade to {part.best?.name}</Badge>
        ) : part.best ? (
          <Badge color="gold" variant="filled">
            Best for your level
          </Badge>
        ) : null}
      </Group>
      {part.best ? (
        <NativeSelect
          aria-label={`${part.label} built`}
          value={builtId}
          onChange={(e) => setBuiltTier(part.checkIds, e.currentTarget.value || null)}
          data={options.map((o) => ({
            value: o.value,
            label: o.value === '' ? o.label : `Built: ${partTierName(part, Number(o.label))}`,
          }))}
        />
      ) : (
        <Text size="sm" c="dark.3">
          First tier at Sailing {part.next?.sailing}
        </Text>
      )}
      {part.upgradeAvailable && part.best && <Materials tier={part.best} count={part.count} />}
      {part.constructionBlocked && (
        <Text size="sm" c="blood.4">
          {part.constructionBlocked.name} needs Construction {part.constructionBlocked.construction}
          .
        </Text>
      )}
      {part.next && (
        <Text size="sm" c="dark.2">
          Next: {part.next.name} at Sailing {part.next.sailing}
        </Text>
      )}
    </Stack>
  );
}

// Tier names for the built dropdown come from the tiers the server sent; lower tiers are implied.
const TIER_NAMES: Record<string, string[]> = {
  hull: ['Wooden', 'Oak', 'Teak', 'Mahogany', 'Camphor', 'Ironwood', 'Rosewood'],
  helm: ['Bronze', 'Iron', 'Steel', 'Mithril', 'Adamant', 'Rune', 'Dragon'],
  keel: ['Bronze', 'Iron', 'Steel', 'Mithril', 'Adamant', 'Rune', 'Dragon'],
  mast: ['Wooden', 'Oak', 'Teak', 'Mahogany', 'Camphor', 'Ironwood', 'Rosewood'],
  hold: ['Basic', 'Oak', 'Teak', 'Mahogany', 'Camphor', 'Ironwood', 'Rosewood'],
  hook: ['Bronze', 'Iron', 'Steel', 'Mithril', 'Adamant', 'Rune', 'Dragon'],
  cannon: ['Bronze', 'Iron', 'Steel', 'Mithril', 'Adamant', 'Rune', 'Dragon'],
  net: ['Rope', 'Linen', 'Hemp', 'Cotton'],
};
function partTierName(part: Part, i: number) {
  return TIER_NAMES[part.key.replace(/2$/, '')]?.[i] ?? `Tier ${i + 1}`;
}

export function BoatsView({ plan }: { plan: Plan }) {
  const [focus, setFocus] = useState(true);
  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="wrap">
        <Text>
          You can own {plan.boatSlots} boat{plan.boatSlots > 1 ? 's' : ''}. Set what each boat has
          built; the rest of the app follows.
        </Text>
        <Switch
          id="focus-boats"
          color="gold"
          label="Hide finished and locked items"
          checked={focus}
          onChange={(e) => setFocus(e.currentTarget.checked)}
        />
      </Group>
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        {plan.boats.map((b) => {
          const parts = focus
            ? b.parts.filter(
                (p) =>
                  p.upgradeAvailable ||
                  (!p.facility && p.best) ||
                  (p.facility && p.best && !p.built),
              )
            : b.parts;
          const shown = focus ? parts.filter((p) => !(p.facility && !p.best)) : parts;
          return (
            <Panel
              key={b.id}
              title={b.name}
              right={<Badge color="gold">{b.cost.toLocaleString()} coins</Badge>}
            >
              <Text size="sm" c="dark.1" mb="sm">
                {b.role}
              </Text>
              <Stack gap="md">
                {shown.map((p) => (
                  <PartRow key={p.key} part={p} />
                ))}
                {shown.length === 0 && <Text c="dark.2">All done for this level.</Text>}
              </Stack>
            </Panel>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
