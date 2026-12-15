import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Panel,
  SkillIcon,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { HitpointsPlannerQuery as PlannerData } from '../../gql/graphql';
import { HitpointsPlannerQuery } from '../../graphql/hitpoints';
import { formatDate, formatNumber } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { levelForXp, MAX_LEVEL, xpForLevel } from '../../lib/xp';
import { goalFor } from '../../state/store';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './hitpoints.module.css';
import {
  capXp,
  combatXpFor,
  PLAN_SKILLS,
  planCombat,
  stylesFor,
  totalHitpointsXp,
  type PlanPick,
  type PlanResult,
  type PlanSkill,
  type StyleNeed,
} from './planner';
import { NotSynced, TabSkeleton, WholeInput } from './Shared';

type Style = PlannerData['hitpointsHub']['planner']['styles'][number];

const GROUP_LABEL = { MELEE: 'Melee', RANGED: 'Ranged', MAGIC: 'Magic' } as const;
const styleLabel = (s: Style) => `${GROUP_LABEL[s.group]}: ${s.name.toLowerCase()}`;
const xpText = (xp: readonly { skill: string; xp: number }[], format: (n: number) => string) =>
  xp.map((x) => `${skillName(x.skill)} ${format(x.xp)}`).join(', ');

/** The style that trains a skill fastest for its damage, and nothing else if there is one. */
const defaultStyle = (styles: readonly Style[], skill: string): Style | undefined => {
  const options = stylesFor(styles, skill).filter((s) => s.hitpointsXp > 0);
  return options.find((s) => s.xpPerDamage.length === 1) ?? options[0];
};

const RESULT_COLUMNS: DataTableColumn<PlanResult>[] = [
  {
    id: 'skill',
    header: 'Skill',
    render: (r) => <div className={tabClasses.nameCell}>{skillName(r.skill)}</div>,
  },
  { id: 'needed', header: 'XP to the goal', numeric: true, accessor: (r) => Math.ceil(r.needed) },
  { id: 'gained', header: 'XP gained', numeric: true, accessor: (r) => Math.ceil(r.gained) },
  { id: 'end', header: 'Ends on level', numeric: true, accessor: (r) => levelForXp(r.endXp) },
  {
    id: 'hitpoints',
    header: 'Hitpoints XP',
    numeric: true,
    accessor: (r) => Math.floor(r.hitpointsXp),
  },
];

const NEED_COLUMNS: DataTableColumn<StyleNeed<Style>>[] = [
  {
    id: 'style',
    header: 'Style',
    render: (n) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={n.style.wikiUrl}>{styleLabel(n.style)}</WikiLink>
      </div>
    ),
  },
  {
    id: 'rate',
    header: 'XP per damage',
    render: (n) => <div className={tabClasses.wrapCell}>{xpText(n.style.xpPerDamage, String)}</div>,
  },
  {
    id: 'hitpoints',
    header: 'Hitpoints XP per damage',
    numeric: true,
    accessor: (n) => n.style.hitpointsXp,
  },
  {
    id: 'damage',
    header: 'Damage needed',
    numeric: true,
    accessor: (n) => (n.damage == null ? null : Math.ceil(n.damage)),
  },
  {
    id: 'total',
    header: 'Combat XP needed',
    numeric: true,
    accessor: (n) => (n.total == null ? null : Math.ceil(n.total)),
  },
  {
    id: 'split',
    header: 'Where it goes',
    render: (n) => (
      <div className={tabClasses.wrapCell}>
        {n.total == null ? 'Gives no Hitpoints XP' : xpText(n.xp, formatNumber)}
      </div>
    ),
  },
];

