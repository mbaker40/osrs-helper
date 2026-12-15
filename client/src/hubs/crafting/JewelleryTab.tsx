import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { CraftingJewelleryQuery as JewelleryData } from '../../gql/graphql';
import { CraftingJewelleryQuery } from '../../graphql/crafting';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './crafting.module.css';
import { ALL, NO_GEM, filterJewellery, jewelleryMoney, type JewelleryMoney } from './jewellery';
import { best } from './money';
import { NotSynced, TabSkeleton, itemColumns, listInputs } from './Shared';

type Item = JewelleryData['craftingHub']['jewellery']['items'][number];
type Row = Item & { money: JewelleryMoney };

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

const columns = (level: number | null, magic: number | null): DataTableColumn<Row>[] => [
  ...itemColumns<Row>('Item', level),
  { id: 'xp', header: 'XP', numeric: true, sortable: true, accessor: (r) => r.xp },
  { id: 'materials', header: 'Materials', render: (r) => listInputs(r.inputs) },
  gp('cost', 'Materials (gp)', (r) => r.materialCost),
  gp('value', 'Sells for (gp)', (r) => r.money.value),
  gp('profit', 'Profit (gp)', (r) => r.money.profit, true),
  {
    id: 'enchanted',
    header: 'Enchants to',
    render: (r) =>
      r.enchant ? (
        <div className={tabClasses.midCell}>
          <WikiLink href={r.enchant.wikiUrl}>{r.enchant.item}</WikiLink>
          <span className={tabClasses.subline}>{r.enchant.spell}</span>
        </div>
      ) : (
        '—'
      ),
  },
  {
    id: 'magic',
    header: 'Magic level',
    numeric: true,
    sortable: true,
    accessor: (r) => r.enchant?.magicLevel,
    render: (r) =>
      r.enchant ? (
        <Level
          level={r.enchant.magicLevel}
          met={magic == null ? undefined : magic >= r.enchant.magicLevel}
          variant="inline"
        />
      ) : (
        '—'
      ),
  },
  gp('runes', 'Runes (gp)', (r) => r.enchant?.runeCost),
  gp('enchantedValue', 'Enchanted sells for (gp)', (r) => r.money.enchantedValue),
  gp('enchantedProfit', 'Profit, made and enchanted (gp)', (r) => r.money.enchantedProfit, true),
  {
    id: 'note',
    header: 'Also needs',
    render: (r) =>
      r.enchant?.note ? <div className={tabClasses.wrapCell}>{r.enchant.note}</div> : '—',
  },
];

const options = (all: string, values: readonly string[]) => [
  { value: ALL, label: all },
  ...values.map((v) => ({ value: v, label: v[0]!.toUpperCase() + v.slice(1) })),
];
const distinct = (values: readonly (string | null | undefined)[]) => [
  ...new Set(values.filter((v): v is string => v != null)),
];

/** Crafting → Jewellery: every piece by metal and gem, with profit plain and enchanted. */
export default function JewelleryTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'crafting');
  const level = me.known ? me.level : null;
  const myMagic = playerSkill(profile, 'magic');
  const magic = myMagic.known ? myMagic.level : null;
  const [metal, setMetal] = useState(ALL);
  const [gem, setGem] = useState(ALL);
  const [type, setType] = useState(ALL);
  const [usable, setUsable] = useState(false);

  const q = useQuery(CraftingJewelleryQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.craftingHub.jewellery;
  const all = useMemo(
    (): Row[] => (data?.items ?? []).map((i) => ({ ...i, money: jewelleryMoney(i) })),
    [data],
  );
  const cols = useMemo(() => columns(level, magic), [level, magic]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The jewellery didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the jewellery" tiles={3} />
    );
  }
  if (all.length === 0) return <NotSynced title="No jewellery data yet" what="The jewellery is" />;

  const rows = filterJewellery(all, { metal, gem, type, level: usable ? level : null });
  const bestXp = best(all, level, (r) => r.xp);
  const bestProfit = best(all, level, (r) => r.money.profit);
  const bestEnchanted = best(all, level, (r) =>
    magic != null && r.enchant && r.enchant.magicLevel <= magic ? r.money.enchantedProfit : null,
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
          label="Best profit, plain"
          value={<Gp value={bestProfit?.money.profit} signed />}
          unit={bestProfit ? 'gp each' : undefined}
          hint={
            bestProfit?.name ??
            (level == null ? 'Your Crafting level is not known' : 'No prices right now')
          }
        />
        <StatTile
          label="Best profit, enchanted"
          value={<Gp value={bestEnchanted?.money.enchantedProfit} signed />}
          unit={bestEnchanted ? 'gp each' : undefined}
          hint={
            bestEnchanted?.enchant
              ? `${bestEnchanted.enchant.item}, from ${bestEnchanted.name.toLowerCase()}`
              : level == null || magic == null
                ? 'Your Crafting or Magic level is not known'
                : 'Nothing you can enchant has a price'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the jewellery"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Jewellery">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              label="Metal"
              data={options('Any metal', distinct(all.map((r) => r.metal)))}
              value={metal}
              onChange={(v) => v && setMetal(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Gem"
              data={[
                ...options('Any gem', distinct(all.map((r) => r.gem))),
                { value: NO_GEM, label: 'No gem' },
              ]}
              value={gem}
              onChange={(v) => v && setGem(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              label="Type"
              data={options('Any type', distinct(all.map((r) => r.type)))}
              value={type}
              onChange={(v) => v && setType(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            {level != null && (
              <Checkbox
                className={classes.tick}
                label="Only what I can make"
                checked={usable}
                onChange={(e) => setUsable(e.currentTarget.checked)}
              />
            )}
          </div>
          <p className={classes.lead}>
            Amulets marked (u) are unstrung. Stringing one with a ball of wool gives 4 more XP, and
            only a strung amulet can be enchanted.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {rows.length} of {all.length} items
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Bought at the
            latest buy price, sold at the latest sell price less the 2% tax, with every rune bought
          </p>
          <DataTable
            caption="Jewellery"
            columns={cols}
            rows={rows}
            rowKey={(r) => r.id}
            rowState={(r) => (level != null && r.level > level ? 'muted' : null)}
            empty={<p className={tabClasses.count}>Nothing matches these filters.</p>}
            minWidth={2000}
          />
        </div>
      </Panel>
    </div>
  );
}
