import { useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { NumberInput, Select, Skeleton, Switch } from '@mantine/core';
import {
  describeLoadError,
  EmptyState,
  ErrorState,
  Panel,
  StatTile,
  WikiLink,
} from '../../components';
import { StrengthMaxHitQuery } from '../../graphql/strength';
import { formatDate } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { MAX_LEVEL } from '../../lib/xp';
import { playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  MAX_BONUS,
  baseHit,
  battleaxeBoost,
  effectLabel,
  effectiveStrength,
  maxHit,
  nextBonus,
  nextLevel,
  potionBoost,
  type Setup,
} from './maxHit';
import classes from './strength.module.css';

const FORMULA_URL = 'https://oldschool.runescape.wiki/w/Maximum_melee_hit';
const NONE = 'none';
const BATTLEAXE = 'dragon-battleaxe';
const CUSTOM = 'custom';
const MAX_CUSTOM_BOOST = 99;

/** A whole number from an input, or null while it is empty or out of range. */
const whole = (v: string | number, min: number, max: number): number | null => {
  const n = Number(v);
  return v !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null;
};

function MaxHitSkeleton() {
  return (
    <div className={tabClasses.stack} aria-busy="true" aria-label="Loading the max hit calculator">
      <Skeleton className={classes.tileSkeleton} />
      <div className={classes.tiles}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className={classes.tileSkeleton} />
        ))}
      </div>
    </div>
  );
}

