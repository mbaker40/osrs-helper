import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, NumberInput, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  InfoIcon,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import { FarmingRunSetupQuery } from '../../graphql/farming';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { checkReqs, NO_REQS } from './access';
import { cropTypeName, formatGrowth, totalXp, type Crop } from './crops';
import classes from './farming.module.css';
import { AUTO_WEED_TICK } from './rewards';
import {
  bestCrop,
  INVENTORY_SLOTS,
  planRun,
  RUN_CHOICES,
  runsToGoal,
  type InventoryLine,
  type PatchPlan,
  type RunChoice,
  type RunData,
  type TeleportStyle,
} from './runSetup';
import { AccessStatus, NotSynced, TabSkeleton, usePlayer } from './Shared';

const BEST = '';

const inventoryColumns = (where: string): DataTableColumn<InventoryLine>[] => [
  {
    id: 'item',
    header: where,
    render: (l) => (
      <div className={tabClasses.nameCell}>
        {l.item}
        {l.noted && <span className={tabClasses.subline}>Noted</span>}
      </div>
    ),
  },
  { id: 'quantity', header: 'Quantity', numeric: true, accessor: (l) => l.quantity },
  { id: 'slots', header: 'Slots', numeric: true, accessor: (l) => l.slots },
  { id: 'use', header: 'For', accessor: (l) => l.use },
];
const CARRY_COLUMNS = inventoryColumns('Bring');
const STORED_COLUMNS = inventoryColumns('Keep at the leprechaun').filter((c) => c.id !== 'slots');

function patchColumns(
  toggle: (id: string, on: boolean) => void,
  setWay: (id: string, index: number) => void,
): DataTableColumn<PatchPlan>[] {
  return [
    {
      id: 'patch',
      header: 'Patch (untick to skip)',
      render: ({ patch, off, access }) => (
        <Checkbox
          className={classes.tick}
          label={patch.location}
          aria-label={`${patch.typeName} patch, ${patch.location}: include in the run`}
          checked={!off && access.kind !== 'locked'}
          disabled={access.kind === 'locked'}
          onChange={(e) => toggle(patch.id, e.currentTarget.checked)}
        />
      ),
    },
    { id: 'type', header: 'Type', accessor: (p) => p.patch.typeName },
    { id: 'status', header: 'Patch status', render: (p) => <AccessStatus access={p.access} /> },
    {
      id: 'way',
      header: 'How to get there',
      render: ({ patch, ways, way }) =>
        way ? (
          <div className={classes.way}>
            <Select
              aria-label={`Teleport to ${patch.location}`}
              data={ways.map((w) => ({ value: String(w.index), label: w.transport.text }))}
              value={String(way.index)}
              onChange={(v) => v != null && setWay(patch.id, Number(v))}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <span className={tabClasses.small}>{way.transport.text}</span>
          </div>
        ) : (
          'The Wiki gives no teleport'
        ),
    },
    {
      id: 'wayStatus',
      header: 'Teleport status',
      render: ({ way }) => (way ? <AccessStatus access={way.access} /> : '—'),
    },
    {
      id: 'disease',
      header: 'Disease-free',
      render: (p) => (p.diseaseFree ? 'Yes' : 'No'),
    },
  ];
}

const cropLabel = (c: Crop, herbs: number | null) => {
  const xp = totalXp(c, herbs);
  return `${c.name} (level ${c.level}${xp == null ? '' : `, ${formatNumber(Math.round(xp))} XP`})`;
};

