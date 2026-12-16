import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Checkbox, Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Gp,
  Level,
  Panel,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import { FarmingCropsQuery } from '../../graphql/farming';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  costPerXp,
  CROP_TYPES,
  cropTypeName,
  formatDecimal,
  formatGrowth,
  growthHours,
  patchXp,
  planted,
  plantedPrice,
  totalXp,
  type Crop,
} from './crops';
import classes from './farming.module.css';
import { NotSynced, TabSkeleton } from './Shared';

function cropColumns(level: number | null, pay: boolean): DataTableColumn<Crop>[] {
  return [
    {
      id: 'name',
      header: 'Crop',
      sortable: true,
      accessor: (c) => c.name,
      render: (c) => (
        <div className={tabClasses.nameCell}>
          {c.name}
          <span className={tabClasses.subline}>{cropTypeName(c.type)}</span>
        </div>
      ),
    },
    {
      id: 'level',
      header: 'Level',
      numeric: true,
      sortable: true,
      accessor: (c) => c.level,
      render: (c) => (
        <Level
          level={c.level}
          met={level == null ? undefined : level >= c.level}
          variant="inline"
        />
      ),
    },
    {
      id: 'plantXp',
      header: 'Planting XP',
      numeric: true,
      sortable: true,
      accessor: (c) => c.plantXp,
    },
    {
      id: 'checkXp',
      header: 'Checking XP',
      numeric: true,
      sortable: true,
      accessor: (c) => c.checkXp,
    },
    {
      id: 'harvestXp',
      header: 'Harvest XP each',
      numeric: true,
      sortable: true,
      accessor: (c) => c.harvestXp,
    },
    {
      id: 'total',
      header: 'XP per patch',
      numeric: true,
      sortable: true,
      accessor: (c) => totalXp(c),
      render: (c) => {
        const total = totalXp(c);
        if (total == null) return '—';
        return (
          <>
            {formatDecimal(total, 1)}
            {patchXp(c).harvest == null && (
              <span className={tabClasses.subline}>without harvest</span>
            )}
            {c.harvestCount != null && c.harvestCount > 1 && (
              <span className={tabClasses.subline}>{c.harvestCount} picked</span>
            )}
          </>
        );
      },
    },
    {
      id: 'growth',
      header: 'Growth (hours)',
      numeric: true,
      sortable: true,
      accessor: growthHours,
      render: (c) => (
        <>
          {formatDecimal(growthHours(c), 2)}
          <span className={tabClasses.subline}>
            {c.growthStages} × {formatGrowth(c.stageMinutes / 60)}
          </span>
        </>
      ),
    },
    {
      id: 'payment',
      header: 'Gardener’s payment',
      render: (c) => (
        <div className={tabClasses.midCell}>
          {c.payment.length
            ? c.payment.map((p) => `${p.quantity} × ${p.item}`).join(', ')
            : c.protectionNote || '—'}
          {c.protectedBy.length > 0 && (
            <span className={tabClasses.subline}>or {c.protectedBy.join(' or ')}</span>
          )}
        </div>
      ),
    },
    {
      id: 'seed',
      header: 'Planted',
      render: (c) => <div className={tabClasses.midCell}>{planted(c)}</div>,
    },
    { id: 'seeds', header: 'Per patch', numeric: true, accessor: (c) => c.seedsPerPatch },
    {
      id: 'seedPrice',
      header: 'Seed or sapling (gp)',
      numeric: true,
      sortable: true,
      accessor: plantedPrice,
      render: (c) => <Gp value={plantedPrice(c)} full />,
    },
    {
      id: 'producePrice',
      header: 'Produce (gp)',
      numeric: true,
      sortable: true,
      accessor: (c) => c.producePrice?.low,
      render: (c) => <Gp value={c.producePrice?.low} full />,
    },
    {
      id: 'costPerXp',
      header: 'Cost per XP (gp)',
      numeric: true,
      sortable: true,
      accessor: (c) => costPerXp(c, pay),
      render: (c) => <Gp value={costPerXp(c, pay)} decimals={2} />,
    },
    {
      id: 'wiki',
      header: 'Link',
      render: (c) => (
        <span className={classes.cellLink}>
          <WikiLink href={c.wikiUrl}>Wiki</WikiLink>
        </span>
      ),
    },
  ];
}

/** Farming → Crops: every crop's level, XP, growth time, protection and live cost. */
export default function CropsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'farming');
  const level = me.known ? me.level : null;
  const [type, setType] = useState<string | null>(null);
  const [plantable, setPlantable] = useState(false);
  const [pay, setPay] = useState(false);

  const q = useQuery(FarmingCropsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.farmingHub.crops;
  const columns = useMemo(() => cropColumns(level, pay), [level, pay]);

  if (!data) {
    return q.error ? (
      <ErrorState
        title="Crops didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading crops" tiles={2} />
    );
  }
  if (data.crops.length === 0) return <NotSynced title="No crop data yet" what="The crop table" />;

  const onlyMine = plantable && level != null;
  const rows = data.crops.filter(
    (c) => (type == null || c.type === type) && (!onlyMine || c.level <= level),
  );

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Farming" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh crops"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Crops">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              label="Type"
              data={[{ value: '', label: 'All types' }, ...CROP_TYPES]}
              value={type ?? ''}
              onChange={(v) => setType(v || null)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <Checkbox
              className={classes.tick}
              label="Only crops I can plant"
              disabled={level == null}
              checked={onlyMine}
              onChange={(e) => setPlantable(e.currentTarget.checked)}
            />
            <Checkbox
              className={classes.tick}
              label="Count the gardener’s payment"
              checked={pay}
              onChange={(e) => setPay(e.currentTarget.checked)}
            />
          </div>
          <p className={classes.lead}>
            XP per patch counts the harvest only where the Wiki says how much it assumes. Cost is
            the seed or sapling, with nothing taken off for what you harvest.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            {rows.length} of {data.crops.length} crops
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Costs use the
            latest buy prices, produce the latest sell prices
          </p>
          <DataTable
            caption="Farming crops"
            columns={columns}
            rows={rows}
            rowKey={(c) => c.id}
            rowState={(c) => (level != null && c.level > level ? 'muted' : null)}
            defaultSort={{ columnId: 'level', direction: 'asc' }}
            minWidth={1560}
            pageSize={30}
            empty={
              <EmptyState
                title="No crops match"
                headingLevel={3}
                description="Choose another type, or show crops above your level."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
