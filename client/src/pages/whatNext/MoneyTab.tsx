import { useMemo, useState } from 'react';
import { SegmentedControl } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { DataTable, EmptyState, Gp, Panel, WikiLink, type DataTableColumn } from '../../components';
import { skillName } from '../../lib/skills';
import { rankMoney, type MoneyPick, type Mode, type Player } from '../../lib/whatNext';
import shared from '../pages.module.css';
import type { PlannerData } from './usePlanner';
import classes from './WhatNext.module.css';

type Maker = PlannerData['planner']['moneyMakers'][number];

const reqText = (p: MoneyPick<Maker>) =>
  p.maker.skillReqs.length
    ? p.maker.skillReqs.map((r) => `${skillName(r.skill)} ${r.level}`).join(', ')
    : 'None listed';

export function MoneyTab({ data, player }: { data: PlannerData; player: Player }) {
  const [mode, setMode] = useState<Mode>('afk');
  const narrow = useMediaQuery('(max-width: 639px)');
  const { eligible, almost } = useMemo(
    () => rankMoney(data.planner.moneyMakers, player.levels, mode),
    [data, player, mode],
  );
  const [top, ...rest] = eligible;

  const columns: DataTableColumn<MoneyPick<Maker>>[] = [
    {
      id: 'name',
      header: 'Method',
      accessor: (p) => p.maker.name,
      render: (p) => <WikiLink href={p.maker.wikiUrl}>{p.maker.name}</WikiLink>,
    },
    { id: 'category', header: 'Category', accessor: (p) => p.maker.category },
    { id: 'reqs', header: 'Requirements', accessor: reqText },
    {
      id: 'gp',
      header: 'GP/hr',
      numeric: true,
      sortable: true,
      accessor: (p) => p.maker.gpPerHour,
      render: (p) => <Gp value={p.maker.gpPerHour} />,
    },
  ];
  const almostColumns: DataTableColumn<MoneyPick<Maker>>[] = [
    columns[0]!,
    {
      id: 'missing',
      header: 'Levels to go',
      accessor: (p) =>
        p.missing.map((s) => `${skillName(s.skill)} ${s.have} → ${s.need}`).join(', '),
    },
    columns[3]!,
  ];

  return (
    <div className={shared.stack}>
      <div className={classes.controls}>
        <span className={classes.controlLabel} id="money-mode">
          Show
        </span>
        <SegmentedControl
          orientation={narrow ? 'vertical' : 'horizontal'}
          fullWidth={narrow}
          aria-labelledby="money-mode"
          value={mode}
          onChange={(v) => setMode(v as Mode)}
          data={[
            { value: 'afk', label: 'AFK (low intensity)' },
            { value: 'active', label: 'Active (moderate, high)' },
          ]}
        />
      </div>
      <p className={shared.note}>
        Wiki money-making guides your levels meet, best GP/hr first, priced from live Grand Exchange
        data. Guides list skill levels only: check quests and items on each guide.
        {player.ironman &&
          ' On an ironman, these figures are what the items would sell for; you can’t sell them on the Grand Exchange.'}
      </p>

      {top ? (
        <Panel
          emphasis
          title="Top pick"
          actions={<span className={shared.marker}>{top.maker.category}</span>}
        >
          <div className={classes.pick}>
            <div className={classes.detail}>
              <p className={classes.pickMethod}>
                <WikiLink href={top.maker.wikiUrl}>{top.maker.name}</WikiLink>
              </p>
              <p className={shared.small}>Requirements: {reqText(top)}.</p>
              {!top.maker.live && (
                <p className={shared.small}>
                  GP/hr is the Wiki’s figure: live prices were missing.
                </p>
              )}
            </div>
            <dl className={classes.figures}>
              <div>
                <dt>GP/hr</dt>
                <dd>
                  <Gp value={top.maker.gpPerHour} />
                </dd>
              </div>
              <div>
                <dt>Intensity</dt>
                <dd>{top.maker.intensity}</dd>
              </div>
            </dl>
          </div>
        </Panel>
      ) : (
        <EmptyState
          title="No money maker fits yet"
          description="None of the guides in this group have levels you meet, or your levels are unknown."
        />
      )}

      {rest.length > 0 && (
        <Panel title="Also good" flush>
          <DataTable
            caption="More money makers your levels meet"
            columns={columns}
            rows={rest}
            rowKey={(p) => p.maker.name}
            pageSize={10}
            minWidth={640}
          />
        </Panel>
      )}

      {almost.length > 0 && (
        <Panel title="Almost there" flush>
          <DataTable
            caption="Money makers within 10 levels"
            columns={almostColumns}
            rows={almost.slice(0, 10)}
            rowKey={(p) => p.maker.name}
            minWidth={560}
          />
        </Panel>
      )}
    </div>
  );
}
