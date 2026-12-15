import { useState } from 'react';
import { useLazyQuery } from '@apollo/client/react';
import {
  Badge,
  Button,
  Group,
  NumberInput,
  Paper,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { HiscoresQuery } from '../graphql/operations';
import { setState, useStore, type Levels } from '../state/store';

const SKILLS: [keyof Levels, string][] = [
  ['sailing', 'Sailing'],
  ['construction', 'Construction'],
  ['fishing', 'Fishing'],
  ['magic', 'Magic'],
];

const clamp = (v: string | number) => Math.max(1, Math.min(99, Math.floor(Number(v) || 1)));

export function Header() {
  const s = useStore();
  const [name, setName] = useState(s.username);
  const [note, setNote] = useState<string | null>(null);
  const [lookup, { loading, error }] = useLazyQuery(HiscoresQuery);

  async function fetchLevels() {
    setNote(null);
    let h;
    try {
      h = (await lookup({ variables: { username: name } })).data?.hiscores;
    } catch {
      return; // The error is shown from the query's error state.
    }
    if (!h) return;
    const levels = { ...s.levels };
    const unranked: string[] = [];
    for (const [key, label] of SKILLS) {
      const sk = h.skills.find((x) => x.name === label);
      // Unranked skills come back as level 1; keep the typed-in level instead.
      if (sk && sk.rank != null) levels[key] = sk.level;
      else unranked.push(label);
    }
    const sailing = h.skills.find((x) => x.name === 'Sailing');
    setState({
      username: h.username,
      levels,
      sailingXp: sailing?.rank != null ? sailing.xp : s.sailingXp,
      hiscoresFetchedAt: h.fetchedAt,
    });
    if (unranked.length)
      setNote(`${unranked.join(', ')} unranked on the Hiscores, so kept as typed.`);
  }

  return (
    <Paper p="md" className="stone-panel" mb="md">
      <Stack gap="sm">
        <Group justify="space-between" wrap="wrap" gap="xs">
          <div>
            <Title order={1}>Sailing helper</Title>
            <Text size="sm" c="dark.1">
              Boats, crew, training and shopping for your Sailing level.
            </Text>
          </div>
          <Switch
            id="compact"
            label="Compact view"
            checked={s.compact}
            onChange={(e) => setState({ compact: e.currentTarget.checked })}
            color="gold"
          />
        </Group>

        <Group align="flex-end" gap="xs" wrap="wrap">
          <TextInput
            id="username"
            label="OSRS username"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            onKeyDown={(e) => e.key === 'Enter' && name.trim() && fetchLevels()}
            maxLength={12}
            w={200}
          />
          <Button onClick={fetchLevels} loading={loading} disabled={!name.trim()}>
            Fetch levels
          </Button>
          {s.hiscoresFetchedAt && (
            <Badge color="gold" variant="outline">
              From Hiscores {new Date(s.hiscoresFetchedAt).toLocaleString()}
            </Badge>
          )}
        </Group>
        {error && (
          <Text c="blood.4" size="sm">
            {error.message}
          </Text>
        )}
        {note && (
          <Text c="dark.1" size="sm">
            {note}
          </Text>
        )}

        <SimpleGrid cols={{ base: 2, sm: 5 }} spacing="xs">
          {SKILLS.map(([key, label]) => (
            <NumberInput
              key={key}
              id={`lvl-${key}`}
              label={label}
              min={1}
              max={99}
              value={s.levels[key]}
              onChange={(v) => setState({ levels: { ...s.levels, [key]: clamp(v) } })}
            />
          ))}
          <NumberInput
            id="sailing-xp"
            label="Sailing XP"
            placeholder="Optional"
            min={0}
            thousandSeparator=","
            value={s.sailingXp ?? ''}
            onChange={(v) => setState({ sailingXp: v === '' ? null : Math.max(0, Number(v) || 0) })}
          />
        </SimpleGrid>
      </Stack>
    </Paper>
  );
}
