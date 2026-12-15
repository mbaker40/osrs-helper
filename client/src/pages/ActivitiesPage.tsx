import { useMemo, useState } from 'react';
import { Button, Checkbox, NativeSelect, TextInput } from '@mantine/core';
import { useFetchLevels } from '../app/useFetchLevels';
import {
  DataTable,
  EmptyState,
  PageHeader,
  RefreshIcon,
  SearchIcon,
  type DataTableColumn,
} from '../components';
import { ACTIVITY_GROUPS, activityGroup, type ActivityGroup } from '../lib/activities';
import { formatDateTime } from '../lib/format';
import { useActiveProfile, type ActivityState } from '../state/store';
import { FetchMessage } from './FetchMessage';
import shared from './pages.module.css';

interface Row extends ActivityState {
  group: ActivityGroup;
}
const ranked = (a: ActivityState) => a.score != null && a.score >= 0 && a.rank != null;

export function ActivitiesPage() {
  const profile = useActiveProfile();
  const fetch = useFetchLevels();
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<'all' | ActivityGroup>('all');
  const [hideUnranked, setHideUnranked] = useState(true);

  const rows = useMemo<Row[]>(() => {
    const all = profile.activities.map((a) => ({
      ...a,
      // The Hiscores use -1 for "unranked"; show those as unknown, not as a score.
      score: ranked(a) ? a.score : null,
      rank: ranked(a) ? a.rank : null,
      group: activityGroup(a.name),
    }));
    // Ranked first, each part in Hiscores order.
    return [...all.filter((a) => a.rank != null), ...all.filter((a) => a.rank == null)];
  }, [profile.activities]);

  const needle = search.trim().toLowerCase();
  const visible = rows.filter(
    (r) =>
      (group === 'all' || r.group === group) &&
      !(hideUnranked && r.rank == null) &&
      (!needle || r.name.toLowerCase().includes(needle)),
  );
  const rankedCount = rows.filter((r) => r.rank != null).length;

  const columns: DataTableColumn<Row>[] = [
    { id: 'name', header: 'Activity', accessor: (r) => r.name, sortable: true },
    { id: 'group', header: 'Group', accessor: (r) => r.group, sortable: true },
    {
      id: 'score',
      header: 'Score',
      numeric: true,
      sortable: true,
      accessor: (r) => r.score,
      render: (r) =>
        r.score == null ? (
          <span title="Unranked on the Hiscores">
            —<span className="visually-hidden"> unranked</span>
          </span>
        ) : (
          r.score.toLocaleString('en-GB')
        ),
    },
    { id: 'rank', header: 'Rank', numeric: true, sortable: true, accessor: (r) => r.rank },
  ];

  const header = (
    <PageHeader
      title="Bosses & activities"
      description="Kill counts, clue scrolls and minigame scores from the Hiscores, for the active profile."
    />
  );

  if (rows.length === 0) {
    return (
      <>
        {header}
        <div className={shared.stack}>
          <EmptyState
            title={
              profile.hiscoresFetchedAt
                ? 'No activities on the Hiscores'
                : 'Levels have not been fetched yet'
            }
            description={
              profile.hiscoresFetchedAt
                ? 'The last fetch returned no activity rows for this account.'
                : 'Activity scores arrive with your levels. Fetch them from the Hiscores to fill this page.'
            }
            action={
              <Button
                onClick={() => void fetch.fetchLevels()}
                loading={fetch.loading}
                leftSection={<RefreshIcon />}
              >
                Fetch levels
              </Button>
            }
          />
          <FetchMessage notice={fetch.notice} />
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <div className={shared.stack}>
        <div className={shared.toolbar}>
          <TextInput
            className={shared.grow}
            label="Search activities"
            placeholder="Boss or activity name"
            leftSection={<SearchIcon />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
          <NativeSelect
            label="Group"
            value={group}
            onChange={(e) => setGroup(e.currentTarget.value as typeof group)}
            data={[{ value: 'all', label: 'All' }, ...ACTIVITY_GROUPS]}
          />
          <div className={shared.toggle}>
            <Checkbox
              size="md"
              label="Hide unranked"
              checked={hideUnranked}
              onChange={(e) => setHideUnranked(e.currentTarget.checked)}
            />
          </div>
          <p className={`${shared.small} ${shared.toggle}`} role="status">
            Showing {visible.length} of {rows.length} ({rankedCount} ranked)
            {profile.hiscoresFetchedAt && ` · fetched ${formatDateTime(profile.hiscoresFetchedAt)}`}
          </p>
        </div>
        <DataTable
          caption="Activities"
          columns={columns}
          rows={visible}
          rowKey={(r) => r.name}
          minWidth={480}
          empty={
            <EmptyState
              headingLevel={3}
              title={
                rankedCount === 0 && hideUnranked && !needle
                  ? 'Unranked in everything'
                  : 'No activities match'
              }
              description={
                rankedCount === 0 && hideUnranked && !needle
                  ? 'This account has no ranked activity. Untick “Hide unranked” to see the full list.'
                  : 'Change the search, the group or “Hide unranked”.'
              }
            />
          }
        />
        <p className={shared.note}>
          “—” means unranked: the Hiscores only list a score once it passes that activity’s minimum,
          so the real figure may be above zero.
        </p>
      </div>
    </>
  );
}
