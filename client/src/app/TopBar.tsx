import { Link } from 'react-router';
import { Button } from '@mantine/core';
import { spotlight } from '@mantine/spotlight';
import { MenuIcon, RefreshIcon, SearchIcon } from '../components';
import { formatDateTime } from '../lib/format';
import { useActiveProfile } from '../state/store';
import { ProfileSwitcher } from './ProfileSwitcher';
import classes from './TopBar.module.css';

interface Props {
  /** Below 1024px the sidebar is a drawer and this button opens it. */
  showMenuButton: boolean;
  menuOpen: boolean;
  onMenu: () => void;
  onFetchLevels: () => void;
  fetching: boolean;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function TopBar({ showMenuButton, menuOpen, onMenu, onFetchLevels, fetching }: Props) {
  const profile = useActiveProfile();
  return (
    <header className={classes.bar}>
      {showMenuButton && (
        <Button
          className={classes.iconButton}
          onClick={onMenu}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
        >
          <MenuIcon />
        </Button>
      )}
      <Link to="/" className={classes.brand}>
        osrs-helper
      </Link>
      <div className={classes.spacer} />
      <Button
        className={classes.search}
        onClick={() => spotlight.open()}
        leftSection={<SearchIcon />}
        aria-label="Search pages and skills"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
      >
        <span className={classes.wide}>Search</span>
        <kbd className={classes.kbd}>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </Button>
      <div className={classes.fetch}>
        {profile.hiscoresFetchedAt && (
          <span className={classes.fetched}>
            Fetched {formatDateTime(profile.hiscoresFetchedAt)}
          </span>
        )}
        <Button
          onClick={onFetchLevels}
          loading={fetching}
          leftSection={<RefreshIcon />}
          aria-label="Fetch levels from the Hiscores"
        >
          <span className={classes.narrow}>Fetch</span>
          <span className={classes.wide}>Fetch levels</span>
        </Button>
      </div>
      <ProfileSwitcher />
    </header>
  );
}
