import { useMemo } from 'react';
import { Skeleton } from '@mantine/core';
import { EmptyState } from '../../components';
import type { Profile } from '../../state/store';
import { playerSkill, Status } from '../tabs/shared';
import tabClasses from '../tabs/tabs.module.css';
import type { Access, Player } from './access';
import classes from './farming.module.css';

/** The loading shape shared by the four tabs: a row of tiles over a block. */
export function TabSkeleton({ label, tiles }: { label: string; tiles: number }) {
  return (
    <div className={tabClasses.stack} aria-busy="true" aria-label={label}>
      <div className={classes.tiles}>
        {Array.from({ length: tiles }, (_, i) => (
          <Skeleton key={i} className={classes.tileSkeleton} />
        ))}
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className={classes.tileSkeleton} />
      ))}
    </div>
  );
}

/** Shown when a snapshot has not been generated yet. */
export function NotSynced({ title, what }: { title: string; what: string }) {
  return (
    <EmptyState
      title={title}
      description={
        <>
          <p>{what} is generated from the OSRS Wiki. To create it:</p>
          <p className={tabClasses.command}>
            <code>pnpm sync:farming</code>
          </p>
        </>
      }
    />
  );
}

/** The profile as the requirement checks read it: an unknown level stays unknown. */
export function usePlayer(profile: Profile): Player {
  return useMemo(
    () => ({
      levelOf: (skill) => {
        const s = playerSkill(profile, skill);
        return s.known ? s.level : null;
      },
      quests: profile.quests,
      diaries: profile.diaries,
    }),
    [profile],
  );
}

/** Usable, locked with the reason, or what the app cannot check. */
export function AccessStatus({ access }: { access: Access }) {
  if (access.kind === 'usable') return <Status tone="success">Usable</Status>;
  const locked = access.kind === 'locked';
  return (
    <div className={tabClasses.midCell}>
      <Status tone={locked ? 'danger' : 'info'}>{locked ? 'Locked' : 'Not checked'}</Status>
      <span className={tabClasses.subline}>
        {locked ? `Needs ${access.needs.join(', ')}` : `Check: ${access.checks.join(', ')}`}
      </span>
    </div>
  );
}
