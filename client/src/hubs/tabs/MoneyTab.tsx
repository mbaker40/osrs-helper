import { useMemo, useState } from 'react';
import { Switch } from '@mantine/core';
import { DataTable, EmptyState, Gp, WikiLink, type DataTableColumn } from '../../components';
import { formatNumber } from '../../lib/format';
import type { HubTabProps, SkillHub } from '../types';
import { SkillReqs, levelOf } from './shared';
import classes from './tabs.module.css';

type MoneyMaker = SkillHub['moneyMakers'][number];

const INTENSITY_RANK: Record<string, number> = { Low: 0, Moderate: 1, High: 2 };

/** Wiki money-making guides that need this skill, with requirements checked against the profile. */
export default function MoneyTab({ hub, profile }: HubTabProps) {
  const name = hub.skill.name;
  const [metOnly, setMetOnly] = useState(true);

  const met = useMemo(
    () =>
      new Set(
        hub.moneyMakers.filter((m) =>
          m.skillReqs.every((r) => levelOf(profile, r.skill) >= r.level),
        ),
      ),
    [hub.moneyMakers, profile],
  );
  const rows = useMemo(
    () => (metOnly ? hub.moneyMakers.filter((m) => met.has(m)) : hub.moneyMakers),
    [hub.moneyMakers, met, metOnly],
  );

  const columns = useMemo<DataTableColumn<MoneyMaker>[]>(
    () => [
      {
        id: 'name',
        header: 'Method',
        sortable: true,
        accessor: (m) => m.name,
        render: (m) => (
          <div className={classes.nameCell}>
            <WikiLink href={m.wikiUrl}>{m.name}</WikiLink>
          </div>
        ),
      },
      {
        id: 'gp',
        header: 'GP/hr',
        numeric: true,
        sortable: true,
        accessor: (m) => m.gpPerHour,
        render: (m) => (
          <span className={classes.nowrap}>
            <Gp value={m.gpPerHour} signed />
            {!m.live && m.gpPerHour != null && <span className={classes.subline}>wiki figure</span>}
          </span>
        ),
      },
      {
        id: 'intensity',
        header: 'Intensity',
        sortable: true,
        accessor: (m) => (m.intensity ? (INTENSITY_RANK[m.intensity] ?? 3) : null),
        render: (m) => m.intensity ?? '—',
      },
      { id: 'category', header: 'Category', sortable: true, accessor: (m) => m.category },
      {
        id: 'reqs',
        header: 'Skill requirements',
        accessor: (m) => (met.has(m) ? 1 : 0),
        render: (m) => (
          <div className={classes.midCell}>
            <SkillReqs reqs={m.skillReqs} profile={profile} />
          </div>
        ),
      },
    ],
    [met, profile],
  );

  if (hub.moneyMakers.length === 0) {
    return (
      <EmptyState
        title={`No hourly money makers for ${name}`}
        description="The wiki files no hourly money-making guide under this skill. Guides paid by the run, such as herb runs, are not listed here."
      />
    );
  }

  return (
    <div className={classes.panelBody}>
      <div className={classes.toolbar}>
        <Switch
          size="md"
          className={classes.switch}
          label="I meet all requirements"
          checked={metOnly}
          onChange={(e) => setMetOnly(e.currentTarget.checked)}
        />
      </div>
      <p className={classes.count} aria-live="polite">
        {formatNumber(rows.length)} of {formatNumber(hub.moneyMakers.length)} money makers ·{' '}
        {formatNumber(met.size)} you meet every skill requirement for · GP/hr from latest Grand
        Exchange prices unless marked "wiki figure" · quest and item requirements are on the wiki
        page
      </p>
      <DataTable
        caption={`Money makers that need ${name}`}
        columns={columns}
        rows={rows}
        rowKey={(m) => m.name}
        defaultSort={{ columnId: 'gp', direction: 'desc' }}
        maxHeight="70vh"
        minWidth={880}
        empty={
          <EmptyState
            headingLevel={3}
            title="You don't meet the requirements for any of these yet"
            description={`Turn off "I meet all requirements" to see all ${hub.moneyMakers.length}. If your levels are missing, use Fetch levels in the top bar.`}
          />
        }
      />
    </div>
  );
}
