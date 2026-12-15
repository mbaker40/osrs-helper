import { useNavigate } from 'react-router';
import { Button, Menu } from '@mantine/core';
import { CheckIcon, ChevronDownIcon, PlusIcon } from '../components';
import { formatDateTime } from '../lib/format';
import { ACCOUNT_TYPE_LABEL } from '../lib/skills';
import { addProfile, setActiveProfile, useStore } from '../state/store';
import classes from './TopBar.module.css';

/** Shows the active profile; switches between profiles, adds one, or opens Settings. */
export function ProfileSwitcher() {
  const state = useStore();
  const navigate = useNavigate();
  const active = state.profiles[state.activeProfileId]!;
  const profiles = Object.values(state.profiles);
  const name = (username: string) => username || 'No username';

  return (
    <Menu position="bottom-end" width={256} shadow="md">
      <Menu.Target>
        <Button
          className={classes.profile}
          rightSection={<ChevronDownIcon size={12} />}
          aria-label={`Profile: ${name(active.username)}, ${ACCOUNT_TYPE_LABEL[active.accountType]}. Switch or manage profiles`}
        >
          <span className={classes.profileName}>{name(active.username)}</span>
          <span className={classes.profileType}>{ACCOUNT_TYPE_LABEL[active.accountType]}</span>
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Profiles</Menu.Label>
        {profiles.map((p) => {
          const isActive = p.id === active.id;
          return (
            <Menu.Item
              key={p.id}
              onClick={() => setActiveProfile(p.id)}
              aria-current={isActive ? 'true' : undefined}
              leftSection={
                isActive ? <CheckIcon title="Active" /> : <span className={classes.checkGap} />
              }
            >
              <span className={classes.menuName}>{name(p.username)}</span>
              <span className={classes.menuType}>{ACCOUNT_TYPE_LABEL[p.accountType]}</span>
            </Menu.Item>
          );
        })}
        <Menu.Divider />
        <Menu.Label>
          {active.hiscoresFetchedAt
            ? `Levels fetched ${formatDateTime(active.hiscoresFetchedAt)}`
            : 'Levels not fetched yet'}
        </Menu.Label>
        <Menu.Item
          leftSection={<PlusIcon />}
          onClick={() => {
            addProfile();
            void navigate('/settings');
          }}
        >
          Add profile
        </Menu.Item>
        <Menu.Item
          leftSection={<span className={classes.checkGap} />}
          onClick={() => void navigate('/settings')}
        >
          Manage profiles
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
