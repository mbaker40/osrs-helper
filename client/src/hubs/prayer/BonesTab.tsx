import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Select } from '@mantine/core';
import {
  DataTable,
  describeLoadError,
  ErrorState,
  Gp,
  InfoIcon,
  Level,
  Panel,
  StatTile,
  WikiLink,
  type DataTableColumn,
} from '../../components';
import type { PrayerBonesQuery as BonesData } from '../../gql/graphql';
import { PrayerBonesQuery } from '../../graphql/prayer';
import { formatDate, formatNumber } from '../../lib/format';
import { MAX_LEVEL } from '../../lib/xp';
import { LevelUnknownNotice, Status, playerSkill } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { HubTabProps } from '../types';
import { byMethod, gpPerXp, methodFor, planBones } from './bones';
import classes from './prayer.module.css';
import { GoalInput, NotSynced, TabSkeleton, formatHours } from './Shared';

type Bones = BonesData['prayerHub']['bones'];
type Remains = Bones['remains'][number];
type Method = Bones['methods'][number];

const DEFAULT_BONE = 'dragon-bones';
const DEFAULT_METHOD = 'gilded-altar';

/** Every bone by one method. */
const boneColumns = (method: Method, level: number | null): DataTableColumn<Remains>[] => [
  {
    id: 'name',
    header: 'Bones or ashes',
    render: (r) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={r.wikiUrl}>{r.name}</WikiLink>
      </div>
    ),
  },
  {
    id: 'level',
    header: 'Prayer level',
    numeric: true,
    sortable: true,
    accessor: (r) => Math.max(r.level, method.prayerLevel),
    render: (r) => {
      const needed = Math.max(r.level, method.prayerLevel);
      return (
        <Level level={needed} met={level == null ? undefined : level >= needed} variant="inline" />
      );
    },
  },
  { id: 'base', header: 'Base XP', numeric: true, sortable: true, accessor: (r) => r.baseXp },
  {
    id: 'xp',
    header: 'XP each, this method',
    numeric: true,
    sortable: true,
    accessor: (r) => byMethod(r, method.id)?.xp,
  },
  {
    id: 'price',
    header: 'Price (gp)',
    numeric: true,
    sortable: true,
    accessor: (r) => r.price?.high,
    render: (r) => <Gp value={r.price?.high} full />,
  },
  {
    id: 'gpPerXp',
    header: 'Cost (gp/XP)',
    numeric: true,
    sortable: true,
    accessor: (r) => gpPerXp(byMethod(r, method.id)),
    render: (r) => <Gp value={gpPerXp(byMethod(r, method.id))} decimals={2} />,
  },
];

const inputsText = (m: Method) =>
  m.inputs.length === 0
    ? '—'
    : `${m.inputs.map((i) => `${i.quantity} ${i.item}`).join(', ')} per ${m.batchSize} ${m.batchUnit}s`;

/** One bone by every method. */
const methodColumns = (
  bone: Remains,
  prayer: number | null,
  magic: number | null,
): DataTableColumn<Method>[] => [
  {
    id: 'name',
    header: 'Method',
    render: (m) => (
      <div className={tabClasses.nameCell}>
        <WikiLink href={m.wikiUrl}>{m.name}</WikiLink>
        {m.wildernessLevel != null && (
          <span className={tabClasses.subline}>Level {m.wildernessLevel} Wilderness</span>
        )}
      </div>
    ),
  },
  {
    id: 'xp',
    header: 'XP each',
    numeric: true,
    sortable: true,
    accessor: (m) => byMethod(bone, m.id)?.xp,
  },
  {
    id: 'gpPerXp',
    header: 'Cost (gp/XP)',
    numeric: true,
    sortable: true,
    accessor: (m) => gpPerXp(byMethod(bone, m.id)),
    render: (m) => <Gp value={gpPerXp(byMethod(bone, m.id))} decimals={2} />,
  },
  {
    id: 'bonesPerHour',
    header: 'Used an hour',
    numeric: true,
    sortable: true,
    accessor: (m) => m.bonesPerHour,
  },
  {
    id: 'xpPerHour',
    header: 'XP/hr',
    numeric: true,
    sortable: true,
    accessor: (m) =>
      m.bonesPerHour == null ? null : m.bonesPerHour * (byMethod(bone, m.id)?.xp ?? 0),
  },
  {
    id: 'needs',
    header: 'Needs',
    render: (m) => {
      const needed = Math.max(bone.level, m.prayerLevel);
      return (
        <div className={tabClasses.wrapCell}>
          Prayer{' '}
          <Level
            level={needed}
            met={prayer == null ? undefined : prayer >= needed}
            variant="inline"
          />
          {m.magicLevel != null && (
            <>
              , Magic{' '}
              <Level
                level={m.magicLevel}
                met={magic == null ? undefined : magic >= m.magicLevel}
                variant="inline"
              />
            </>
          )}
          {m.quest && `, ${m.quest}`}
        </div>
      );
    },
  },
  {
    id: 'inputs',
    header: 'Also uses',
    render: (m) => <div className={tabClasses.wrapCell}>{inputsText(m)}</div>,
  },
];

