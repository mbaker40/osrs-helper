import { useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, NativeSelect, Skeleton, Switch } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  type DataTableColumn,
} from '../../components';
import type { SailingBoatsQuery as BoatsData, SailingTierFieldsFragment } from '../../gql/graphql';
import { SailingBoatsQuery } from '../../graphql/sailing';
import { setSkillTick } from '../../state/store';
import type { HubTabProps } from '../types';
import { LevelGate } from './LevelGate';
import { levelOf, usePlanInput } from './planInput';
import { Status } from './Status';
import { builtTierId, setBuiltTier, type Ticks } from './ticks';
import { tierName } from './tierNames';
import classes from './sailing.module.css';

type Plan = BoatsData['sailingPlan'];
type Boat = Plan['boats'][number];
type Part = Boat['parts'][number];
type Tier = SailingTierFieldsFragment;

const NO_TICKS: Ticks = {};

/** What the saved ticks say about one part, worked out here so a tick shows without a round trip. */
function partState(part: Part, done: Ticks) {
  if (part.facility) {
    const id = part.checkIds[0] ?? null;
    const built = id != null ? !!done[id] : !!part.built;
    return { builtId: built ? id : null, built, upgrade: !!part.best && !built };
  }
  const builtId = builtTierId(part.checkIds, done);
  const builtIndex = builtId ? part.checkIds.indexOf(builtId) : -1;
  return { builtId, built: builtIndex >= 0, upgrade: !!part.best && builtIndex < part.best.index };
}

interface Cost {
  total: number;
  unpriced: number;
}
function tierCost(tier: Tier, count: number): Cost {
  let total = 0;
  let unpriced = 0;
  for (const m of tier.materials) {
    if (m.price?.high == null) unpriced += 1;
    else total += m.price.high * m.quantity * count;
  }
  return { total, unpriced };
}

/** "Teak hull", "Oak mast, linen sails", "Keg": a tier named so it reads on its own. */
function tierLabel(part: Part, tier: Tier): string {
  if (part.facility || /^mast/.test(part.key)) return tier.name;
  return `${tier.name} ${part.label.toLowerCase()}`;
}

type MaterialRow = Tier['materials'][number] & { amount: number };

const MATERIAL_COLUMNS: DataTableColumn<MaterialRow>[] = [
  { id: 'item', header: 'Item', accessor: (m) => m.item },
  { id: 'amount', header: 'Amount', numeric: true, accessor: (m) => m.amount },
  {
    id: 'each',
    header: 'Each (gp)',
    numeric: true,
    accessor: (m) => m.price?.high,
    render: (m) => <Gp value={m.price?.high} full />,
  },
  {
    id: 'total',
    header: 'Total (gp)',
    numeric: true,
    accessor: (m) => (m.price?.high != null ? m.price.high * m.amount : null),
    render: (m) => <Gp value={m.price?.high != null ? m.price.high * m.amount : null} />,
  },
];

function Materials({ part, tier, what }: { part: Part; tier: Tier; what: string }) {
  if (tier.materials.length === 0) {
    return <p className="text-muted">{what}: nothing to buy.</p>;
  }
  const cost = tierCost(tier, part.count);
  const rows = tier.materials.map((m) => ({ ...m, amount: m.quantity * part.count }));
  return (
    <details className={classes.materials}>
      <summary>
        <span>
          Materials for {what}
          {part.count > 1 && ` (for ${part.count})`}:
        </span>
        <span className={classes.strong}>
          <Gp value={cost.total} unit />
        </span>
        {cost.unpriced > 0 && <span className="text-muted">plus {cost.unpriced} unpriced</span>}
      </summary>
      <DataTable
        caption={`Materials for ${what}, ${part.label}`}
        columns={MATERIAL_COLUMNS}
        rows={rows}
        rowKey={(m) => m.item}
        minWidth={320}
      />
      {cost.unpriced > 0 && (
        <p className={`type-small ${classes.materialsNote}`}>
          A dash means no Grand Exchange price: the item is untradeable or has not traded lately.
        </p>
      )}
    </details>
  );
}

/** "Sailing 48 (you have ✗ 34)": a requirement next to the level it is checked against. */
function Requirement({
  skill,
  required,
  level,
}: {
  skill: string;
  required: number;
  level: number;
}) {
  return (
    <span>
      {skill} {required} (you have <Level level={level} required={required} variant="inline" />)
    </span>
  );
}

