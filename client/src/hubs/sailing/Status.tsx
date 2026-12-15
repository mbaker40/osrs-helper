import type { ReactNode } from 'react';
import { ArrowUpIcon, CheckIcon, CloseIcon, InfoIcon } from '../../components';
import classes from './sailing.module.css';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const ICON = {
  success: CheckIcon,
  warning: ArrowUpIcon,
  danger: CloseIcon,
  info: InfoIcon,
  neutral: null,
} as const;

/** A short state label. The words carry the meaning; the mark and colour back them up. */
export function Status({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  const Icon = ICON[tone];
  return (
    <span className={classes.status} data-tone={tone}>
      {Icon && <Icon size={12} aria-hidden="true" />}
      {children}
    </span>
  );
}
