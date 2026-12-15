import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { LineChart } from '@mantine/charts';
import { SegmentedControl, SimpleGrid, Skeleton } from '@mantine/core';
import {
  EmptyState,
  ErrorState,
  InfoIcon,
  Panel,
  StatTile,
  WikiLink,
  describeLoadError,
} from '../../components';
import type { HistoryPeriod } from '../../gql/graphql';
import { XpHistoryQuery } from '../../graphql/rates';
import { formatDate, formatDateTime, formatNumber } from '../../lib/format';
import type { HubTabProps } from '../types';
import classes from './tabs.module.css';

const PERIODS: { value: HistoryPeriod; label: string; noun: string }[] = [
  { value: 'WEEK', label: 'Week', noun: 'week' },
  { value: 'MONTH', label: 'Month', noun: 'month' },
  { value: 'YEAR', label: 'Year', noun: 'year' },
];
const DAY_MS = 86_400_000;

const tickDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** `count` evenly spaced values from min to max, so the time axis is regular, not per-snapshot. */
function evenTicks(min: number, max: number, count: number): number[] {
  if (max <= min) return [min];
  return Array.from({ length: count }, (_, i) => min + ((max - min) * i) / (count - 1));
}

/**
 * Abbreviates an axis value with just enough decimals that neighbouring ticks differ: a month of
 * XP often spans 8.14m–8.23m, which plain abbreviation would label "8.2m" five times.
 */
function axisValue(value: number, range: number): string {
  const abs = Math.abs(value);
  const [divisor, unit] =
    abs >= 1_000_000_000
      ? [1_000_000_000, 'b']
      : abs >= 1_000_000
        ? [1_000_000, 'm']
        : abs >= 10_000
          ? [1_000, 'k']
          : [1, ''];
  if (divisor === 1) return formatNumber(value);
  const step = range / divisor / 4;
  const decimals = step > 0 ? Math.max(0, Math.min(3, Math.ceil(-Math.log10(step)))) : 1;
  return `${(value / divisor).toFixed(decimals)}${unit}`;
}

