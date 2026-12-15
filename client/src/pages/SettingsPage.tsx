import { useState } from 'react';
import { useQuery } from '@apollo/client/react';
import {
  Button,
  CopyButton,
  Group,
  Modal,
  NativeSelect,
  Skeleton,
  Stack,
  Textarea,
  TextInput,
} from '@mantine/core';
import {
  CheckIcon,
  DataTable,
  describeLoadError,
  ErrorState,
  PageHeader,
  Panel,
  PlusIcon,
  WarningIcon,
  WikiLink,
  type DataTableColumn,
} from '../components';
import type { DataInfoQuery as DataInfoResult } from '../gql/graphql';
import { DataInfoQuery } from '../graphql/shell';
import { formatDate, formatDateTime } from '../lib/format';
import { ACCOUNT_TYPE_LABEL } from '../lib/skills';
import {
  ACCOUNT_TYPES,
  addProfile,
  exportCode,
  importCode,
  removeProfile,
  replaceState,
  resetState,
  setActiveProfile,
  updateProfile,
  useStore,
  type AccountType,
  type Profile,
} from '../state/store';
import classes from './SettingsPage.module.css';

const ACCOUNT_OPTIONS = ACCOUNT_TYPES.map((t) => ({ value: t, label: ACCOUNT_TYPE_LABEL[t] }));
const displayName = (p: Profile) => p.username || 'No username';