/** Hitpoints → Combat XP planner: the Hitpoints XP combat goals bring, and the other way round. */
export default function PlannerTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'hitpoints');
  const [goals, setGoals] = useState<Partial<Record<PlanSkill, number>>>({});
  const [styleIds, setStyleIds] = useState<Partial<Record<PlanSkill, string>>>({});
  const [magicPercent, setMagicPercent] = useState(100);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(HitpointsPlannerQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.hitpointsHub.planner;
  const styles = data?.styles;

  const rows = useMemo(
    () =>
      PLAN_SKILLS.flatMap((skill) => {
        const options = stylesFor(styles ?? [], skill);
        const style =
          options.find((s) => s.id === styleIds[skill]) ?? defaultStyle(styles ?? [], skill);
        if (!style) return [];
        const current = playerSkill(profile, skill);
        return [{ skill, options, style, current, goal: goals[skill] ?? goalFor(profile, skill) }];
      }),
    [styles, styleIds, goals, profile],
  );

  if (!data || !styles) {
    return q.error ? (
      <ErrorState
        title="The planner didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the combat XP planner" tiles={3} />
    );
  }
  const perDamage = data.hitpointsXpPerDamage;
  if (styles.length === 0 || perDamage == null)
    return <NotSynced title="No combat style data yet" what="The XP per damage is" />;

  const known = rows.filter((r) => r.current.known);
  const unknown = rows.filter((r) => !r.current.known);
  const picks = known.map((r): PlanPick<Style> => ({
    skill: r.skill,
    fromXp: r.current.floorXp,
    goalXp: xpForLevel(r.goal),
    style: r.style,
  }));
  const share = magicPercent / 100;
  const results = planCombat(picks, share);
  const total = totalHitpointsXp(results);
  // The least it can be: every Magic XP from casting, none from damage.
  const castsOnly = picks.map((p) =>
    p.skill === 'magic' && p.style.baseSpellXp ? { ...p, goalXp: p.fromXp } : p,
  );
  const least = totalHitpointsXp(planCombat(castsOnly, share));
  const spellXp = rows.some((r) => r.style.baseSpellXp);
  const endXp = capXp(me.floorXp + total);
  const leastLevel = levelForXp(capXp(me.floorXp + least));

  const goal = typedGoal ?? goalFor(profile, 'hitpoints');
  const needed = Math.max(0, xpForLevel(goal) - me.floorXp);
  const needs = combatXpFor(needed, styles, share);
  const slayerXp =
    data.slayerXpPerHitpoint == null ? null : (needed / perDamage) * data.slayerXpPerHitpoint;
  const estimated = known.filter((r) => r.current.xp == null).map((r) => skillName(r.skill));
  if (me.known && me.xp == null) estimated.push('Hitpoints');

  return (
    <div className={tabClasses.stack}>
      {!me.known && <LevelUnknownNotice skill="Hitpoints" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the planner"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Combat goals">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Each point of damage gives {perDamage} Hitpoints XP by default, but none from a cannon.
            Some monsters give more or less, which is not counted.
          </p>
          {rows.map(({ skill, options, style, current, goal: skillGoal }) => (
            <div key={skill} className={classes.pick}>
              <div className={classes.pickSkill}>
                <SkillIcon skill={skill} alt="" />
                <span>
                  {skillName(skill)}
                  <span className={tabClasses.subline}>
                    {current.known ? `Level ${current.level} now` : 'Level not known'}
                  </span>
                </span>
              </div>
              <WholeInput
                label="Goal level"
                ariaLabel={`${skillName(skill)} goal level`}
                value={skillGoal}
                min={1}
                onChange={(n) => setGoals((g) => ({ ...g, [skill]: n }))}
              />
              <Select
                className={classes.pickStyle}
                label="Style"
                aria-label={`${skillName(skill)} style`}
                data={options.map((s) => ({ value: s.id, label: styleLabel(s) }))}
                value={style.id}
                onChange={(v) => v && setStyleIds((s) => ({ ...s, [skill]: v }))}
                allowDeselect={false}
                comboboxProps={{ withinPortal: true }}
              />
            </div>
          ))}
          {spellXp && (
            <>
              <WholeInput
                label="Magic XP from damage"
                value={magicPercent}
                min={1}
                max={100}
                suffix="%"
                onChange={setMagicPercent}
              />
              <p className={classes.lead}>
                A spell’s base XP gives no Hitpoints XP, so set the share of your Magic XP that
                comes from damage. 100% is the most possible; alching and splashing give none.
              </p>
            </>
          )}
        </div>
      </Panel>

      <Panel title="Hitpoints from those goals">
        <div className={tabClasses.panelBody}>
          <div className={classes.tiles}>
            <StatTile
              label="Hitpoints XP gained"
              value={known.length ? formatNumber(Math.floor(total)) : '—'}
              unit={known.length ? 'XP' : undefined}
              hint={
                known.length === 0
                  ? 'Your combat levels are not known'
                  : spellXp && least < total
                    ? `${formatNumber(Math.floor(least))} if no Magic XP is from damage`
                    : undefined
              }
            />
            <StatTile
              label="You end on"
              value={me.known && known.length ? `Level ${levelForXp(endXp)}` : '—'}
              hint={
                !me.known
                  ? 'Your Hitpoints level is not known'
                  : known.length === 0
                    ? 'Your combat levels are not known'
                    : `${formatNumber(endXp)} XP, from level ${me.level}` +
                      (leastLevel < levelForXp(endXp) ? `; at least level ${leastLevel}` : '')
              }
            />
          </div>
          {unknown.length > 0 && (
            <p className={tabClasses.count}>
              Left out, as the level is not known:{' '}
              {unknown.map((r) => skillName(r.skill)).join(', ')}.
            </p>
          )}
          {estimated.length > 0 && (
            <p className={tabClasses.count}>
              Exact XP not known for {estimated.join(', ')}: counted from the start of the level.
            </p>
          )}
          {results.length > 0 && (
            <>
              <p className={classes.lead}>
                Skills on the same style share its damage, and XP a style gives a second skill
                counts towards that goal. Hitpoints XP is split between them. XP stops at 200
                million.
              </p>
              <DataTable
                caption="Hitpoints XP from each combat goal"
                columns={RESULT_COLUMNS}
                rows={results}
                rowKey={(r) => r.skill}
                minWidth={560}
              />
            </>
          )}
        </div>
      </Panel>

      <Panel title="Combat XP to a Hitpoints goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <WholeInput
              label="Goal level"
              ariaLabel="Hitpoints goal level"
              value={goal}
              min={11}
              max={MAX_LEVEL}
              onChange={setTypedGoal}
            />
          </div>
          {!me.known ? (
            <p>Your Hitpoints level is needed for this.</p>
          ) : needed === 0 ? (
            <p>You already have level {goal}.</p>
          ) : (
            <>
              <p className={classes.lead}>
                {formatNumber(needed)} Hitpoints XP to go. Each row is the whole way on one style
                {spellXp && magicPercent < 100
                  ? `, with ${magicPercent}% of Magic XP from damage where a spell has base XP`
                  : ''}
                .
              </p>
              {slayerXp != null && (
                <p className={classes.lead}>
                  On Slayer tasks that is about {formatNumber(slayerXp)} Slayer XP, if you deal all
                  the damage: a kill gives Slayer XP equal to the monster’s hitpoints, before any
                  bonus.
                </p>
              )}
              <p className={tabClasses.count}>
                {needs.length} styles
                {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
              </p>
              <DataTable
                caption={`Combat XP to Hitpoints ${goal} by style`}
                columns={NEED_COLUMNS}
                rows={needs}
                rowKey={(n) => n.style.id}
                minWidth={960}
              />
            </>
          )}
        </div>
      </Panel>
    </div>
  );
}