/** Prayer → Bones and altars: bones to a goal, and XP and cost by bone and by method. */
export default function BonesTab({ profile }: HubTabProps) {
  const me = playerSkill(profile, 'prayer');
  const level = me.known ? me.level : null;
  const magicSkill = playerSkill(profile, 'magic');
  const magic = magicSkill.known ? magicSkill.level : null;
  const [boneId, setBoneId] = useState(DEFAULT_BONE);
  const [methodId, setMethodId] = useState(DEFAULT_METHOD);
  const [typedGoal, setTypedGoal] = useState<number | null>(null);

  const q = useQuery(PrayerBonesQuery, { fetchPolicy: 'cache-and-network' });
  const data = (q.data ?? q.previousData)?.prayerHub.bones;

  const bone = data?.remains.find((r) => r.id === boneId) ?? data?.remains[0];
  const method = data && bone ? methodFor(bone, data.methods, methodId) : null;
  const boneCols = useMemo(() => (method ? boneColumns(method, level) : []), [method, level]);
  const methodCols = useMemo(
    () => (bone ? methodColumns(bone, level, magic) : []),
    [bone, level, magic],
  );

  if (!data) {
    return q.error ? (
      <ErrorState
        title="The bone list didn't load"
        error={describeLoadError(q.error)}
        onRetry={() => void q.refetch()}
        retrying={q.loading}
      />
    ) : (
      <TabSkeleton label="Loading the bone list" tiles={3} />
    );
  }
  const row = bone && method && byMethod(bone, method.id);
  if (!bone || !method || !row)
    return <NotSynced title="No bone data yet" what="The bone and altar list is" />;

  const goal = typedGoal ?? Math.min(MAX_LEVEL, me.level + 1);
  const goals = [...new Set([goal, MAX_LEVEL])];
  const plan = planBones(me.floorXp, goal, row, method);
  const needed = Math.max(bone.level, method.prayerLevel);
  const boneMethods = data.methods.filter((m) => byMethod(bone, m.id));
  const methodBones = data.remains.filter((r) => byMethod(r, method.id));
  const noun = bone.kind === 'ashes' ? 'ashes' : 'bones';

  return (
    <div className={tabClasses.stack}>
      {level == null && <LevelUnknownNotice skill="Prayer" />}

      {q.error && (
        <ErrorState
          compact
          headingLevel={3}
          title="Couldn't refresh the bone list"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      )}

      <Panel title="Bones to a goal">
        <div className={tabClasses.panelBody}>
          <div className={tabClasses.toolbar}>
            <Select
              className={tabClasses.grow}
              label="Bones or ashes"
              data={data.remains.map((r) => ({
                value: r.id,
                label: r.level > 1 ? `${r.name} (level ${r.level})` : r.name,
              }))}
              value={bone.id}
              onChange={(v) => v && setBoneId(v)}
              allowDeselect={false}
              searchable
              comboboxProps={{ withinPortal: true }}
            />
            <Select
              className={tabClasses.grow}
              label="Method"
              data={boneMethods.map((m) => ({ value: m.id, label: m.name }))}
              value={method.id}
              onChange={(v) => v && setMethodId(v)}
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
            <GoalInput goal={goal} onChange={setTypedGoal} />
          </div>

          {method.wildernessLevel != null && (
            <p className={`${tabClasses.notice} ${tabClasses.noticeWarning}`} role="note">
              <InfoIcon className={tabClasses.noticeIcon} />
              <span>
                <strong>You can be killed here.</strong> The altar is in level{' '}
                {method.wildernessLevel} Wilderness, in a multi-combat area that player killers
                visit often. Bring only what you are ready to lose.
              </span>
            </p>
          )}

          <div className={classes.tiles}>
            {goals.map((g) => {
              const p = planBones(me.floorXp, g, row, method);
              return (
                <StatTile
                  key={g}
                  label={`${noun === 'ashes' ? 'Ashes' : 'Bones'} to level ${g}`}
                  value={level == null ? '—' : p.bones === 0 ? 'Done' : formatNumber(p.bones)}
                  hint={
                    level == null ? (
                      'Your Prayer level is not known'
                    ) : p.bones === 0 ? (
                      'You already have the XP'
                    ) : (
                      <>
                        {formatNumber(p.xpNeeded)} XP · cost: <Gp value={p.cost} unit />
                      </>
                    )
                  }
                />
              );
            })}
            <StatTile
              label={`Time to ${goal}`}
              value={
                level == null || plan.hours == null
                  ? '—'
                  : plan.bones === 0
                    ? 'Done'
                    : formatHours(plan.hours)
              }
              unit={level != null && plan.hours && plan.bones > 0 ? 'hours' : undefined}
              hint={
                method.bonesPerHour == null
                  ? 'The Wiki gives no rate for this method'
                  : `At the Wiki's ${formatNumber(method.bonesPerHour)} ${noun} used an hour`
              }
            />
          </div>
          {level != null && level < needed && (
            <p>
              <Status tone="danger">
                Needs Prayer {needed}; you have {level}
              </Status>
            </p>
          )}
          {method.magicLevel != null && magic != null && magic < method.magicLevel && (
            <p>
              <Status tone="danger">
                Needs Magic {method.magicLevel}; you have {magic}
              </Status>
            </p>
          )}
          {method.unnoteFee != null && (
            <p className={tabClasses.count}>
              {method.unnoteNpc} unnotes {noun} for {method.unnoteFee} coins each
              {level != null && plan.bones > 0 && plan.unnoteCost != null && (
                <>
                  : <Gp value={plan.unnoteCost} unit /> more to level {goal}
                </>
              )}
              . Costs here leave it out.
            </p>
          )}
          {method.id === 'chaos-altar' && (
            <p className={tabClasses.count}>
              Half the {noun} offered are not used up, so XP is the average for each one that is.
            </p>
          )}
          {method.id === 'ectofuntus' && (
            <p className={tabClasses.count}>Costs leave out the buckets of slime and the pots.</p>
          )}
          {method.id === 'sacred-bone-burner' && (
            <p className={tabClasses.count}>
              The burner also needs a Faith level, which depends on the {noun}; see its Wiki page.
            </p>
          )}
          {level != null && me.xp == null && (
            <p className={tabClasses.count}>
              Exact XP not known: counted from the start of level {me.level}.
            </p>
          )}
        </div>
      </Panel>

      <Panel title={`${bone.name} by method`}>
        <DataTable
          caption={`${bone.name} by method`}
          columns={methodCols}
          rows={boneMethods}
          rowKey={(m) => m.id}
          rowState={(m) => (m.id === method.id ? 'selected' : null)}
          onRowClick={(m) => setMethodId(m.id)}
          minWidth={960}
        />
      </Panel>

      <Panel title={`Every bone: ${method.name}`}>
        <div className={tabClasses.panelBody}>
          <p className={tabClasses.count}>
            {methodBones.length} rows
            {data.syncedAt && ` · Wiki data from ${formatDate(data.syncedAt)}`} · Prices are the
            latest buy prices; a dash means it is not sold on the Grand Exchange or has no price
          </p>
          <DataTable
            caption={`Bones and ashes: ${method.name}`}
            columns={boneCols}
            rows={methodBones}
            rowKey={(r) => r.id}
            rowState={(r) => (r.id === bone.id ? 'selected' : null)}
            onRowClick={(r) => setBoneId(r.id)}
            defaultSort={{ columnId: 'gpPerXp', direction: 'asc' }}
            minWidth={720}
          />
        </div>
      </Panel>
    </div>
  );
}
