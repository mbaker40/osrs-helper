import { useState } from 'react';
import { useQuery } from '@apollo/client/react';
import {
  Anchor,
  Button,
  Checkbox,
  CopyButton,
  Group,
  List,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
} from '@mantine/core';
import { DataInfoQuery } from '../graphql/operations';
import { Panel } from '../components/Panel';
import {
  DEFAULT_STATE,
  exportCode,
  importCode,
  replaceState,
  setState,
  useStore,
  type Account,
} from '../state/store';

const QUESTS: [keyof Account, string, string][] = [
  ['regicide', 'Regicide', 'Gwenith Glide (72)'],
  ['touristTrap', 'The Tourist Trap', 'Ex-Captain Siad (50)'],
  ['dragonSlayerI', 'Dragon Slayer I', 'Cabin Boy Jenkins (60)'],
  ['restlessGhost', 'The Restless Ghost', 'Cabin Boy Jenkins (60)'],
  ['songOfTheElves', 'Song of the Elves', 'Prifddinas couriers (70)'],
  ['lunarDiplomacy', 'Lunar Diplomacy', 'Lunar Isle couriers (76)'],
  ['inAidOfTheMyreque', 'In Aid of the Myreque', 'Oarswoman Olga (65)'],
  ['fremennikTrials', 'The Fremennik Trials', 'Rellekka couriers (62)'],
  ['rfdPiratePete', 'RFD: Pirate Pete', 'Diving charting (38)'],
  ['childrenOfTheSun', 'Children of the Sun', 'Civitas and Aldarin docks'],
  ['royalTrouble', 'Royal Trouble', 'Etceteria couriers (65), Zarah'],
  ['fremennikExiles', 'The Fremennik Exiles', 'The Graveyard quest (65)'],
  ['makingFriendsWithMyArm', 'Making Friends with My Arm', 'Weiss dock (80)'],
  ['animalMagnetism', 'Animal Magnetism', 'Ballistic attractor (50)'],
  ['hardFremennikDiary', 'Hard Fremennik Diary', 'Bosun Zarah (80)'],
  ['swanSong', 'Swan Song', 'Piscatoris dock (75)'],
  ['corsairCurse', 'The Corsair Curse', 'Corsair Cove dock (40)'],
];

export function SettingsView() {
  const s = useStore();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const info = useQuery(DataInfoQuery);
  const backup = exportCode(s);

  const setAcct = (k: keyof Account, v: boolean | number) =>
    setState({ account: { ...s.account, [k]: v } });

  return (
    <Stack gap="md">
      <Panel title="Your account">
        <Text size="sm" c="dark.1" mb="sm">
          These unlock Sailing content. The plan hides what you can't do yet and tells you what's
          missing.
        </Text>
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
          {QUESTS.map(([k, label, what]) => (
            <Checkbox
              key={k}
              id={`acct-${k}`}
              checked={!!s.account[k]}
              onChange={(e) => setAcct(k, e.currentTarget.checked)}
              label={label}
              description={what}
            />
          ))}
          <NumberInput
            id="tempoross"
            label="Tempoross subdues"
            description="100 needed for Spotter Virginia (90)"
            min={0}
            value={s.account.temporossSubdues}
            onChange={(v) => setAcct('temporossSubdues', Math.max(0, Number(v) || 0))}
          />
        </SimpleGrid>
      </Panel>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Panel title="Back up your progress">
          <Stack gap="sm">
            <Text size="sm">
              Your ticks and levels are saved in this browser only. Copy this code somewhere safe,
              or paste it into the app on another device to carry your progress over.
            </Text>
            <Textarea id="export-code" value={backup} readOnly autosize maxRows={4} />
            <CopyButton value={backup}>
              {({ copied, copy }) => (
                <Button onClick={copy}>{copied ? 'Copied' : 'Copy backup code'}</Button>
              )}
            </CopyButton>
          </Stack>
        </Panel>
        <Panel title="Restore from a code">
          <Stack gap="sm">
            <Textarea
              id="import-code"
              placeholder="Paste an OSRSH1: code"
              value={code}
              onChange={(e) => setCode(e.currentTarget.value)}
              autosize
              minRows={2}
              maxRows={4}
            />
            <Group>
              <Button
                disabled={!code.trim()}
                onClick={() => {
                  try {
                    replaceState(importCode(code));
                    setMsg({ ok: true, text: 'Progress restored.' });
                    setCode('');
                  } catch (e) {
                    setMsg({
                      ok: false,
                      text: e instanceof Error ? e.message : 'That code could not be read.',
                    });
                  }
                }}
              >
                Restore (replaces current progress)
              </Button>
            </Group>
            {msg && <Text c={msg.ok ? 'gold.4' : 'blood.4'}>{msg.text}</Text>}
            <Group mt="md">
              <Button
                onClick={() => {
                  if (!confirmReset) return setConfirmReset(true);
                  replaceState(DEFAULT_STATE);
                  setConfirmReset(false);
                }}
              >
                {confirmReset ? 'Click again to wipe everything' : 'Reset all progress'}
              </Button>
            </Group>
          </Stack>
        </Panel>
      </SimpleGrid>

      <Panel title="About the data">
        {info.data ? (
          <Stack gap="xs">
            <Text size="sm">
              Recommendations last checked {info.data.dataInfo.lastChecked}. Run{' '}
              <code>pnpm check-data</code> after a game update.
            </Text>
            <List size="sm">
              {info.data.dataInfo.notes.map((n) => (
                <List.Item key={n}>{n}</List.Item>
              ))}
            </List>
            <Group gap="xs">
              {info.data.dataInfo.sources.map((u) => (
                <Anchor key={u} href={u} target="_blank" rel="noreferrer" size="sm" c="gold.4">
                  {decodeURIComponent(u.replace('https://oldschool.runescape.wiki/w/', '')).replace(
                    /_/g,
                    ' ',
                  )}
                </Anchor>
              ))}
            </Group>
          </Stack>
        ) : (
          <Text size="sm" c="dark.2">
            Loading…
          </Text>
        )}
      </Panel>
    </Stack>
  );
}
