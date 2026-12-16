/**
 * One item's price and volume chart on a Bot watch detail page. 30 days and 1 year come from the
 * Wiki's real-time prices (daily points for a year, 6-hourly for a month); 90 days crops the year;
 * "All years" is Jagex's guide price via Weird Gloop, back to 2015. Dated markers (sourced ban
 * waves) are drawn as labelled vertical lines and listed under the chart.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { SegmentedControl, Skeleton } from '@mantine/core';
import { BarChart, LineChart } from '@mantine/charts';
import { describeLoadError, EmptyState, ErrorState } from '../components';
import type { Lookback } from '../gql/graphql';
import { ItemGuideHistoryQuery, ItemSeriesQuery } from '../graphql/ge';
import { abbreviateGp, formatDate, formatNumber } from '../lib/format';
import { mid } from '../lib/ge';
import classes from './BotWatchPage.module.css';
import shared from './pages.module.css';

export type ChartPeriod = '30d' | '90d' | '1y' | 'all';
const PERIODS: { value: ChartPeriod; label: string; long: string }[] = [
  { value: '30d', label: '30d', long: 'the last 30 days' },
  { value: '90d', label: '90d', long: 'the last 90 days' },
  { value: '1y', label: '1y', long: 'the last year' },
  { value: 'all', label: 'All', long: 'every year since it was released' },
];
const SERIES_LOOKBACK: Record<Exclude<ChartPeriod, 'all'>, Lookback> = {
  '30d': 'MONTH',
  '90d': 'YEAR',
  '1y': 'YEAR',
};
const DAY = 86_400;

export interface ChartMarker {
  /** YYYY-MM-DD. */
  date: string;
  label: string;
}

interface Point {
  timestamp: number;
  price: number | null;
  volume: number | null;
}

const tick = (unix: number, period: ChartPeriod) =>
  new Date(unix * 1000).toLocaleDateString(
    undefined,
    period === '30d' || period === '90d'
      ? { day: 'numeric', month: 'short' }
      : period === '1y'
        ? { month: 'short', year: '2-digit' }
        : { year: 'numeric' },
  );
const markerTime = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000;

function useChartPoints(itemId: number, period: ChartPeriod, nowMs: number) {
  const series = useQuery(ItemSeriesQuery, {
    variables: { id: itemId, lookback: period === 'all' ? 'YEAR' : SERIES_LOOKBACK[period] },
    skip: period === 'all',
  });
  const guide = useQuery(ItemGuideHistoryQuery, {
    variables: { id: itemId },
    skip: period !== 'all',
  });
  const q = period === 'all' ? guide : series;
  const points = useMemo<Point[] | undefined>(() => {
    if (period === 'all')
      return guide.data?.itemGuideHistory.map((p) => ({
        timestamp: p.timestamp,
        price: p.price,
        volume: p.volume ?? null,
      }));
    const raw = series.data?.itemSeries;
    if (!raw) return undefined;
    const from = period === '90d' ? nowMs / 1000 - 90 * DAY : -Infinity;
    return raw
      .filter((p) => p.timestamp >= from)
      .map((p) => ({
        timestamp: p.timestamp,
        price: mid(p),
        volume: (p.highVolume ?? 0) + (p.lowVolume ?? 0),
      }));
  }, [period, guide.data, series.data, nowMs]);
  return { points, error: q.error, loading: q.loading, refetch: () => void q.refetch() };
}

