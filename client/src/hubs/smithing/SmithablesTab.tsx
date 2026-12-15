import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select } from '@mantine/core';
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
import type { SmithingSmithablesQuery as SmithablesData } from '../../gql/graphql';
import { SmithingSmithablesQuery } from '../../graphql/smithing';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { profitOf } from './blastfurnace';
import { LevelStatus, NotSynced, TabSkeleton, met } from './Shared';
import { bestXpItem, defaultMetal } from './smithables';
import classes from './smithing.module.css';

type Item = SmithablesData['smithingHub']['smithables']['metals'][number]['items'][number];

const columns = (level: number | null): DataTableColumn<Item>[] => [
  {
    id: 'name',
    header: 'Item',
    render: (i) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={i.wikiUrl}>{i.name}</WikiLink>
        {i.facility !== 'Anvil' && (
          <span className={tabClasses.subline}>Made at a {i.facility.toLowerCase()}</span>
        )}
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Smithing level',
    numeric: true,
    sortable: true,
    accessor: (i) => i.level,
    render: (i) => <Level level={i.level} met={met(level, i.level)} variant="inline" />,
  },
  { id: 'status', header: 'Status', render: (i) => <LevelStatus level={level} needed={i.level} /> },
  { id: 'bars', header: 'Bars', numeric: true, sortable: true, accessor: (i) => i.bars },
  { id: 'quantity', header: 'Makes', numeric: true, sortable: true, accessor: (i) => i.quantity },
  { id: 'xp', header: 'XP', numeric: true, sortable: true, accessor: (i) => i.xp },
  {
    id: 'cost',
    header: 'Materials (gp)',
    numeric: true,
    sortable: true,
    accessor: (i) => i.materialCost,
    render: (i) => <Gp value={i.materialCost} full />,
  },
  {
    id: 'value',
    header: 'Value (gp)',
    numeric: true,
    sortable: true,
    accessor: (i) => i.value,
    render: (i) => <Gp value={i.value} full />,
  },
  {
    id: 'profit',
    header: 'Profit (gp)',
    numeric: true,
    sortable: true,
    accessor: profitOf,
    render: (i) => <Gp value={profitOf(i)} signed full />,
  },
  {
    id: 'note',
    header: 'Also needs',
    render: (i) => (i.note ? <div className={tabClasses.wrapCell}>{i.note}</div> : '—'),
  },
];

/** Smithing → Smithing table: everything one metal makes, with bars, XP and live profit. */
export default function SmithablesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'smithing');
  const level = me.known ? me.level : null;
  const [pickedId, setPickedId] = useState<string | null>(null);

  const q = useQuery(SmithingSmithablesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.smithingHub.smithables;
  const cols = useMemo(() => columns(level), [level]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The smithing tables didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the smithing tables" tiles={2} />
    );
  }
  const metals = data.metals;
  const metal = metals.find((m) => m.id === pickedId) ?? defaultMetal(metals, level);
  if (!metal) return <NotSynced title="No smithing tables yet" what="The smithing tables are" />;

  const best = bestXpItem(
    metals.flatMap((m) => m.items),
    level,
  );
  const bestHere = bestXpItem(metal.items, level);
  const tile = (label: string, item: Item | null) => (
    <StatTile
      label={label}
      value={item ? item.xp.toLocaleString('en-GB') : '—'}
      unit={item ? 'XP each' : undefined}
      hint={
        item
          ? `${item.name} · ${item.bars} bar${item.bars === 1 ? '' : 's'}${item.note ? ` · ${item.note}` : ''}`
          : 'Nothing you can make yet'
      }
    />
  );

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Smithing" />}

      {level != null && (
        <div className={classes.tiles}>
          {tile('Best XP item, any metal', best)}
          {tile(`Best XP item, ${metal.name.toLowerCase()}`, bestHere)}
        </div>
      )}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the smithing tables"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title={`Made from ${metal.bar.toLowerCase()}s`}>
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              label="Metal"
              data={metals.map((m) => ({ value: m.id, label: m.name }))}
              value={metal.id}
              onChange={(v) => v && setPickedId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
          </div>
          <p className={tabClasses.count} aria-live="polite">
            {metal.items.length} items
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · XP, cost and value
            are for one go. Live prices: materials at the buy price, items at the sell price,
            without Grand Exchange tax.
          </p>
          <DataTable
            caption={`Items made from ${metal.bar.toLowerCase()}s`}
            columns={cols}
            rows={metal.items}
            rowKey={(i) => i.id}
            rowState={(i) =>
              i.id === bestHere?.id ? 'selected' : level != null && i.level > level ? 'muted' : null
            }
            minWidth={1120}
          />
        </div>
      </Panel>
    </div>
  );
}
