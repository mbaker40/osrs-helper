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
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { CraftingHidesQuery as HidesData } from '../../gql/graphql';
import { CraftingHidesQuery } from '../../graphql/crafting';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './crafting.module.css';
import {
  cheapest,
  hideCosts,
  hideItemMoney,
  leatherCost,
  type HideCosts,
  type HideItemMoney,
  type LeatherWay,
} from './hides';
import { best } from './money';
import { NotSynced, TabSkeleton, itemColumns, listInputs } from './Shared';

type Hides = HidesData['craftingHub']['hides'];
type Leather = Hides['leathers'][number];
type LeatherRow = {
  id: string;
  leather: Leather;
  hide: Leather['hides'][number] | null;
  costs: HideCosts;
  cheapest: LeatherWay | null;
};
type ItemRow = Hides['items'][number] & { leather: string; money: HideItemMoney };
type Group = Hides['tannerGroups'][number];

const WAY_LABEL: Record<LeatherWay, string> = {
  buy: 'Buy it tanned',
  tan: 'Tanner',
  spell: 'Tan Leather',
};

const CHEAPEST = 'cheapest';

const gp = <T,>(
  id: string,
  header: string,
  accessor: (r: T) => number | null | undefined,
  opts: { signed?: boolean; sortable?: boolean } = {},
): DataTableColumn<T> => ({
  id,
  header,
  numeric: true,
  sortable: opts.sortable,
  accessor,
  render: (r) => <Gp value={accessor(r)} full signed={opts.signed} />,
});

function leatherColumns(groups: readonly Group[]): DataTableColumn<LeatherRow>[] {
  const name = (id: string | null) => groups.find((g) => g.id === id)?.name;
  return [
    {
      id: 'name',
      header: 'Leather',
      render: (r) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={r.leather.wikiUrl}>{r.leather.name}</WikiLink>
          <span className={tabClasses.subline}>
            {r.hide ? `from ${r.hide.hide.toLowerCase()}` : 'used as it drops'}
          </span>
        </div>
      ),
    },
    {
      id: 'cheapest',
      header: 'Cheapest way',
      render: (r) =>
        r.cheapest ? (
          <strong>
            {r.cheapest === 'tan'
              ? name(r.costs.tannerId)
              : r.hide
                ? WAY_LABEL[r.cheapest]
                : 'Buy the hide'}
          </strong>
        ) : (
          '—'
        ),
    },
    gp('buy', 'Buy it tanned (gp)', (r) => r.costs.cost.buy),
    gp('hide', 'Hide alone (gp)', (r) => r.hide?.price?.high),
    gp('tan', 'Cheapest tanner, with hide (gp)', (r) => r.costs.cost.tan),
    gp('spell', 'Tan Leather, with hide (gp)', (r) => r.costs.cost.spell),
    gp(
      'higher',
      `${name('higher') ?? 'Dearer tanners'}, with hide (gp)`,
      (r) => r.costs.byTanner.higher?.high,
    ),
    gp('eodan', 'Eodan without diaries, with hide (gp)', (r) => r.costs.byTanner.eodan?.high),
    gp(
      'eodanElite',
      'Eodan with the elite diary, with hide (gp)',
      (r) => r.costs.byTanner.eodan?.low,
    ),
  ];
}

const itemCols = (level: number | null): DataTableColumn<ItemRow>[] => [
  ...itemColumns<ItemRow>('Item', level),
  { id: 'xp', header: 'XP', numeric: true, sortable: true, accessor: (r) => r.xp },
  { id: 'leather', header: 'Leather', render: (r) => `${r.leatherQuantity} ${r.leather}` },
  { id: 'other', header: 'Also uses', render: (r) => listInputs(r.otherInputs) },
  gp('cost', 'Materials (gp)', (r) => r.money.cost, { sortable: true }),
  gp('value', 'Sells for (gp)', (r) => r.money.value, { sortable: true }),
  gp('profit', 'Profit (gp)', (r) => r.money.profit, { sortable: true, signed: true }),
];

const TANNER_COLUMNS: DataTableColumn<Group['tanners'][number] & { prices: string }>[] = [
  {
    id: 'name',
    header: 'Tanner',
    render: (t) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={t.wikiUrl}>{t.name}</WikiLink>
      </div>
    ),
  },
  { id: 'location', header: 'Location', accessor: (t) => t.location },
  { id: 'requirement', header: 'Requires', accessor: (t) => t.requirement },
  { id: 'prices', header: 'Price group', accessor: (t) => t.prices },
];

