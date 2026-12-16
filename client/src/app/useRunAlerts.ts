import { useEffect, useState } from 'react';
import { useActiveProfile } from '../state/store';

/** setTimeout's longest delay; a timer further off is left for a later visit. */
const MAX_DELAY = 2_147_483_647;
const notified = new Set<string>();

export const notificationsSupported = () =>
  typeof window !== 'undefined' && 'Notification' in window;

/**
 * Browser notifications for the active profile's run timers (What next → Runs). Mounted once in
 * the app shell so an alert fires on any page, but only while a tab of the app is open: there is
 * no service worker. A run that became ready while the app was closed shows as ready on the
 * page instead of alerting late.
 */
export function useRunAlerts() {
  const runs = useActiveProfile().runs;
  useEffect(() => {
    if (!notificationsSupported() || !runs) return;
    const timers: number[] = [];
    for (const [id, run] of Object.entries(runs)) {
      const key = `${id}:${run.readyAt}`;
      const delay = Date.parse(run.readyAt) - Date.now();
      if (notified.has(key) || delay <= 0 || delay > MAX_DELAY) continue;
      timers.push(
        window.setTimeout(() => {
          if (notified.has(key) || Notification.permission !== 'granted') return;
          notified.add(key);
          new Notification(`${run.label} is ready`, {
            body: 'Open osrs-helper’s What next page to start the next one.',
            tag: key,
          });
        }, delay),
      );
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [runs]);
}

/** The current time: read on every render, and a re-render at least every `ms` while mounted. */
export function useNow(ms = 30_000): Date {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return new Date();
}
