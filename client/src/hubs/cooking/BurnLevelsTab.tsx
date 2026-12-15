import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select, Switch } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  EmptyState,
  ErrorState,
  Level,
  Panel,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { CookingBurnLevelsQuery as BurnData, CookingMethod } from '../../gql/graphql';
import { CookingBurnLevelsQuery } from '../../graphql/cooking';
import { formatDate } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import {
  BURN_METHODS,
  canCook,
  filterBurnFoods,
  methodLabel,
  pointFor,
  stillBurnsEverywhere,
  visibleMethods,
  type BurnPointLike,
} from './burnLevels';
import classes from './cooking.module.css';
import { NotSynced, TabSkeleton } from './Shared';

type Food = BurnData['cookingHub']['burnLevels']['foods'][number];

/** How many foods the "Still burning" list names before it only counts them. */
const LIST_LENGTH = 8;

function BurnCell({ point, level }: { point: BurnPointLike | null; level: number | null }) {
  if (!point) return <>—</>;
  if (point.status === 'STOPS' && point.level != null)
    return (
      <Level
        level={point.level}
        met={level == null ? undefined : level >= point.level}
        variant="inline"
      />
    );
  if (point.status === 'NEVER') return <>Always burns</>;
  return <span className={tabClasses.muted}>{point.status === 'NA' ? 'N/A' : 'Unknown'}</span>;
}

const columns = (
  level: number | null,
  methods: readonly { method: CookingMethod; label: string }[],
): DataTableColumn<Food>[] => [
  {
    id: 'name',
    header: 'Food',
    sortable: true,
    accessor: (f) => f.name,
    render: (f) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={f.wikiUrl}>{f.name}</WikiLink>
        {f.note && <span className={tabClasses.subline}>{f.note}</span>}
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Cooking level',
    numeric: true,
    sortable: true,
    accessor: (f) => f.cookingLevel,
    render: (f) => (
      <Level level={f.cookingLevel} met={canCook(f, level) ?? undefined} variant="inline" />
    ),
  },
  ...methods.map(({ method, label }): DataTableColumn<Food> => ({
    id: method,
    header: label,
    numeric: true,
    sortable: true,
    // "Always burns" sorts after every level; N/A and unknown sort last, as blanks do.
    accessor: (f) => {
      const p = pointFor(f, method);
      return p?.status === 'NEVER' ? MAX_LEVEL + 1 : p?.level;
    },
    render: (f) => <BurnCell point={pointFor(f, method)} level={level} />,
  })),
];

function StillBurning({ foods, level }: { foods: readonly Food[]; level: number }) {
  const list = useMemo(() => stillBurnsEverywhere(foods, level), [foods, level]);
  if (level >= MAX_LEVEL) return <p>Wear the cooking cape and nothing burns.</p>;
  if (list.length === 0)
    return <p>Every food you can cook has at least one way to cook it without burning.</p>;
  return (
    <>
      <ul className={tabClasses.plainList}>
        {list.slice(0, LIST_LENGTH).map(({ food, next }) => (
          <li key={food.id} className={tabClasses.method}>
            <WikiLink href={food.wikiUrl}>{food.name}</WikiLink>
            <span className={tabClasses.muted}>
              {next
                ? `Stops at ${next.level}: ${next.methods.map(methodLabel).join(' or ')}`
                : 'Only the cooking cape stops it'}
            </span>
          </li>
        ))}
      </ul>
      {list.length > LIST_LENGTH && (
        <p className={tabClasses.count}>And {list.length - LIST_LENGTH} more.</p>
      )}
    </>
  );
}

/** Cooking → Burn levels: the level at which each food stops burning, per way to cook it. */
export default function BurnLevelsTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'cooking');
  const level = me.known ? me.level : null;
  const [cookableOnly, setCookableOnly] = useState(false);
  const [method, setMethod] = useState<CookingMethod | null>(null);

  const q = useQuery(CookingBurnLevelsQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.cookingHub.burnLevels;
  const foods = data?.foods;

  const rows = useMemo(
    () => filterBurnFoods(foods ?? [], { level, cookableOnly, method }),
    [foods, level, cookableOnly, method],
  );
  const methods = useMemo(() => visibleMethods(rows, method), [rows, method]);
  const cols = useMemo(() => columns(level, methods), [level, methods]);

  if (!foods) {
    return q.error ? (
      <ErrorState
        title="The burn levels didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading burn levels" />
    );
  }
  if (foods.length === 0) return <NotSynced title="No burn level data yet" what="The burn table" />;

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Cooking" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the burn levels"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      {level != null && (
        <Panel title="You can cook but still burn">
          <StillBurning foods={foods} level={level} />
        </Panel>
      )}

      <Panel title="Burn levels">
        <div className={tabClasses.panelBody}>
          <p className={classes.lead}>
            Each figure is the Cooking level from which a food never burns.{' '}
            <strong>Always burns</strong> means it can still burn at 99. <strong>N/A</strong> means
            the method does not apply or does not help; for Hosidius 10%, which needs the elite
            Kourend & Kebos Diary, it usually means the food is safe below level 84, which the diary
            needs. The cooking cape stops all burning.
          </p>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Cooking method"
              placeholder="All methods"
              data={BURN_METHODS.map((m) => ({ value: m.method, label: m.label }))}
              value={method}
              onChange={(v) => setMethod(v as CookingMethod | null)}
              clearable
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
          <p className={tabClasses.count} aria-live="polite">
            Showing {rows.length} of {foods.length} foods
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`}
          </p>
          <DataTable
            caption="Level at which each food stops burning, by cooking method"
            columns={cols}
            rows={rows}
            rowKey={(f) => f.id}
            rowState={(f) => (canCook(f, level) === false ? 'muted' : null)}
            maxHeight="70vh"
            minWidth={method ? 480 : 1200}
            empty={
              <EmptyState
                headingLevel={3}
                title="No foods match"
                description="Pick another method or turn off the level filter."
              />
            }
          />
        </div>
      </Panel>
    </div>
  );
}
