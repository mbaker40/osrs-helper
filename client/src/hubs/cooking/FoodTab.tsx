import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Switch } from '@mantine/core';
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
import type { CookingFoodQuery as FoodData } from '../../gql/graphql';
import { CookingFoodQuery } from '../../graphql/cooking';
import { formatDate } from '../../lib/format';
import { skillName } from '../../lib/skills';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import classes from './cooking.module.css';
import { MIN_HEALS, cheapestFoods, filterFoods, healsTotal } from './food';
import { NotSynced, TabSkeleton } from './Shared';

type Food = FoodData['cookingHub']['food']['foods'][number];

const CHEAPEST_COUNT = 5;

/** What the Cooking column cannot say: where it can be eaten, or how else it is made. */
function needsText(f: Food): string {
  if (f.group === 'BLIGHTED') return 'Wilderness and PvP only';
  if (f.requirementText) return f.requirementText;
  if (f.cookingLevel != null) return '';
  return f.skillReqs.map((r) => `${skillName(r.skill)} ${r.level}`).join(', ');
}

function HealsCell({ food }: { food: Food }) {
  const total = healsTotal(food);
  const sub = [
    total !== food.healsText && food.healsText,
    food.healsScale && 'by Hitpoints level',
  ].filter(Boolean);
  if (total == null) return <>{food.healsText}</>;
  return (
    <>
      {total}
      {sub.length > 0 && <span className={tabClasses.subline}>{sub.join(', ')}</span>}
    </>
  );
}

function GpPerHitpoint({ food }: { food: Food }) {
  const { gpPerHitpointLow: low, gpPerHitpointHigh: high } = food;
  return (
    <span className={tabClasses.nowrap}>
      <Gp value={low} decimals={1} />
      {low !== high && (
        <>
          –<Gp value={high} decimals={1} />
        </>
      )}
    </span>
  );
}

const columns = (level: number | null): DataTableColumn<Food>[] => [
  {
    id: 'name',
    header: 'Food',
    sortable: true,
    accessor: (f) => f.name,
    render: (f) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={f.wikiUrl}>{f.name}</WikiLink>
        {needsText(f) && <span className={tabClasses.subline}>{needsText(f)}</span>}
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Cooking level',
    numeric: true,
    sortable: true,
    accessor: (f) => f.cookingLevel,
    render: (f) =>
      f.cookingLevel == null ? (
        '—'
      ) : (
        <Level
          level={f.cookingLevel}
          met={level == null ? undefined : level >= f.cookingLevel}
          variant="inline"
        />
      ),
  },
  {
    id: 'heals',
    header: 'Heals (hitpoints)',
    numeric: true,
    sortable: true,
    accessor: (f) => f.healsHigh,
    render: (f) => <HealsCell food={f} />,
  },
  {
    id: 'price',
    header: 'GE price (gp)',
    numeric: true,
    sortable: true,
    accessor: (f) => f.price?.high,
    render: (f) => <Gp value={f.price?.high} full />,
  },
  {
    id: 'gpPerHitpoint',
    header: 'GP per hitpoint',
    numeric: true,
    sortable: true,
    accessor: (f) => f.gpPerHitpointHigh,
    render: (f) => <GpPerHitpoint food={f} />,
  },
];

/** Cooking → Healing food: what each food heals and costs, and the cheapest way to heal. */
export default function FoodTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'cooking');
  const level = me.known ? me.level : null;
  const [cookableOnly, setCookableOnly] = useState(false);
  const [minHeal, setMinHeal] = useState(0);

  const q = useQuery(CookingFoodQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.cookingHub.food;
  const foods = data?.foods;

  const rows = useMemo(
    () => filterFoods(foods ?? [], { level, cookableOnly, minHeal }),
    [foods, level, cookableOnly, minHeal],
  );
  const cheapest = useMemo(() => cheapestFoods(rows, CHEAPEST_COUNT), [rows]);
  const cols = useMemo(() => columns(level), [level]);

  if (!foods) {
    return q.error ? (
      <ErrorState
        title="The food list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading healing food" />
    );
  }
  if (foods.length === 0) return <NotSynced title="No food data yet" what="The food list" />;

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Cooking" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the food list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <div className={tabClasses.toolbar}>
        <Select
          className={tabClasses.grow}
          label="Heals at least"
          data={MIN_HEALS.map((n) => ({
            value: String(n),
            label: n === 0 ? 'Any amount' : `${n} hitpoints`,
          }))}
          value={String(minHeal)}
          onChange={(v) => setMinHeal(Number(v ?? 0))}
          allowDeselect={false}
        />
        <Switch
          size="md"
          className={tabClasses.switch}
          label="Can cook at my level"
          checked={level != null && cookableOnly}
          disabled={level == null}
          onChange={(e) => setCookableOnly(e.currentTarget.checked)}
        />
      </div>

      <Panel title="Cheapest per hitpoint">
        {cheapest.length === 0 ? (
          <p>
            {foods.some((f) => f.price)
              ? 'No priced food matches these filters.'
              : 'Live prices are not available right now.'}
          </p>
        ) : (
          <ul className={tabClasses.plainList}>
            {cheapest.map((f) => (
              <li key={f.id} className={tabClasses.method}>
                <WikiLink href={f.wikiUrl}>{f.name}</WikiLink>
                <span>
                  <GpPerHitpoint food={f} /> gp per hitpoint
                </span>
                <span className={tabClasses.muted}>heals {healsTotal(f)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Healing food">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Heals counts the whole item: <strong>4 × 3</strong> is three bites of 4, and{' '}
            <strong>9 + 8</strong> heals the second part 4.2 seconds later. A food that heals a
            range is filtered and ranked by its lowest. Prices are what you pay to buy one now;
            buying has no Grand Exchange tax.
          </p>
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {foods.length} foods
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Healing food with prices"
            columns={cols}
            rows={rows}
            rowKey={(f) => f.id}
            maxHeight="70vh"
            minWidth={640}
            empty={
              <EmptyState
                headingLevel={3}
                title="No foods match"
                description="Lower the amount healed or turn off the level filter."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