/** Farming → Run setup: patches, crops, inventory and totals for one farming run. */
export default function RunSetupTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'farming');
  const level = me.known ? me.level : null;
  const player = usePlayer(profile);
  const autoWeed = !!profile.done.farming?.[AUTO_WEED_TICK];

  const [run, setRun] = useState<RunChoice>('tree');
  const [picked, setPicked] = useState<Record<string, string | undefined>>({});
  const [herbsBy, setHerbsBy] = useState<'xp' | 'profit'>('xp');
  const [typedHerbs, setTypedHerbs] = useState<number | null>(null);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [ways, setWays] = useState<Record<string, number | undefined>>({});
  const [teleports, setTeleports] = useState<TeleportStyle>('tablets');
  const [pay, setPay] = useState(true);
  const [bucket, setBucket] = useState(false);
  const [leprechaun, setLeprechaun] = useState(true);
  const [barehanded, setBarehanded] = useState(false);
  const [outfit, setOutfit] = useState(false);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(FarmingRunSetupQuery, { fetchPolicy: 'cache-and-network' });
  const hub = (q.data ?? q.previousData)?.farmingHub;

  const data = useMemo((): RunData | null => {
    if (!hub?.runSetup.rules || !hub.crops.crops.length || !hub.patches.patches.length) return null;
    return {
      runs: hub.runSetup.runs,
      rules: hub.runSetup.rules,
      unlocks: hub.runSetup.unlocks,
      crops: hub.crops.crops,
      patches: hub.patches.patches,
      spells: hub.patches.spells,
      carried: hub.patches.carried,
    };
  }, [hub]);
  const herbsPerPatch = typedHerbs ?? data?.rules.herbsForXp ?? 0;
  const plan = useMemo(
    () =>
      data &&
      planRun(
        data,
        {
          run,
          picked,
          herbsBy,
          herbsPerPatch,
          off,
          ways,
          teleports,
          pay,
          bucket,
          leprechaun,
          barehanded,
          autoWeed,
          outfit,
        },
        player,
      ),
    [
      data,
      run,
      picked,
      herbsBy,
      herbsPerPatch,
      off,
      ways,
      teleports,
      pay,
      bucket,
      leprechaun,
      barehanded,
      autoWeed,
      outfit,
      player,
    ],
  );
  const patchCols = useMemo(
    () =>
      patchColumns(
        (id, on) =>
          setOff((old) => {
            const next = new Set(old);
            if (on) next.delete(id);
            else next.add(id);
            return next;
          }),
        (id, index) => setWays((old) => ({ ...old, [id]: index })),
      ),
    [],
  );

  if (!hub) {
    return q.error ? (
      <ErrorState
        title="Run setup didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading run setup" tiles={5} />
    );
  }
  if (!data || !plan) return <NotSynced title="No run data yet" what="The run planner’s data" />;

  const herbRun = run === 'herb';
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const runs = level == null ? null : runsToGoal(me.floorXp, goal, plan.xp.total);
  const over = plan.slots > INVENTORY_SLOTS;
  const gear = [
    ...new Map(
      data.runs
        .filter((r) => plan.crops.some((c) => c.type === r.id))
        .flatMap((r) => r.gear)
        .map((g) => [g.item, g]),
    ).values(),
  ];
  const xp = (n: number) => formatNumber(Math.round(n));

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Farming" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh run setup"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Plan a run">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              label="Run"
              data={RUN_CHOICES.map(({ value, label }) => ({ value, label }))}
              value={run}
              onChange={(v) => v && setRun(v as RunChoice)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            {plan.crops.map(({ type, crop }) => {
              const own = data.crops.filter((c) => c.type === type);
              const herbs = type === 'herb' ? herbsPerPatch : null;
              const by = type === 'herb' ? herbsBy : 'xp';
              const best = bestCrop(own, type, level, by, herbs);
              return (
                <Select
                  key={type}
                  className={tabClasses.grow}
                  label={cropTypeName(type)}
                  data={[
                    {
                      value: BEST,
                      label: best
                        ? `Best ${by === 'xp' ? 'XP' : 'profit'}: ${best.name}`
                        : level == null
                          ? 'Choose a crop'
                          : 'Nothing you can plant yet',
                    },
                    ...own.map((c) => ({ value: c.id, label: cropLabel(c, herbs) })),
                  ]}
                  value={picked[type] && crop ? crop.id : BEST}
                  onChange={(v) => setPicked((old) => ({ ...old, [type]: v || undefined }))}
                  allowDeselect={false}
                  comboboxProps={{ withinPortal: true }}
                />
              );
            })}
            {herbRun && (
              <>
                <Select
                  label="Best by"
                  data={[
                    { value: 'xp', label: 'XP' },
                    { value: 'profit', label: 'Live profit' },
                  ]}
                  value={herbsBy}
                  onChange={(v) => v && setHerbsBy(v as 'xp' | 'profit')}
                  allowDeselect={false}
                  comboboxProps={{ withinPortal: true }}
                />
                <NumberInput
                  label="Herbs per patch"
                  w={128}
                  min={1}
                  max={50}
                  decimalScale={1}
                  value={herbsPerPatch}
                  onChange={(v) => {
                    const n = Number(v);
                    if (v !== '' && n >= 1 && n <= 50) setTypedHerbs(n);
                  }}
                />
              </>
            )}
            <NumberInput
              label="Goal level"
              aria-label="Farming goal level"
              w={112}
              min={2}
              max={MAX_LEVEL}
              allowDecimal={false}
              clampBehavior="strict"
              value={goal}
              onChange={(v) => {
                const n = Number(v);
                if (v !== '' && Number.isInteger(n) && n >= 2 && n <= MAX_LEVEL) setTypedGoal(n);
              }}
            />
          </div>

          <div className={classes.options}>
            {!herbRun && (
              <Checkbox
                className={classes.tick}
                label="Pay the gardeners"
                checked={pay}
                onChange={(e) => setPay(e.currentTarget.checked)}
              />
            )}
            <Checkbox
              className={classes.tick}
              label="Bottomless compost bucket"
              disabled={!herbRun && pay}
              checked={bucket}
              onChange={(e) => setBucket(e.currentTarget.checked)}
            />
            <Checkbox
              className={classes.tick}
              label="Tools and compost kept at the leprechaun"
              checked={leprechaun}
              onChange={(e) => setLeprechaun(e.currentTarget.checked)}
            />
            <Checkbox
              className={classes.tick}
              label="Cast teleports with runes"
              checked={teleports === 'runes'}
              onChange={(e) => setTeleports(e.currentTarget.checked ? 'runes' : 'tablets')}
            />
            {herbRun && (
              <Checkbox
                className={classes.tick}
                label="Barehanded planting"
                checked={barehanded}
                onChange={(e) => setBarehanded(e.currentTarget.checked)}
              />
            )}
            <Checkbox
              className={classes.tick}
              label="Full farmer’s outfit"
              checked={outfit}
              onChange={(e) => setOutfit(e.currentTarget.checked)}
            />
          </div>

          <div className={classes.tiles}>
            <StatTile
              label="XP per run"
              value={plan.included ? xp(plan.xp.total) : '—'}
              hint={`${plan.included} patch${plan.included === 1 ? '' : 'es'} counted`}
            />
            <StatTile
              label="Cost per run"
              value={plan.included ? <Gp value={plan.cost.total} /> : '—'}
              unit={plan.included && plan.cost.total != null ? 'gp' : undefined}
              hint="Teleports are extra"
            />
            <StatTile
              label={`Runs to level ${goal}`}
              value={runs == null ? '—' : runs === 0 ? 'Done' : formatNumber(runs)}
              hint={
                level == null
                  ? 'Your Farming level is not known'
                  : me.xp == null
                    ? `Counted from the start of level ${me.level}`
                    : 'With these crops all the way'
              }
            />
            <StatTile
              label="Growth time"
              value={plan.growthHours == null ? '—' : formatGrowth(plan.growthHours)}
              hint="The slowest crop in the run"
            />
            <StatTile
              label="Inventory"
              value={`${plan.slots} / ${INVENTORY_SLOTS}`}
              unit="slots"
              hint={over ? 'Over a full inventory' : 'Before anything you harvest'}
            />
          </div>

          {over && (
            <p className={`${tabClasses.notice} ${tabClasses.noticeWarning}`} role="status">
              <InfoIcon className={tabClasses.noticeIcon} />
              <span>
                {plan.slots - INVENTORY_SLOTS} too many for one inventory. Wear teleport jewellery,
                skip a patch, or bank part way.
              </span>
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Patches on this run">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Locked patches are left out. “Not checked” means the app cannot tell, so those patches
            are counted until you untick them.
          </p>
          <DataTable
            caption="Patches on this run"
            columns={patchCols}
            rows={plan.patches}
            rowKey={(p) => p.patch.id}
            rowState={(p) => (p.included ? null : 'muted')}
            minWidth={1240}
          />
        </div>
      </Panel>

      <Panel title="Inventory">
        <div className={tabClasses.panelBody}>
          <DataTable
            caption="Items to bring"
            columns={CARRY_COLUMNS}
            rows={plan.inventory}
            rowKey={(l) => `${l.item} ${l.noted}`}
            empty={
              <p>
                {plan.crops.some((c) => !c.crop)
                  ? 'Choose a crop to see what to bring.'
                  : 'No patch is counted, so there is nothing to bring.'}
              </p>
            }
          />
          {plan.stored.length > 0 && (
            <DataTable
              caption="Items kept at the Tool Leprechaun"
              columns={STORED_COLUMNS}
              rows={plan.stored}
              rowKey={(l) => l.item}
            />
          )}
          {plan.spellbooks.length > 0 && (
            <p className={tabClasses.count}>
              Casting needs the {plan.spellbooks.join(' and the ')}.
            </p>
          )}
          <h3 className={classes.subhead}>Worn gear</h3>
          <ul className={tabClasses.plainList}>
            {gear.map((g) => {
              const access = checkReqs(
                data.unlocks.find((u) => u.name === g.item)?.requirements ?? NO_REQS,
                player,
              );
              return (
                <li key={g.item} className={tabClasses.method}>
                  <WikiLink href={g.wikiUrl}>{g.item}</WikiLink>
                  <span>{g.effect}</span>
                  {access.kind === 'locked' && (
                    <span className={tabClasses.muted}>Needs {access.needs.join(', ')}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </Panel>

      <Panel title="Totals for one run">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.columns}>
            <dl className={tabClasses.facts}>
              <dt>Planting (XP)</dt>
              <dd>{xp(plan.xp.plant)}</dd>
              {!herbRun && (
                <>
                  <dt>Checking health (XP)</dt>
                  <dd>{xp(plan.xp.check)}</dd>
                </>
              )}
              <dt>Harvesting (XP)</dt>
              <dd>{xp(plan.xp.harvest)}</dd>
            </dl>
            <dl className={tabClasses.facts}>
              <dt>Seeds and saplings (gp)</dt>
              <dd>
                <Gp value={plan.cost.seeds} full />
              </dd>
              {!herbRun && (
                <>
                  <dt>Gardeners (gp)</dt>
                  <dd>
                    <Gp value={plan.cost.payment} full />
                  </dd>
                  <dt>Clearing trees (gp)</dt>
                  <dd>
                    <Gp value={plan.cost.clearing} full />
                  </dd>
                </>
              )}
              <dt>Compost (gp)</dt>
              <dd>
                <Gp value={plan.cost.compost} full />
              </dd>
              {herbRun && (
                <>
                  <dt>Herbs sold (gp)</dt>
                  <dd>
                    <Gp value={plan.sales} full />
                  </dd>
                  <dt>Profit (gp)</dt>
                  <dd>
                    <Gp
                      value={
                        plan.sales == null || plan.cost.total == null
                          ? null
                          : plan.sales - plan.cost.total
                      }
                      signed
                      full
                    />
                  </dd>
                </>
              )}
            </dl>
          </div>
          <p className={tabClasses.count}>
            {herbRun
              ? `The Wiki counts ${data.rules.herbsForXp} herbs per patch for XP and ${data.rules.herbsForProfit} for profit; yield by level and gear is not modelled. Herb sales are before Grand Exchange tax. `
              : 'Fruit trees count six fruit each; what you pick is not taken off the cost. '}
            Patch XP and yield bonuses from diaries are not counted.
            {hub.runSetup.syncedAt && ` Wiki data from ${formatDate(hub.runSetup.syncedAt)}.`}
          </p>
        </div>
      </Panel>
    </div>
  );
}