/** XP over time for this skill, from Wise Old Man snapshots of the profile's username. */
export default function HistoryTab({ hub, profile }: HubTabProps) {
  const name = hub.skill.name;
  const username = profile.username.trim();
  const [period, setPeriod] = useState<HistoryPeriod>('MONTH');
  const noun = PERIODS.find((p) => p.value === period)!.noun;
  const q = useQuery(XpHistoryQuery, {
    variables: { username, skill: hub.skill.id, period },
    skip: !username,
  });

  const points = useMemo(() => {
    const seen = new Set<number>();
    return (q.data?.xpHistory.points ?? [])
      .map((p) => ({ ts: new Date(p.date).getTime(), xp: p.xp }))
      .filter((p) => Number.isFinite(p.ts) && !seen.has(p.ts) && seen.add(p.ts))
      .sort((a, b) => a.ts - b.ts);
  }, [q.data]);

  if (!username) {
    return (
      <EmptyState
        title="This profile has no username"
        description={`XP history is looked up by OSRS username. Add one to see ${name} XP over time.`}
        action={<Link to="/settings">Add a username in Settings</Link>}
      />
    );
  }

  const switcher = (
    <SegmentedControl
      aria-label="History period"
      data={PERIODS}
      value={period}
      onChange={(v) => setPeriod(v as HistoryPeriod)}
    />
  );

  let body;
  if (q.error && !q.data) {
    body = (
      <ErrorState
        headingLevel={3}
        title="XP history didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    );
  } else if (!q.data) {
    body = (
      <div aria-busy="true" aria-label="Loading XP history" className={classes.panelBody}>
        <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
          <Skeleton height={80} />
          <Skeleton height={80} />
          <Skeleton height={80} />
          <Skeleton height={80} />
        </SimpleGrid>
        <Skeleton height={320} />
      </div>
    );
  } else if (!q.data.xpHistory.tracked) {
    body = (
      <EmptyState
        headingLevel={3}
        title={`"${username}" is not tracked on Wise Old Man`}
        description={
          <>
            <p>
              XP history comes from Wise Old Man, which only has snapshots for accounts that have
              been added to it. History starts from the day an account is first tracked there;
              nothing earlier can be recovered.
            </p>
            <p>
              <WikiLink href="https://wiseoldman.net">wiseoldman.net</WikiLink>
            </p>
          </>
        }
      />
    );
  } else if (points.length < 2) {
    body = (
      <EmptyState
        headingLevel={3}
        title={`Not enough snapshots in the last ${noun}`}
        description={
          points.length === 1
            ? `Wise Old Man has one ${name} snapshot for "${username}" in this period (${formatNumber(points[0]!.xp)} XP on ${formatDate(new Date(points[0]!.ts).toISOString())}). A chart needs at least two. Try a longer period.`
            : `Wise Old Man has no ${name} snapshots for "${username}" in this period. Try a longer period; snapshots are only taken when the account is updated there.`
        }
      />
    );
  } else {
    const first = points[0]!;
    const last = points[points.length - 1]!;
    const gained = last.xp - first.xp;
    const days = Math.max(1, (last.ts - first.ts) / DAY_MS);
    // XP only goes up, so a snapshot above the saved Hiscores XP means the two are not the
    // same account at the same time: a changed username, or levels that need re-fetching.
    const savedXp = profile.skills[hub.skill.id]?.xp ?? null;
    const mismatch = savedXp !== null && last.xp > savedXp;
    body = (
      <div className={classes.panelBody}>
        <p>
          Wise Old Man snapshots for <strong>{username}</strong>.
        </p>
        {mismatch && (
          <p className={`${classes.notice} ${classes.noticeWarning}`} role="alert">
            <InfoIcon className={classes.noticeIcon} />
            <span>
              <strong>This may not be your account&apos;s history.</strong> The latest snapshot here
              is {formatNumber(last.xp)} {name} XP, but this profile&apos;s saved levels show{' '}
              {formatNumber(savedXp)}. Check the profile&apos;s username, then use{' '}
              <strong>Fetch levels</strong>.
            </span>
          </p>
        )}
        <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
          <StatTile
            label="XP gained"
            value={formatNumber(gained)}
            hint={`over ${days < 1.5 ? '1 day' : `${Math.round(days)} days`}`}
          />
          <StatTile label="XP per day" value={formatNumber(gained / days)} />
          <StatTile
            label="Latest XP"
            value={formatNumber(last.xp)}
            hint={formatDateTime(new Date(last.ts).toISOString())}
          />
          <StatTile label="Snapshots" value={formatNumber(points.length)} />
        </SimpleGrid>
        <p>
          {gained > 0
            ? `${formatNumber(gained)} ${name} XP gained between ${formatDate(new Date(first.ts).toISOString())} and ${formatDate(new Date(last.ts).toISOString())}, about ${formatNumber(gained / days)} XP a day.`
            : `No ${name} XP gained between ${formatDate(new Date(first.ts).toISOString())} and ${formatDate(new Date(last.ts).toISOString())}.`}
        </p>
        <div
          className={classes.chart}
          role="img"
          aria-label={`Line chart of ${name} XP over the last ${noun}. ${formatNumber(first.xp)} XP at the start, ${formatNumber(last.xp)} XP at the end.`}
        >
          <LineChart
            h={320}
            data={points}
            dataKey="ts"
            series={[{ name: 'xp', label: `${name} XP`, color: 'var(--color-accent)' }]}
            curveType="linear"
            strokeWidth={2}
            withDots={points.length <= 60}
            dotProps={{ r: 2 }}
            gridAxis="y"
            gridColor="var(--color-border-subtle)"
            textColor="var(--color-text-muted)"
            valueFormatter={(v) => axisValue(v, last.xp - first.xp)}
            xAxisProps={{
              type: 'number',
              scale: 'time',
              domain: ['dataMin', 'dataMax'],
              ticks: evenTicks(first.ts, last.ts, 6),
              tickFormatter: tickDate,
            }}
            yAxisProps={{ domain: ['dataMin', 'dataMax'], width: 64 }}
            tooltipProps={{
              content: ({ payload }) => {
                const p = payload?.[0]?.payload as { ts: number; xp: number } | undefined;
                if (!p) return null;
                return (
                  <div className={classes.tooltip}>
                    <div className={classes.muted}>
                      {formatDateTime(new Date(p.ts).toISOString())}
                    </div>
                    <div>
                      <strong>{formatNumber(p.xp)}</strong> XP
                    </div>
                  </div>
                );
              },
            }}
          />
        </div>
        <p className={classes.count}>
          The y-axis starts at the lowest value in the period, not at zero. Snapshots are from Wise
          Old Man and are only taken when the account is updated there.
        </p>
      </div>
    );
  }

  return (
    <Panel title={`${name} XP over the last ${noun}`} actions={switcher}>
      {body}
    </Panel>
  );
}
