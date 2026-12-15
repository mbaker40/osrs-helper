import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Panel,
  StatTile,
  type DataTableColumn,
} from '../../components';
import type { CraftingGemsQuery as GemsData } from '../../gql/graphql';
import { CraftingGemsQuery } from '../../graphql/crafting';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './crafting.module.css';
import { gemMoney, planGems, type GemMoney } from './gems';
import { best } from './money';
import { GoalInput, NotSynced, TabSkeleton, itemColumns } from './Shared';

type Gem = GemsData['craftingHub']['gems']['gems'][number];
type Row = Gem & { money: GemMoney };

const oneDp = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });

const gp = (
  id: string,
  header: string,
  accessor: (r: Row) => number | null | undefined,
  signed = false,
): DataTableColumn<Row> => ({
  id,
  header,
  numeric: true,
  sortable: true,
  accessor,
  render: (r) => <Gp value={accessor(r)} full signed={signed} />,
});

const columns = (level: number | null): DataTableColumn<Row>[] => [
  ...itemColumns<Row>('Gem', level),
  { id: 'xp', header: 'XP per cut', numeric: true, sortable: true, accessor: (r) => r.xp },
  {
    id: 'crush',
    header: 'Crushed (%)',
    numeric: true,
    sortable: true,
    accessor: (r) => r.money.crushChance,
    render: (r) => (r.crush ? oneDp(r.money.crushChance * 100) : 'Never'),
  },
  {
    id: 'average',
    header: 'Average XP per uncut gem',
    numeric: true,
    sortable: true,
    accessor: (r) => r.money.xp,
    render: (r) => oneDp(r.money.xp),
  },
  gp('uncut', 'Uncut (gp)', (r) => r.uncutPrice?.high),
  gp('cut', 'Cut sells for (gp)', (r) => r.money.value),
  gp('profit', 'Average profit per gem (gp)', (r) => r.money.profit, true),
  {
    id: 'tips',
    header: 'Bolt tips per gem',
    numeric: true,
    accessor: (r) => r.boltTips?.quantity,
  },
  {
    id: 'fletching',
    header: 'Fletching level for tips',
    numeric: true,
    accessor: (r) => r.boltTips?.fletchingLevel,
  },
  gp('tipsValue', 'Bolt tips sell for (gp per gem)', (r) => r.money.tipsValue),
];

/** Crafting → Gems: XP and profit per gem, and gems to a goal level. */
export default function GemsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'crafting');
  const level = me.known ? me.level : null;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(CraftingGemsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.craftingHub.gems;
  const gems = useMemo(
    (): Row[] => (data?.gems ?? []).map((g) => ({ ...g, money: gemMoney(g, level) })),
    [data, level],
  );
  const cols = useMemo(() => columns(level), [level]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The gems didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the gems" tiles={3} />
    );
  }
  if (gems.length === 0) return <NotSynced title="No gem data yet" what="The gem data is" />;

  const bestXp = best(gems, level, (g) => g.money.xp);
  const bestProfit = best(gems, level, (g) => g.money.profit);
  const gem = gems.find((g) => g.id === pickedId) ?? bestXp ?? gems[0]!;
  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const goals = [...new Set([goal, MAX_LEVEL])];
  const unknown = 'Your Crafting level is not known';

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Crafting" />}

      <div className={classes.tiles}>
        <StatTile
          label="Best XP you can cut"
          value={bestXp ? oneDp(bestXp.money.xp) : '—'}
          unit={bestXp ? 'XP each' : undefined}
          hint={bestXp?.name ?? unknown}
        />
        <StatTile
          label="Best profit you can cut"
          value={<Gp value={bestProfit?.money.profit} signed />}
          unit={bestProfit ? 'gp each' : undefined}
          hint={bestProfit?.name ?? (level == null ? unknown : 'No prices right now')}
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the gems"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Gems to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Gem"
              data={gems.map((g) => ({ value: g.id, label: `${g.name} (level ${g.level})` }))}
              value={gem.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <GoalInput goal={goal} onChange={setTypedGoal} />
          </div>
          <div className={classes.tiles}>
            {goals.map((g) => {
              const p = planGems(me.floorXp, g, gem, level);
              return (
                <StatTile
                  key={g}
                  label={`Uncut gems to level ${g}`}
                  value={level == null ? '—' : p.gems === 0 ? 'Done' : formatNumber(p.gems)}
                  hint={
                    level == null ? (
                      unknown
                    ) : p.gems === 0 ? (
                      'You already have the XP'
                    ) : (
                      <>
                        To buy: <Gp value={p.outlay} unit /> · after selling them cut:{' '}
                        <Gp value={p.profit} signed unit />
                      </>
                    )
                  }
                />
              );
            })}
          </div>
          {level != null && level < gem.level && (
            <p>
              <Status tone="danger">
                Needs Crafting {gem.level}; you have {level}
              </Status>
            </p>
          )}
          {level != null && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
        </div>
      </Panel>

      <Panel title="Every gem">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Opal, jade and red topaz can be crushed, which happens less as you level. The chance is
            for an ordinary chisel{' '}
            {level == null ? 'at the level each gem needs' : 'at your level, or the level it needs'}
            . A crushed gem is worth nothing here, as it is not sold on the Grand Exchange.
          </p>
          <p className={tabClasses.count}>
            {gems.length} gems
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Bought at the
            latest buy price, sold at the latest sell price less the 2% tax
          </p>
          <DataTable
            caption="Gems to cut"
            columns={cols}
            rows={gems}
            rowKey={(g) => g.id}
            rowState={(g) =>
              g.id === gem.id ? 'selected' : level != null && g.level > level ? 'muted' : null
            }
            onRowClick={(g) => setPickedId(g.id)}
            minWidth={1440}
          />
        </div>
      </Panel>
    </div>
  );
}