export function BotItemChart({
  itemId,
  name,
  markers = [],
  initialPeriod = '90d',
  nowMs,
}: {
  itemId: number;
  name: string;
  markers?: readonly ChartMarker[];
  initialPeriod?: ChartPeriod;
  /** Fixed per page render so every chart crops 90 days at the same moment. */
  nowMs: number;
}) {
  const [period, setPeriod] = useState<ChartPeriod>(initialPeriod);
  const { points, error, loading, refetch } = useChartPoints(itemId, period, nowMs);
  const long = PERIODS.find((p) => p.value === period)!.long;
  const priced = points?.filter((p) => p.price != null) ?? [];
  const first = priced[0];
  const visible = useMemo(() => {
    if (!points?.length) return [];
    const start = points[0]!.timestamp;
    const end = points[points.length - 1]!.timestamp;
    return markers.filter((m) => {
      const t = markerTime(m.date);
      return t >= start && t <= end;
    });
  }, [points, markers]);
  const hasVolume = points?.some((p) => p.volume != null && p.volume > 0) ?? false;
  const xAxisProps = { tickFormatter: (v: number) => tick(v, period), minTickGap: 32 };
  const tooltipProps = {
    labelFormatter: (v: unknown) => {
      const t = Number(v);
      return Number.isFinite(t) ? formatDate(new Date(t * 1000).toISOString()) : '';
    },
  };
  const syncId = `bot-item-${itemId}`;

  return (
    <div className={classes.chartCard}>
      <SegmentedControl
        size="xs"
        aria-label={`Period for ${name}`}
        value={period}
        onChange={(v) => setPeriod(v as ChartPeriod)}
        data={PERIODS.map(({ value, label }) => ({ value, label }))}
      />
      {error && !points ? (
        <ErrorState
          headingLevel={4}
          title="Prices didn’t load"
          error={describeLoadError(error)}
          onRetry={refetch}
          retrying={loading}
        />
      ) : !points ? (
        <div aria-busy="true" aria-label={`Loading prices for ${name}`}>
          <Skeleton height={150} mt="sm" />
          <Skeleton height={56} mt="xs" />
        </div>
      ) : priced.length < 2 ? (
        <EmptyState
          headingLevel={4}
          title="Not enough trades"
          description={`Too few trades of ${name} were recorded in ${long} to draw a line.`}
        />
      ) : (
        <>
          <LineChart
            className={classes.chart}
            h={150}
            data={points}
            dataKey="timestamp"
            series={[
              {
                name: 'price',
                label: period === 'all' ? 'Guide price' : 'Mid price',
                color: 'var(--color-accent)',
              },
            ]}
            curveType="linear"
            connectNulls
            withDots={false}
            strokeWidth={2}
            gridAxis="y"
            valueFormatter={(v) => `${formatNumber(v)} gp`}
            yAxisProps={{ domain: ['auto', 'auto'], tickFormatter: abbreviateGp, width: 48 }}
            xAxisProps={{
              ...xAxisProps,
              type: 'number',
              domain: ['dataMin', 'dataMax'],
              scale: 'time',
            }}
            tooltipProps={tooltipProps}
            lineChartProps={{ syncId }}
            referenceLines={visible.map((m) => ({
              x: markerTime(m.date),
              color: 'var(--color-danger-emphasis)',
              strokeDasharray: '4 3',
              label: '▼',
              labelPosition: 'insideTopLeft',
            }))}
            aria-label={`${period === 'all' ? 'Guide' : 'Mid'} price of ${name} over ${long}${
              first ? `, from ${formatNumber(first.price!)} gp` : ''
            } to ${formatNumber(priced[priced.length - 1]!.price!)} gp`}
            role="img"
          />
          {hasVolume && (
            <BarChart
              className={classes.chart}
              h={56}
              data={points}
              dataKey="timestamp"
              series={[{ name: 'volume', label: 'Traded', color: 'var(--color-text-muted)' }]}
              gridAxis="none"
              withYAxis={false}
              withXAxis={false}
              valueFormatter={(v) => formatNumber(v)}
              tooltipProps={tooltipProps}
              barChartProps={{ syncId }}
              aria-label={`Units of ${name} traded over ${long}`}
              role="img"
            />
          )}
          {visible.length > 0 && (
            <ul className={classes.markers} aria-label="Marked events">
              {visible.map((m) => (
                <li key={`${m.date}${m.label}`}>
                  <span aria-hidden="true" className={classes.markerGlyph}>
                    ▼
                  </span>{' '}
                  {formatDate(m.date)}: {m.label}
                </li>
              ))}
            </ul>
          )}
          {period === 'all' && (
            <p className={shared.small}>Jagex’s daily guide price, sampled about weekly.</p>
          )}
        </>
      )}
    </div>
  );
}
