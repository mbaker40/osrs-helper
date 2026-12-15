import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, NumberInput } from '@mantine/core';
import { Panel } from '../../components';
import { skillName } from '../../lib/skills';
import { setManualLevel, type Profile } from '../../state/store';
import { levelKnown } from './planInput';
import classes from './sailing.module.css';

const list = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/**
 * Renders `children` only once every skill in `skills` has a known level. Until then it says
 * which levels are missing and how to supply them, instead of planning from a placeholder 1.
 */
export function LevelGate({
  profile,
  skills,
  what,
  children,
}: {
  profile: Profile;
  /** Skill ids whose level the tab needs. */
  skills: readonly string[];
  /** What cannot be worked out yet, e.g. "what you can build". */
  what: string;
  children: ReactNode;
}) {
  const unknown = skills.filter((s) => !levelKnown(profile, s));
  const [typed, setTyped] = useState<Record<string, number | string>>({});
  if (unknown.length === 0) return <>{children}</>;

  const names = unknown.map(skillName);
  const ready = unknown.some((s) => typeof typed[s] === 'number');
  const save = (e: FormEvent) => {
    e.preventDefault();
    for (const s of unknown) {
      const v = typed[s];
      if (typeof v === 'number') setManualLevel(s, v);
    }
  };

  return (
    <Panel
      title={`Your ${list(names)} level${unknown.length > 1 ? 's are' : ' is'} not known`}
      emphasis
    >
      <p className="prose">
        This tab needs {unknown.length > 1 ? 'them' : 'it'} to work out {what}, and does not guess.
        Use <strong>Fetch levels</strong> in the top bar to read your levels from the Hiscores, or
        type {unknown.length > 1 ? 'them' : 'it'} here.
      </p>
      <form className={classes.gateForm} onSubmit={save}>
        {unknown.map((s) => (
          <NumberInput
            key={s}
            label={`${skillName(s)} level`}
            w={144}
            min={1}
            max={99}
            allowDecimal={false}
            clampBehavior="strict"
            value={typed[s] ?? ''}
            onChange={(v) => setTyped((t) => ({ ...t, [s]: v }))}
          />
        ))}
        <Button type="submit" disabled={!ready}>
          Save {unknown.length > 1 ? 'levels' : 'level'}
        </Button>
      </form>
    </Panel>
  );
}
