import type { ReactNode } from 'react';
import { ExternalIcon } from './icons';
import classes from './WikiLink.module.css';

export interface WikiLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
}

/** An external link (OSRS Wiki or any other site): opens in a new tab and says so. */
export function WikiLink({ href, children, className }: WikiLinkProps) {
  return (
    <a
      className={[classes.link, className].filter(Boolean).join(' ')}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <ExternalIcon size={12} className={classes.icon} />
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}
