import { useMemo, useState } from 'react';
import { Select, Switch } from '@mantine/core';
import {
  DataTable,
  EmptyState,
  Gp,
  Level,
  SkillIcon,
  type DataTableColumn,
} from '../../components';
import { formatNumber } from '../../lib/format';
import type { Attention } from '../../gql/graphql';
import type { HubTabProps, SkillHub } from '../types';
import {
  EstMarker,
  LevelUnknownNotice,
  NotResearched,
  SourceLink,
  formatRate,
  playerSkill,
} from './shared';
import classes from './tabs.module.css';

type Method = SkillHub['combatMethods'][number];

const ATTENTION: Record<Attention, { label: string; rank: number; hint: string }> = {
  AFK: { label: 'AFK', rank: 0, hint: 'Minutes between inputs' },
  LOW: { label: 'Low', rank: 1, hint: 'Occasional inputs' },
  MEDIUM: { label: 'Medium', rank: 2, hint: 'Regular inputs' },
  HIGH: { label: 'High', rank: 3, hint: 'Constant inputs' },
};
const ATTENTION_OPTIONS = (Object.keys(ATTENTION) as Attention[]).map((a) => ({
  value: a,
  label: ATTENTION[a].label,
}));

/** Researched combat training methods for a combat hub. */
export default function MethodsTab({ hub, profile }: HubTabProps) {
  const name = hub.skill.name;
  const me = playerSkill(profile, hub.skill.id);
  const [attention, setAttention] = useState<string | null>(null);
  const [availableOnly, setAvailableOnly] = useState(true);

  const rows = useMemo(
    () =>
      hub.combatMethods.filter(
        (m) =>
          (!attention || m.attention === attention) && (!availableOnly || m.fromLevel <= me.level),
      ),
    [hub.combatMethods, attention, availableOnly, me.level],
  );

  const columns = useMemo<DataTableColumn<Method>[]>(
    () => [
      {
        id: 'name',
        header: 'Method',
        sortable: true,
        accessor: (m) => m.name,
        render: (m) => <div className={classes.nameCell}>{m.name}</div>,
      },
      {
        id: 'from',
        header: 'From level',
        numeric: true,
        sortable: true,
        accessor: (m) => m.fromLevel,
        render: (m) => <Level level={m.fromLevel} met={me.level >= m.fromLevel} variant="inline" />,
      },
      {
        id: 'xp',
        header: 'XP/hr',
        numeric: true,
        sortable: true,
        accessor: (m) => m.xpPerHourHigh ?? m.xpPerHourLow,
        render: (m) => (
          <span className={classes.nowrap}>
            {formatRate(m.xpPerHourLow, m.xpPerHourHigh) ?? '—'} {m.estimated && <EstMarker />}
          </span>
        ),
      },
      {
        id: 'gp',
        header: 'GP/hr',
        numeric: true,
        sortable: true,
        accessor: (m) => m.gpPerHour,
        render: (m) => <Gp value={m.gpPerHour} signed />,
      },
      {
        id: 'attention',
        header: 'Attention',
        sortable: true,
        accessor: (m) => ATTENTION[m.attention].rank,
        render: (m) => (
          <span title={ATTENTION[m.attention].hint}>{ATTENTION[m.attention].label}</span>
        ),
      },
      {
        id: 'style',
        header: 'Style',
        sortable: true,
        accessor: (m) => m.style,
        render: (m) => <div className={classes.midCell}>{m.style}</div>,
      },
      {
        id: 'trains',
        header: 'Trains',
        render: (m) => (
          <span className={classes.req}>
            {m.trains.map((s) => (
              <SkillIcon key={s} skill={s} />
            ))}
          </span>
        ),
      },
      {
        id: 'requirements',
        header: 'Requirements',
        render: (m) => (
          <div className={classes.wrapCell}>
            {m.requirements.length ? m.requirements.join('; ') : '—'}
          </div>
        ),
      },
      {
        id: 'notes',
        header: 'Notes',
        render: (m) => <div className={classes.wrapCell}>{m.notes || '—'}</div>,
      },
      { id: 'source', header: 'Source', render: (m) => <SourceLink href={m.sourceUrl} /> },
    ],
    [me.level],
  );

  if (hub.combatMethods.length === 0) {
    return (
      <NotResearched
        title="No training methods yet"
        command={`Ask Claude: regenerate the ${name} methods`}
      />
    );
  }

  return (
    <div className={classes.stack}>
      {!me.known && <LevelUnknownNotice skill={name} />}
      <div className={classes.panelBody}>
        <div className={classes.toolbar}>
          <Select
            label="Attention"
            placeholder="Any attention"
            data={ATTENTION_OPTIONS}
            value={attention}
            onChange={setAttention}
            clearable
            comboboxProps={{ withinPortal: true }}
          />
          <Switch
            size="md"
            className={classes.switch}
            label="Available at my level"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.currentTarget.checked)}
          />
        </div>
        <p className={classes.count} aria-live="polite">
          {formatNumber(rows.length)} of {formatNumber(hub.combatMethods.length)} methods ·
          Editorial: researched, not generated from data
        </p>
        <DataTable
          caption={`${name} training methods`}
          columns={columns}
          rows={rows}
          rowKey={(m) => m.id}
          defaultSort={{ columnId: 'xp', direction: 'desc' }}
          minWidth={1280}
          empty={
            <EmptyState
              headingLevel={3}
              title="No methods match"
              description={`Clear the attention filter, or turn off "Available at my level" to see methods above level ${me.level}.`}
            />
          }
        />
      </div>
    </div>
  );
}
