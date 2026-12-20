import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Button, Group, Modal, Stack, Textarea } from '@mantine/core';
import { CheckIcon, WarningIcon } from '../components';
import { DiariesQuery, QuestsQuery } from '../graphql/player';
import { formatDateTime } from '../lib/format';
import {
  applyImport,
  parseRuneliteExport,
  planImport,
  type ImportPlan,
  type ImportResult,
} from '../lib/runeliteImport';
import { updateProfile, useActiveProfile } from '../state/store';
import classes from './RuneliteImport.module.css';

const sameName = (a: string, b: string) =>
  a
    .trim()
    .toLowerCase()
    .replace(/[ _-]+/g, ' ') ===
  b
    .trim()
    .toLowerCase()
    .replace(/[ _-]+/g, ' ');

type Parsed = { plan: ImportPlan; result: ImportResult } | { error: string };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Message({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <p className={classes.message} data-ok={ok} role={ok ? 'status' : 'alert'}>
      {ok ? <CheckIcon /> : <WarningIcon />}
      <span>{children}</span>
    </p>
  );
}

function Preview({ plan, result }: { plan: ImportPlan; result: ImportResult }) {
  const profile = useActiveProfile();
  const otherAccount =
    plan.username && profile.username && !sameName(plan.username, profile.username);
  const changes =
    result.questsTicked.length +
    result.questsUnticked.length +
    result.diariesTicked.length +
    result.diariesUnticked.length;
  const unticked = [...result.questsUnticked, ...result.diariesUnticked];
  const unmatched = [...plan.unmatchedQuests, ...plan.unmatchedDiaries];

  return (
    <div className={classes.summary}>
      <span>
        {plan.username ?? 'Unknown account'}
        {plan.exportedAt && `, exported ${formatDateTime(plan.exportedAt)}`}.
      </span>
      {otherAccount && (
        <Message ok={false}>
          This export is from {plan.username}, but the active profile is {profile.username}.
        </Message>
      )}
      {changes === 0 ? (
        <span>Your ticks already match the game. Nothing to change.</span>
      ) : (
        <ul>
          {result.questsTicked.length > 0 && (
            <li>Tick {plural(result.questsTicked.length, 'quest')}</li>
          )}
          {result.diariesTicked.length > 0 && (
            <li>Tick {plural(result.diariesTicked.length, 'diary tier')}</li>
          )}
          {unticked.length > 0 && <li>Untick {unticked.join(', ')} (not complete in game)</li>}
        </ul>
      )}
      {unmatched.length > 0 && (
        <span className={classes.muted}>
          {plural(unmatched.length, 'entry', 'entries')} in the export have no row here and were
          skipped: {unmatched.join(', ')}.
        </span>
      )}
      <span className={classes.muted}>Quests RuneLite doesn’t list yet keep their ticks.</span>
    </div>
  );
}

/** "Import from RuneLite" button and dialog for the Quests page. */
export function RuneliteImport() {
  const profile = useActiveProfile();
  const quests = useQuery(QuestsQuery);
  const diaries = useQuery(DiariesQuery);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [done, setDone] = useState<string | null>(null);

  const loaded = !!quests.data && !!diaries.data;
  const parsed = useMemo((): Parsed | null => {
    if (!text.trim() || !quests.data || !diaries.data) return null;
    try {
      const plan = planImport(
        parseRuneliteExport(text),
        quests.data.quests.map((q) => q.name),
        diaries.data.diaries,
      );
      return { plan, result: applyImport(profile, plan) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'That export could not be read.' };
    }
  }, [text, quests.data, diaries.data, profile]);

  function close() {
    setOpen(false);
    setText('');
    setDone(null);
  }

  function apply() {
    if (!parsed || !('result' in parsed)) return;
    const { result } = parsed;
    updateProfile({ quests: result.quests, diaries: result.diaries });
    setDone(
      `Imported. ${plural(result.questsTicked.length + result.diariesTicked.length, 'tick')} added, ${plural(
        result.questsUnticked.length + result.diariesUnticked.length,
        'tick',
      )} removed.`,
    );
    setText('');
  }

  const loadError = quests.error ?? diaries.error;

  return (
    <>
      <Button onClick={() => setOpen(true)}>Import from RuneLite</Button>
      <Modal opened={open} onClose={close} title="Import from RuneLite" size="lg">
        <Stack gap="md">
          <p className="prose">
            In RuneLite, open the <strong>osrs-helper export</strong> panel while logged in and
            press <strong>Copy export</strong>, then paste it here. Quests and diaries in the export
            are ticked or unticked to match the game.
          </p>
          <Textarea
            label="RuneLite export"
            value={text}
            onChange={(e) => {
              setText(e.currentTarget.value);
              setDone(null);
            }}
            autosize
            minRows={3}
            maxRows={6}
            spellCheck={false}
            data-autofocus
            classNames={{ input: classes.code }}
          />
          {loadError && !loaded && (
            <Message ok={false}>
              Quest and diary lists didn’t load, so the export can’t be matched yet.
            </Message>
          )}
          {parsed && 'error' in parsed && <Message ok={false}>{parsed.error}</Message>}
          {parsed && 'plan' in parsed && <Preview plan={parsed.plan} result={parsed.result} />}
          {done && <Message ok>{done}</Message>}
          <Group justify="flex-end" gap="xs">
            <Button onClick={close}>{done ? 'Done' : 'Cancel'}</Button>
            <Button variant="filled" disabled={!parsed || !('result' in parsed)} onClick={apply}>
              Apply import
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