function PartFacts({
  part,
  sailing,
  construction,
}: {
  part: Part;
  sailing: number;
  construction: number;
}) {
  const { best, next, constructionBlocked: blocked } = part;
  if (part.facility && !next && !blocked) return null;
  return (
    <dl className={classes.facts}>
      {!part.facility && (
        <>
          <dt>Best now</dt>
          <dd>
            {best ? (
              <>
                <span className={classes.strong}>{best.name}</span> (Sailing {best.sailing},
                Construction {best.construction})
              </>
            ) : (
              'Nothing at your levels yet'
            )}
          </dd>
        </>
      )}
      {blocked && (
        <>
          <dt>Blocked</dt>
          <dd>
            <span className={classes.strong}>{blocked.name}</span> is held back by your Construction
            level, not Sailing: needs{' '}
            <Requirement
              skill="Construction"
              required={blocked.construction}
              level={construction}
            />
            .
          </dd>
        </>
      )}
      {next && (
        <>
          <dt>{part.facility ? 'Unlocks' : 'Next'}</dt>
          <dd>
            <span className={classes.strong}>{next.name}</span> is held back by your Sailing level
            {next.construction > construction && ' and your Construction level'}: needs{' '}
            <Requirement skill="Sailing" required={next.sailing} level={sailing} /> and{' '}
            <Requirement skill="Construction" required={next.construction} level={construction} />.
          </dd>
        </>
      )}
      {!part.facility && best && !next && !blocked && (
        <>
          <dt>Next</dt>
          <dd>Nothing: this is the top tier.</dd>
        </>
      )}
    </dl>
  );
}

function PartItem({
  boat,
  part,
  done,
  sailing,
  construction,
}: {
  boat: Boat;
  part: Part;
  done: Ticks;
  sailing: number;
  construction: number;
}) {
  const state = partState(part, done);
  const { best } = part;
  const facilityId = part.facility ? (part.checkIds[0] ?? null) : null;

  const status = !best ? (
    part.constructionBlocked ? (
      <Status tone="danger">Needs Construction {part.constructionBlocked.construction}</Status>
    ) : (
      <Status tone="neutral">Locked until Sailing {part.next?.sailing ?? '?'}</Status>
    )
  ) : state.upgrade ? (
    <Status tone="warning">
      {part.facility ? 'Ready to build' : `Can build ${tierLabel(part, best)}`}
    </Status>
  ) : (
    <Status tone="success">{part.facility ? 'Built' : 'Best tier for your levels built'}</Status>
  );

  return (
    <li className={classes.part}>
      <div className={classes.partHead}>
        <h3>
          {part.label}
          {part.count > 1 && ` ×${part.count}`}
        </h3>
        {status}
      </div>
      <p className={`type-small ${classes.partInfo}`}>{part.info}</p>

      {!part.facility && best && (
        <NativeSelect
          className={classes.control}
          label="Built tier"
          aria-label={`${boat.name}, ${part.label}: built tier`}
          value={state.builtId ?? ''}
          onChange={(e) => setBuiltTier(part.checkIds, e.currentTarget.value || null)}
          data={[
            { value: '', label: 'Nothing built' },
            ...part.checkIds.map((id, i) => ({
              value: id,
              label: i === best.index ? best.name : tierName(part.key, i),
            })),
          ]}
        />
      )}
      {facilityId && (
        <Checkbox
          label="Built"
          aria-label={`${boat.name}, ${part.label}: built`}
          checked={state.built}
          onChange={(e) => setSkillTick('sailing', facilityId, e.currentTarget.checked)}
        />
      )}

      <PartFacts part={part} sailing={sailing} construction={construction} />
      {best && state.upgrade && (
        <>
          {best.notes && <p className="text-muted">Also needs: {best.notes}</p>}
          <Materials part={part} tier={best} what={tierLabel(part, best)} />
        </>
      )}
    </li>
  );
}

