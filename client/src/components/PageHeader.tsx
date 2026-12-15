import { useEffect, type ReactNode } from 'react';
import classes from './PageHeader.module.css';

export const APP_NAME = 'osrs-helper';

/** Sets the browser tab title to "<title> · osrs-helper" while mounted. */
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
}

export interface PageHeaderProps {
  /** The page's only h1. Also used for the document title. */
  title: string;
  /** Overrides the document title when it should differ from the h1. */
  documentTitle?: string;
  /** Shown before the title, e.g. a SkillIcon. */
  icon?: ReactNode;
  description?: ReactNode;
  /** Right-aligned slot for buttons and controls. */
  actions?: ReactNode;
  /** Full-width row under the title, e.g. level, XP and a progress bar. */
  children?: ReactNode;
}

/** Top of every page: one h1, an optional description and an actions slot. */
export function PageHeader({
  title,
  documentTitle,
  icon,
  description,
  actions,
  children,
}: PageHeaderProps) {
  useDocumentTitle(documentTitle ?? title);
  return (
    <header className={classes.root}>
      <div className={classes.row}>
        <div className={classes.heading}>
          {icon && <span className={classes.icon}>{icon}</span>}
          <div className={classes.text}>
            <h1>{title}</h1>
            {description && <p className={classes.description}>{description}</p>}
          </div>
        </div>
        {actions && <div className={classes.actions}>{actions}</div>}
      </div>
      {children}
    </header>
  );
}