/** Strength → Max hit: the Wiki's formula, and what raises the hit by one. */
export default function MaxHitTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'strength');
  const [typedLevel, setTypedLevel] = useState<number | null>(null);
  const [boostId, setBoostId] = useState(NONE);
  const [customBoost, setCustomBoost] = useState(0);
  const [prayerId, setPrayerId] = useState(NONE);
  const [styleId, setStyleId] = useState('aggressive');
  const [strengthBonus, setStrengthBonus] = useState(0);
  const [effectId, setEffectId] = useState(NONE);
  const [inVoid, setInVoid] = useState(false);

  const q = useQuery(StrengthMaxHitQuery, { fetchPolicy: 'cache-and-network' });
  const tab = (q.data ?? q.previousData)?.strengthHub.maxHit;

  if (!tab) {
    return q.error ? (
      <ErrorState
        title="The max hit calculator didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <MaxHitSkeleton />
    );
  }
  const data = tab.data;
  if (!data) {
    return (
      <EmptyState
        title="No max hit data yet"
        description={
          <>
            <p>
              The potions, prayers and multipliers are generated from the OSRS Wiki. To create them:
            </p>
            <p className={tabClasses.command}>
              <code>pnpm sync:strength</code>
            </p>
          </>
        }
      />
    );
  }

  const level = typedLevel ?? (me.known ? me.level : null);
  const drained = data.battleaxe.drainSkills.map((s) => playerSkill(profile, s));
  const drainKnown = drained.every((s) => s.known);
  const axeBoost = battleaxeBoost(
    data.battleaxe,
    drained.map((s) => s.level),
  );
  const potion = data.boosts.find((b) => b.id === boostId);
  const boostAt = (l: number) =>
    potion
      ? potionBoost(potion, l)
      : boostId === CUSTOM
        ? customBoost
        : boostId === BATTLEAXE && drainKnown
          ? axeBoost
          : 0;
  const prayer = data.prayers.find((p) => p.id === prayerId) ?? null;
  const effect = data.effects.find((e) => e.id === effectId) ?? null;
  const myPrayer = playerSkill(profile, 'prayer');

  const setup: Setup | null =
    level == null
      ? null
      : {
          level,
          boostAt,
          prayer,
          styleBonus: data.styles.find((s) => s.id === styleId)?.bonus ?? 0,
          voidPercent: inVoid ? data.voidPercent : 100,
          strengthBonus,
          effect,
          damageCap: data.damageCap,
        };
  const hit = setup && maxHit(setup);
  const capped = hit === data.damageCap;
  const levelUp = setup && nextLevel(setup);
  const bonusUp = setup && nextBonus(setup);
  const noLevel = 'Enter a Strength level above';

  const plus = (l: (at: number) => number) => (level == null ? '' : ` (+${l(level)})`);
  const boostOptions = [
    { value: NONE, label: 'None' },
    ...[...data.boosts].reverse().map((b) => ({
      value: b.id,
      label:
        b.name +
        (b.area && !b.name.includes(b.area) ? `, ${b.area} only` : '') +
        plus((l) => potionBoost(b, l)),
    })),
    {
      value: BATTLEAXE,
      label: `Dragon battleaxe special${drainKnown ? ` (+${axeBoost})` : ': levels not known'}`,
      disabled: !drainKnown,
    },
    { value: CUSTOM, label: 'Another boost' },
  ];
  const effectOptions = [
    { value: NONE, label: 'None' },
    ...(['special', 'passive'] as const).map((kind) => ({
      group: kind === 'special' ? 'Special attacks' : 'Passive effects',
      items: data.effects
        .filter((e) => e.kind === kind)
        .map((e) => ({ value: e.id, label: `${e.name} ${effectLabel(e)}` })),
    })),
  ];

  return (
    <div className={tabClasses.stack}>
      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the max hit data"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Your setup">
        <div className={tabClasses.panelBody}>
          <div className={classes.inputs}>
            <NumberInput
              label="Strength level"
              placeholder="Not known"
              min={1}
              max={MAX_LEVEL}
              allowDecimal={false}
              clampBehavior="strict"
              value={level ?? ''}
              onChange={(v) => setTypedLevel(whole(v, 1, MAX_LEVEL))}
            />
            <NumberInput
              label="Strength bonus from equipment"
              min={0}
              max={MAX_BONUS}
              allowDecimal={false}
              allowNegative={false}
              clampBehavior="strict"
              value={strengthBonus}
              onChange={(v) => setStrengthBonus(whole(v, 0, MAX_BONUS) ?? 0)}
            />
            <Select
              label="Potion or boost"
              data={boostOptions}
              value={boostId}
              onChange={(v) => v && setBoostId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            {boostId === CUSTOM && (
              <NumberInput
                label="Levels boosted"
                min={0}
                max={MAX_CUSTOM_BOOST}
                allowDecimal={false}
                allowNegative={false}
                clampBehavior="strict"
                value={customBoost}
                onChange={(v) => setCustomBoost(whole(v, 0, MAX_CUSTOM_BOOST) ?? 0)}
              />
            )}
            <Select
              label="Prayer"
              data={[
                { value: NONE, label: 'None' },
                ...[...data.prayers].reverse().map((p) => ({
                  value: p.id,
                  label: `${p.name} (Prayer ${p.level}, +${p.percent - 100}%)`,
                })),
              ]}
              value={prayerId}
              onChange={(v) => v && setPrayerId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Attack style"
              data={data.styles.map((s) => ({ value: s.id, label: `${s.name} (+${s.bonus})` }))}
              value={styleId}
              onChange={(v) => v && setStyleId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Special attack or effect"
              data={effectOptions}
              value={effectId}
              onChange={(v) => v && setEffectId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Switch
              size="md"
              className={tabClasses.switch}
              label="Full Void melee"
              checked={inVoid}
              onChange={(e) => setInVoid(e.currentTarget.checked)}
            />
          </div>
          {prayer && myPrayer.known && myPrayer.level < prayer.level && (
            <p>
              <Status tone="danger">
                {prayer.name} needs Prayer {prayer.level}; you have {myPrayer.level}
              </Status>
            </p>
          )}
          {potion && potion.alsoFrom.length > 0 && (
            <p className={tabClasses.count}>Same boost: {potion.alsoFrom.join(', ')}.</p>
          )}
          {boostId === BATTLEAXE && (
            <p className={tabClasses.count}>
              Uses your unboosted {data.battleaxe.drainSkills.map(skillName).join(', ')} levels.
              Boosting them first raises it.
            </p>
          )}
        </div>
      </Panel>

      <div className={classes.tiles} aria-live="polite">
        <StatTile
          size="lg"
          label="Max hit"
          value={hit ?? '—'}
          hint={
            setup
              ? capped
                ? `The most one hit can do is ${data.damageCap}`
                : effect
                  ? `${baseHit(setup)} before ${effectLabel(effect)}${effect.hits > 1 ? `; each of ${effect.hits} hits` : ''}`
                  : `Effective Strength ${effectiveStrength(setup)}`
              : noLevel
          }
        />
        <StatTile
          label="Next hit by level"
          value={levelUp ? levelUp.level : '—'}
          unit={levelUp ? 'Strength' : undefined}
          hint={
            levelUp
              ? `Hits ${levelUp.hit}, ${levelUp.level - level!} level${levelUp.level - level! === 1 ? '' : 's'} away`
              : setup
                ? capped
                  ? 'Already at the damage cap'
                  : 'No higher hit by level 99 with this setup'
                : noLevel
          }
        />
        <StatTile
          label="Next hit by equipment"
          value={bonusUp ? `+${bonusUp.bonus}` : '—'}
          unit={bonusUp ? 'bonus' : undefined}
          hint={
            bonusUp
              ? `Hits ${bonusUp.hit}, ${bonusUp.bonus - strengthBonus} more Strength bonus`
              : setup
                ? capped
                  ? 'Already at the damage cap'
                  : `No higher hit up to +${MAX_BONUS}`
                : noLevel
          }
        />
      </div>

      <Panel title="How it is worked out">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            The formula and multipliers are from the <WikiLink href={FORMULA_URL}>Wiki</WikiLink>.
            Your Strength bonus is under “Other bonuses” in the game’s Equipment Stats window. Only
            one special attack or effect is applied, because the page does not say how two combine.
          </p>
          {data.variableEffects.length > 0 && (
            <p className={classes.lead}>
              Not offered, because the multiplier changes during the fight or with the target:{' '}
              {data.variableEffects.join(', ')}.
            </p>
          )}
          {tab.syncedAt && (
            <p className={tabClasses.count}>Wiki data from {formatDate(tab.syncedAt)}</p>
          )}
        </div>
      </Panel>
    </div>
  );
}