function BoatPanel({
  boat,
  done,
  onlyUpgrades,
  sailing,
  construction,
}: {
  boat: Boat;
  done: Ticks;
  onlyUpgrades: boolean;
  sailing: number;
  construction: number;
}) {
  const shown = onlyUpgrades ? boat.parts.filter((p) => partState(p, done).upgrade) : boat.parts;
  return (
    <Panel
      title={boat.name}
      flush
      actions={
        <span>
          Costs <Gp value={boat.cost} full unit />
        </span>
      }
    >
      <p className={classes.boatIntro}>{boat.role}</p>
      {shown.length > 0 ? (
        <ul className={classes.parts}>
          {shown.map((p) => (
            <PartItem
              key={p.key}
              boat={boat}
              part={p}
              done={done}
              sailing={sailing}
              construction={construction}
            />
          ))}
        </ul>
      ) : (
        <p className={classes.panelText}>
          Nothing to build on this boat at your levels. Turn the filter off to see every part.
        </p>
      )}
    </Panel>
  );
}

function BoatsSkeleton() {
  return (
    <div className={classes.stack} aria-busy="true" aria-label="Loading your boats">
      <div className={classes.tiles}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} height={88} />
        ))}
      </div>
      <div className={classes.columns}>
        <Skeleton height={480} />
        <Skeleton height={480} />
      </div>
    </div>
  );
}

function Boats({ profile }: Pick<HubTabProps, 'profile'>) {
  const [onlyUpgrades, setOnlyUpgrades] = useState(false);
  const input = usePlanInput(profile);
  const q = useQuery(SailingBoatsQuery, { variables: { input }, fetchPolicy: 'cache-and-network' });
  // Keep the previous plan on screen while a tick or level change refetches.
  const plan = (q.data ?? q.previousData)?.sailingPlan;
  const done = profile.done.sailing ?? NO_TICKS;
  const sailing = levelOf(profile, 'sailing');
  const construction = levelOf(profile, 'construction');

  if (!plan) {
    return q.error ? (
      <ErrorState
        title="Your boats didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <BoatsSkeleton />
    );
  }
  if (plan.boats.length === 0) {
    return <EmptyState title="No boats yet" description="Your first boat comes with Sailing." />;
  }

  let upgrades = 0;
  const cost: Cost = { total: 0, unpriced: 0 };
  for (const b of plan.boats)
    for (const p of b.parts) {
      if (!p.best || !partState(p, done).upgrade) continue;
      upgrades += 1;
      const c = tierCost(p.best, p.count);
      cost.total += c.total;
      cost.unpriced += c.unpriced;
    }

  return (
    <div className={classes.stack}>
      <div className={classes.tiles}>
        <StatTile
          label="Boat slots"
          value={plan.boatSlots}
          hint={`${plan.boats.length} boat${plan.boats.length === 1 ? '' : 's'} planned below`}
        />
        <StatTile
          label="Ready to build"
          value={upgrades}
          unit={upgrades === 1 ? 'upgrade' : 'upgrades'}
          hint="At your Sailing and Construction levels"
        />
        <StatTile
          label="Cost of those"
          value={<Gp value={cost.total} />}
          unit="gp"
          hint={
            cost.unpriced > 0
              ? `Plus ${cost.unpriced} material${cost.unpriced === 1 ? '' : 's'} with no GE price`
              : 'At the latest GE prices'
          }
        />
        <StatTile label="Construction" value={construction} hint="Gates every part and facility" />
      </div>

      <div className={classes.toolbar}>
        <p className={classes.lead}>
          Set the tier each part is built at. A part has one built tier; the Shopping tab leaves out
          what is already built.
        </p>
        <Switch
          label="Only what I can build now"
          checked={onlyUpgrades}
          onChange={(e) => setOnlyUpgrades(e.currentTarget.checked)}
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh your boats"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={classes.columns}>
        {plan.boats.map((b) => (
          <BoatPanel
            key={b.id}
            boat={b}
            done={done}
            onlyUpgrades={onlyUpgrades}
            sailing={sailing}
            construction={construction}
          />
        ))}
      </div>
    </div>
  );
}

/** Sailing → Boats: every boat's parts and facilities, what is built and what can be built next. */
export default function BoatsTab({ profile }: HubTabProps) {
  return (
    <LevelGate
      profile={profile}
      skills={['sailing', 'construction']}
      what="which tiers you can build"
    >
      <Boats profile={profile} />
    </LevelGate>
  );
}
