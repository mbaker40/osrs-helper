import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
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
import type { WoodcuttingAxesQuery as AxesData } from '../../gql/graphql';
import { WoodcuttingAxesQuery } from '../../graphql/woodcutting';
import { formatDate } from '../../lib/format';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { AXE_GROUPS, axeStatus, axeTiers, tierAxe, type AxeTiers } from './axes';
import { NotSynced, TabSkeleton } from './Shared';
import classes from './woodcutting.module.css';

type Axe = AxesData['woodcuttingHub']['axes']['axes'][number];

function columns(
  level: number | null,
  attack: number | null,
  tiers: AxeTiers | null,
  withShop: boolean,
): DataTableColumn<Axe>[] {
  const cols: DataTableColumn<Axe>[] = [
    {
      id: 'name',
      header: 'Axe',
      render: (a) => (
        <div className={tabClasses.nameCell}>
          <WikiLink href={a.wikiUrl}>{a.name}</WikiLink>
          {a.note && <span className={tabClasses.subline}>{a.note}</span>}
        </div>
      ),
    },
    {
      id: 'woodcutting',
      header: 'Woodcutting level to chop',
      numeric: true,
      accessor: (a) => a.woodcuttingLevel,
      render: (a) => (
        <Level
          level={a.woodcuttingLevel}
          met={level == null ? undefined : level >= a.woodcuttingLevel}
          variant="inline"
        />
      ),
    },
    {
      id: 'attack',
      header: 'Attack level to wield',
      numeric: true,
      accessor: (a) => a.attackLevel,
      render: (a) => (
        <Level
          level={a.attackLevel}
          met={attack == null || a.attackLevel == null ? undefined : attack >= a.attackLevel}
          variant="inline"
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      render: (a) => {
        if (level == null || !tiers) return '—';
        const s = axeStatus(a, level, tiers);
        if (s.kind === 'best') return <Status tone="success">Best you can use</Status>;
        if (s.kind === 'usable') return <Status tone="neutral">Usable</Status>;
        if (s.kind === 'next')
          return <Status tone="info">Next upgrade: needs level {s.level}</Status>;
        return <Status tone="danger">Needs level {s.level}</Status>;
      },
    },
  ];
  if (withShop)
    cols.push({
      id: 'shop',
      header: 'Shop price (gp)',
      numeric: true,
      accessor: (a) => a.shopPrice,
      render: (a) => (a.shopPrice == null ? 'Not sold' : <Gp value={a.shopPrice} full />),
    });
  cols.push({
    id: 'price',
    header: 'GE price (gp)',
    numeric: true,
    accessor: (a) => a.price?.high,
    render: (a) => <Gp value={a.price?.high} />,
  });
  return cols;
}

/** Woodcutting → Axes: which axes the player can chop with, the best tier and the next one. */
export default function AxesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'woodcutting');
  const level = me.known ? me.level : null;
  const myAttack = playerSkill(profile, 'attack');
  const attack = myAttack.known ? myAttack.level : null;

  const q = useQuery(WoodcuttingAxesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.woodcuttingHub.axes;
  const axes = data?.axes;

  const tiers = useMemo(
    () => (axes?.length && level != null ? axeTiers(axes, level) : null),
    [axes, level],
  );
  const groups = useMemo(
    () =>
      AXE_GROUPS.map((g) => {
        const rows = (axes ?? []).filter((a) => a.group === g.group);
        return {
          ...g,
          rows,
          cols: columns(
            level,
            attack,
            tiers,
            rows.some((a) => a.shopPrice != null),
          ),
        };
      }).filter((g) => g.rows.length > 0),
    [axes, level, attack, tiers],
  );

  if (!axes) {
    return q.error ? (
      <ErrorState
        title="The axe list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading axes" tiles={2} />
    );
  }
  if (axes.length === 0) return <NotSynced title="No axe data yet" what="The axe list" />;

  const best = tierAxe(axes, tiers?.bestLevel ?? null);
  const next = tierAxe(axes, tiers?.nextLevel ?? null);
  const sameTier = (tierLevel: number, name: string) =>
    axes.filter((a) => a.woodcuttingLevel === tierLevel && a.name !== name).map((a) => a.name);
  const unknownHint = 'Your Woodcutting level is not known';

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Woodcutting" />}

      <div className={classes.tiles}>
        <StatTile
          label="Best axe you can use"
          value={level == null ? '—' : best ? best.name : 'None'}
          hint={
            level == null
              ? unknownHint
              : best
                ? `Needs Woodcutting ${best.woodcuttingLevel}.${
                    sameTier(best.woodcuttingLevel, best.name).length
                      ? ` Same level: ${sameTier(best.woodcuttingLevel, best.name).join(', ')}.`
                      : ''
                  }`
                : 'No axe in the list is usable at your level'
          }
        />
        <StatTile
          label="Next upgrade"
          value={level == null ? '—' : next ? `Level ${next.woodcuttingLevel}` : 'None'}
          hint={
            level == null
              ? unknownHint
              : next
                ? [next.name, ...sameTier(next.woodcuttingLevel, next.name)].join(', ')
                : 'You can use every axe in the list'
          }
        />
      </div>

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the axe list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <p className={classes.lead}>
        <strong>Chopping needs only the Woodcutting level.</strong> The Attack level is for wielding
        the axe; without it the axe still works from the inventory, and takes a slot there. Status
        is based on your Woodcutting level alone. Axes that need the same Woodcutting level are
        treated as one tier: the Wiki’s tables do not rank them against each other. The other
        requirements the Wiki notes on an axe are shown under its name and are not checked.
      </p>
      <p className={tabClasses.count}>
        {axes.length} axes
        {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Grand Exchange prices
        are the latest buy prices
      </p>

      {groups.map((g) => (
        <Panel key={g.group} title={g.title}>
          <div className={tabClasses.panelBody}>
            <DataTable
              caption={g.title}
              columns={g.cols}
              rows={g.rows}
              rowKey={(a) => a.id}
              rowState={(a) =>
                level != null && tiers && axeStatus(a, level, tiers).kind === 'best'
                  ? 'selected'
                  : null
              }
              minWidth={840}
            />
          </div>
        </Panel>
      ))}
    </div>
  );
}
