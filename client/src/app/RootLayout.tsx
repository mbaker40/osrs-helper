import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Button, Drawer } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { CheckIcon, CloseIcon, InfoIcon, WarningIcon } from '../components';
import { CommandPalette } from './CommandPalette';
import { PageSkeleton } from './PageSkeleton';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { useFetchLevels } from './useFetchLevels';
import { useRunAlerts } from './useRunAlerts';
import classes from './RootLayout.module.css';

/**
 * The part of the path that identifies a page. A skill hub's tab is the third segment and is
 * left out, so switching tab does not count as going to a new page.
 */
function pageKey(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean);
  return parts[0] === 'skills' ? parts.slice(0, 2).join('/') : parts.join('/');
}

/** App shell: skip link, top bar, sidebar (a drawer below 1024px) and the routed page. */
export function RootLayout() {
  const location = useLocation();
  const wide = useMediaQuery('(min-width: 1024px)', true, { getInitialValueInEffect: false });
  const [menuOpen, setMenuOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const fetch = useFetchLevels();
  useRunAlerts();

  // On a new page, close the drawer, go to the top and move focus to the content so keyboard
  // and screen-reader users start where the new page starts.
  const key = pageKey(location.pathname);
  const lastKey = useRef(key);
  useEffect(() => {
    setMenuOpen(false);
    if (lastKey.current === key) return;
    lastKey.current = key;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [key]);

  // The tab can change without the page changing; the drawer should still close.
  useEffect(() => setMenuOpen(false), [location.pathname, wide]);

  const notice = fetch.notice;
  return (
    <>
      <a
        href="#main"
        className={classes.skip}
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to content
      </a>
      <TopBar
        showMenuButton={!wide}
        menuOpen={menuOpen}
        onMenu={() => setMenuOpen(true)}
        onFetchLevels={() => void fetch.fetchLevels()}
        fetching={fetch.loading}
      />
      {wide && (
        <aside className={classes.sidebar}>
          <Sidebar />
        </aside>
      )}
      <Drawer
        opened={menuOpen && !wide}
        onClose={() => setMenuOpen(false)}
        title="Menu"
        size={288}
        padding={0}
        closeButtonProps={{ 'aria-label': 'Close menu' }}
        classNames={{ header: classes.drawerHeader }}
      >
        <Sidebar touch />
      </Drawer>
      <main
        id="main"
        ref={main}
        tabIndex={-1}
        className={classes.main}
        data-wide={wide || undefined}
      >
        <div className={classes.content}>
          {notice && (
            <div
              className={classes.notice}
              data-tone={notice.tone}
              role={notice.tone === 'danger' ? 'alert' : 'status'}
            >
              <span className={classes.noticeIcon}>
                {notice.tone === 'danger' ? (
                  <WarningIcon />
                ) : notice.tone === 'success' ? (
                  <CheckIcon />
                ) : (
                  <InfoIcon />
                )}
              </span>
              <div className={classes.noticeText}>
                <strong>{notice.title}</strong>
                {notice.detail && <span> {notice.detail}</span>}
                {notice.settingsLink && (
                  <>
                    {' '}
                    <Link to="/settings" onClick={fetch.dismiss}>
                      Open Settings
                    </Link>
                  </>
                )}
              </div>
              <Button
                variant="subtle"
                className={classes.noticeClose}
                onClick={fetch.dismiss}
                aria-label="Dismiss message"
              >
                <CloseIcon />
              </Button>
            </div>
          )}
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
      <CommandPalette />
    </>
  );
}
