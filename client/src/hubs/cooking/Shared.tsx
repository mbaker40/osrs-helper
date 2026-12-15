import { Skeleton } from '@mantine/core';
import { EmptyState } from '../../components';
import tabClasses from '../tabs/tabs.module.css';
import classes from './cooking.module.css';

/** The loading shape shared by the two tabs. */
export function TabSkeleton({ label }: { label: string }) {
  return (
    <div className={tabClasses.stack} aria-busy="true" aria-label={label}>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className={classes.blockSkeleton} />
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
            <code>pnpm sync:cooking</code>
          </p>
        </>
      }
    />
  );
}
