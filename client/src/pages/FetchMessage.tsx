import { Link } from 'react-router';
import type { FetchNotice } from '../app/useFetchLevels';
import { CheckIcon, InfoIcon, WarningIcon } from '../components';
import classes from './pages.module.css';

/** The result of a Hiscores fetch started from a page (the top bar shows its own). */
export function FetchMessage({ notice }: { notice: FetchNotice | null }) {
  if (!notice) return null;
  return (
    <div
      className={classes.message}
      data-tone={notice.tone}
      role={notice.tone === 'danger' ? 'alert' : 'status'}
    >
      {notice.tone === 'danger' ? (
        <WarningIcon />
      ) : notice.tone === 'success' ? (
        <CheckIcon />
      ) : (
        <InfoIcon />
      )}
      <div>
        <strong>{notice.title}</strong>
        {notice.detail && <span> {notice.detail}</span>}
        {notice.settingsLink && (
          <>
            {' '}
            <Link to="/settings">Open Settings</Link>
          </>
        )}
      </div>
    </div>
  );
}