function ProfileRow({
  profile,
  active,
  only,
  onRemove,
}: {
  profile: Profile;
  active: boolean;
  only: boolean;
  onRemove: () => void;
}) {
  return (
    <li className={classes.profile} data-active={active || undefined}>
      <TextInput
        label="OSRS username"
        placeholder="As on the Hiscores"
        maxLength={12}
        autoComplete="off"
        spellCheck={false}
        value={profile.username}
        onChange={(e) => updateProfile({ username: e.currentTarget.value }, profile.id)}
        className={classes.username}
      />
      <NativeSelect
        label="Account type"
        data={ACCOUNT_OPTIONS}
        value={profile.accountType}
        onChange={(e) =>
          updateProfile({ accountType: e.currentTarget.value as AccountType }, profile.id)
        }
        className={classes.accountType}
      />
      <div className={classes.profileMeta}>
        {profile.hiscoresFetchedAt
          ? `Levels fetched ${formatDateTime(profile.hiscoresFetchedAt)}`
          : 'Levels not fetched yet'}
      </div>
      <div className={classes.profileActions}>
        {active ? (
          <span className={classes.activeTag}>
            <CheckIcon /> Active profile
          </span>
        ) : (
          <Button onClick={() => setActiveProfile(profile.id)}>Make active</Button>
        )}
        <Button
          onClick={onRemove}
          disabled={only}
          title={only ? 'The last profile cannot be removed' : undefined}
          aria-label={`Remove profile ${displayName(profile)}`}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}

function ProfilesPanel() {
  const state = useStore();
  const profiles = Object.values(state.profiles);
  const [removing, setRemoving] = useState<Profile | null>(null);
  return (
    <Panel
      title="Profiles"
      actions={
        <Button leftSection={<PlusIcon />} onClick={() => addProfile()}>
          Add profile
        </Button>
      }
    >
      <p className={`prose text-muted ${classes.intro}`}>
        One profile per OSRS account. Each keeps its own levels, goals and ticks. The active profile
        is the one every page shows; use Fetch levels in the top bar to fill in its levels from the
        Hiscores.
      </p>
      <ul className={classes.profiles}>
        {profiles.map((p) => (
          <ProfileRow
            key={p.id}
            profile={p}
            active={p.id === state.activeProfileId}
            only={profiles.length === 1}
            onRemove={() => setRemoving(p)}
          />
        ))}
      </ul>
      <Modal
        opened={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing ? displayName(removing) : 'profile'}?`}
      >
        <Stack gap="md">
          <p>
            This deletes the profile's levels, goals and every tick saved for it in this browser. It
            can't be undone unless you have a backup code.
          </p>
          <Group justify="flex-end" gap="xs">
            <Button onClick={() => setRemoving(null)} data-autofocus>
              Keep profile
            </Button>
            <Button
              variant="filled"
              className={classes.dangerButton}
              onClick={() => {
                if (removing) removeProfile(removing.id);
                setRemoving(null);
              }}
            >
              Remove profile
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Panel>
  );
}

function BackupPanel() {
  const state = useStore();
  const backup = exportCode(state);
  const count = Object.keys(state.profiles).length;
  return (
    <Panel title="Back up">
      <Stack gap="sm">
        <p className="prose">
          Everything is saved in this browser only. This code holds all {count}{' '}
          {count === 1 ? 'profile' : 'profiles'}: keep it somewhere safe, or paste it into
          osrs-helper on another device to carry your progress over.
        </p>
        <Textarea
          label="Backup code"
          value={backup}
          readOnly
          autosize
          minRows={2}
          maxRows={4}
          onFocus={(e) => e.currentTarget.select()}
          classNames={{ input: classes.code }}
        />
        <Group gap="xs">
          <CopyButton value={backup}>
            {({ copied, copy }) => (
              <Button onClick={copy} leftSection={copied ? <CheckIcon /> : undefined}>
                {copied ? 'Copied' : 'Copy backup code'}
              </Button>
            )}
          </CopyButton>
        </Group>
      </Stack>
    </Panel>
  );
}

function RestorePanel() {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState<'restore' | 'reset' | null>(null);

  function restore() {
    try {
      const next = importCode(code);
      replaceState(next);
      const n = Object.keys(next.profiles).length;
      setMsg({ ok: true, text: `Restored ${n} ${n === 1 ? 'profile' : 'profiles'}.` });
      setCode('');
    } catch (e) {
      setMsg({
        ok: false,
        text: `${e instanceof Error ? e.message : 'That code could not be read.'} Nothing was changed.`,
      });
    }
  }

  return (
    <Panel title="Restore or reset">
      <Stack gap="sm">
        <Textarea
          label="Paste a backup code"
          description="Codes start with OSRSH2: (or OSRSH1: from the old Sailing planner)."
          value={code}
          onChange={(e) => {
            setCode(e.currentTarget.value);
            setMsg(null);
          }}
          autosize
          minRows={2}
          maxRows={4}
          spellCheck={false}
          classNames={{ input: classes.code }}
        />
        <Group gap="xs">
          <Button disabled={!code.trim()} onClick={() => setConfirm('restore')}>
            Restore from code
          </Button>
        </Group>
        {msg && (
          <p className={classes.message} data-ok={msg.ok} role={msg.ok ? 'status' : 'alert'}>
            {msg.ok ? <CheckIcon /> : <WarningIcon />}
            {msg.text}
          </p>
        )}
        <hr className={classes.rule} />
        <p className="prose text-muted">
          Reset deletes every profile and tick in this browser and starts again with one empty
          profile.
        </p>
        <Group gap="xs">
          <Button onClick={() => setConfirm('reset')}>Reset everything</Button>
        </Group>
      </Stack>
      <Modal
        opened={confirm != null}
        onClose={() => setConfirm(null)}
        title={confirm === 'reset' ? 'Reset everything?' : 'Replace current progress?'}
      >
        <Stack gap="md">
          <p>
            {confirm === 'reset'
              ? 'Every profile, level, goal and tick saved in this browser will be deleted.'
              : 'Every profile in this browser will be replaced by the ones in the code.'}{' '}
            Copy your backup code first if you might want it back.
          </p>
          <Group justify="flex-end" gap="xs">
            <Button onClick={() => setConfirm(null)} data-autofocus>
              Cancel
            </Button>
            <Button
              variant="filled"
              className={classes.dangerButton}
              onClick={() => {
                if (confirm === 'reset') {
                  resetState();
                  setMsg({ ok: true, text: 'Everything was reset.' });
                } else restore();
                setConfirm(null);
              }}
            >
              {confirm === 'reset' ? 'Delete everything' : 'Replace progress'}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Panel>
  );
}

type Snapshot = DataInfoResult['dataInfo']['snapshots'][number];
const SNAPSHOT_COLUMNS: DataTableColumn<Snapshot>[] = [
  { id: 'name', header: 'Snapshot', accessor: (s) => s.name, sortable: true },
  {
    id: 'synced',
    header: 'Synced',
    accessor: (s) => s.syncedAt,
    render: (s) => formatDate(s.syncedAt),
    sortable: true,
  },
  { id: 'rows', header: 'Rows', accessor: (s) => s.rows, numeric: true, sortable: true },
];

function DataPanel() {
  const q = useQuery(DataInfoQuery);
  const info = q.data?.dataInfo;
  return (
    <Panel title="Data">
      {!info && q.error ? (
        <ErrorState
          headingLevel={3}
          title="Data details didn't load"
          error={describeLoadError(q.error)}
          onRetry={() => void q.refetch()}
          retrying={q.loading}
        />
      ) : !info ? (
        <Stack gap="xs" aria-busy="true" aria-label="Loading data details">
          <Skeleton height={14} width="60%" />
          <Skeleton height={160} />
        </Stack>
      ) : (
        <Stack gap="lg">
          <p className="prose">
            Skill actions, quests, diaries and money makers come from snapshots of OSRS Wiki data
            committed with the app. Hiscores, prices and XP history are fetched live.
          </p>
          <div>
            <h3 className={classes.sub}>Snapshots</h3>
            <DataTable
              caption="Data snapshots, when each was synced and how many rows it has"
              columns={SNAPSHOT_COLUMNS}
              rows={info.snapshots}
              rowKey={(s) => s.name}
              maxHeight={336}
              empty={<p className="text-muted">No snapshots have been synced yet.</p>}
            />
          </div>
          {info.sources.length > 0 && (
            <div>
              <h3 className={classes.sub}>Sources</h3>
              <ul className={classes.sources}>
                {info.sources.map((s) => (
                  <li key={s.url}>
                    <WikiLink href={s.url}>{s.label}</WikiLink>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {info.notes.length > 0 && (
            <div>
              <h3 className={classes.sub}>Licence and attribution</h3>
              <ul className={`prose ${classes.notes}`}>
                {info.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
        </Stack>
      )}
    </Panel>
  );
}

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Profiles, backups and where the data comes from." />
      <div className={classes.page}>
        <ProfilesPanel />
        <div className={classes.columns}>
          <BackupPanel />
          <RestorePanel />
        </div>
        <DataPanel />
      </div>
    </>
  );
}