/** Crafting → Hides and leather: the cheapest way to each leather, and what to make from it. */
export default function HidesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'crafting');
  const level = me.known ? me.level : null;
  const myMagic = playerSkill(profile, 'magic');
  const magic = myMagic.known ? myMagic.level : null;
  const [from, setFrom] = useState<LeatherWay | typeof CHEAPEST>(CHEAPEST);
  const [category, setCategory] = useState<string | null>(null);

  const q = useQuery(CraftingHidesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.craftingHub.hides;
  const spell = data?.spell;
  const canCast = magic == null || !spell || magic >= spell.magicLevel;

  const { leathers, items } = useMemo(() => {
    const runes = spell?.runeCost == null ? null : spell.runeCost / Math.max(1, spell.hidesPerCast);
    const open: LeatherWay[] = canCast ? ['buy', 'tan', 'spell'] : ['buy', 'tan'];
    const ways = from === CHEAPEST ? open : [from];
    const leatherRows = (data?.leathers ?? []).flatMap((leather) =>
      (leather.hides.length ? leather.hides : [null]).map((hide): LeatherRow => {
        const costs = hideCosts(leather, hide, runes);
        return {
          id: `${leather.id}:${hide?.hide ?? ''}`,
          leather,
          hide,
          costs,
          cheapest: cheapest(costs.cost, open),
        };
      }),
    );
    const itemRows = (data?.items ?? []).flatMap((i): ItemRow[] => {
      const leather = data?.leathers.find((l) => l.id === i.leatherId);
      if (!leather) return [];
      const money = hideItemMoney(i, leatherCost(leather, runes, ways));
      return [{ ...i, leather: leather.name, money }];
    });
    return { leathers: leatherRows, items: itemRows };
  }, [data, spell, canCast, from]);
  const leatherCols = useMemo(() => leatherColumns(data?.tannerGroups ?? []), [data]);
  const cols = useMemo(() => itemCols(level), [level]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The hides didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading hides and leather" tiles={3} />
    );
  }
  if (items.length === 0 || !spell)
    return <NotSynced title="No hide data yet" what="The hide and leather data is" />;

  const bestXp = best(items, level, (r) => r.xp);
  const bestProfit = best(items, level, (r) => r.money.profit);
  const shown = category ? items.filter((i) => i.category === category) : items;
  const tanners = data.tannerGroups.flatMap((g) =>
    g.tanners.map((t) => ({
      ...t,
      prices: g.id === 'standard' ? 'Cheapest' : g.id === 'higher' ? 'Dearer' : 'Own prices',
    })),
  );

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Crafting" />}

      <div className={classes.tiles}>
        <StatTile
          label="Best XP you can make"
          value={bestXp ? bestXp.xp.toLocaleString('en-GB') : '—'}
          unit={bestXp ? 'XP each' : undefined}
          hint={bestXp?.name ?? 'Your Crafting level is not known'}
        />
        <StatTile
          label="Best profit you can make"
          value={<Gp value={bestProfit?.money.profit} signed />}
          unit={bestProfit ? 'gp each' : undefined}
          hint={
            bestProfit?.name ??
            (level == null ? 'Your Crafting level is not known' : 'No prices right now')
          }
        />
        <StatTile
          label={spell.name}
          value={magic == null ? '—' : canCast ? 'Level met' : 'Locked'}
          hint={`Needs Magic ${spell.magicLevel} and the ${spell.requirement}`}
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the hides"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Getting leather">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Every figure is for one leather. <WikiLink href={spell.wikiUrl}>{spell.name}</WikiLink>{' '}
            is priced at {spell.hidesPerCast} hides a cast with every rune bought.{' '}
            {canCast
              ? `It counts towards the cheapest way${magic == null ? ', as your Magic level is not known' : `; it also needs the ${spell.requirement}`}.`
              : `The cheapest way leaves it out until Magic ${spell.magicLevel}.`}
          </p>
          <DataTable
            caption="Ways to get each leather"
            columns={leatherCols}
            rows={leathers}
            rowKey={(r) => r.id}
            minWidth={1440}
          />
        </div>
      </Panel>

      <Panel title="What to make">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              label="Made from"
              data={[...new Set(items.map((i) => i.category))]}
              value={category}
              onChange={setCategory}
              placeholder="Any hide"
              clearable
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Leather from"
              data={[
                { value: CHEAPEST, label: 'The cheapest way' },
                { value: 'buy', label: 'Bought tanned' },
                { value: 'tan', label: 'The cheapest tanner' },
                { value: 'spell', label: spell.name },
              ]}
              value={from}
              onChange={(v) => v && setFrom(v as LeatherWay | typeof CHEAPEST)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {shown.length} items
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Bought at the
            latest buy price, sold at the latest sell price less the 2% tax. A spool of thread lasts
            five items; a costume needle needs none.
          </p>
          <DataTable
            caption="Items made from hides and leather"
            columns={cols}
            rows={shown}
            rowKey={(r) => r.id}
            rowState={(r) => (level != null && r.level > level ? 'muted' : null)}
            minWidth={1440}
          />
        </div>
      </Panel>

      <Panel title="Tanners">
        <DataTable
          caption="Where to tan hides"
          columns={TANNER_COLUMNS}
          rows={tanners}
          rowKey={(t) => t.wikiUrl}
          minWidth={640}
        />
      </Panel>
    </div>
  );
}
