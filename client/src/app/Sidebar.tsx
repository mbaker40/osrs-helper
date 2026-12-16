import { Link, NavLink, useLocation } from 'react-router';
import { Skeleton } from '@mantine/core';
import { ErrorState, describeLoadError, SkillIcon } from '../components';
import { useActiveProfile } from '../state/store';
import {
  GE_SECTION,
  isCurrentPage,
  PLAYER_SECTION,
  SKILL_CATEGORIES,
  skillPath,
  TOOLS_SECTION,
  type NavSection,
} from './navigation';
import { useSkills } from './useSkills';
import classes from './Sidebar.module.css';

function PageSection({ section }: { section: NavSection }) {
  const { pathname } = useLocation();
  const id = `nav-${section.title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <div className={classes.section}>
      <p className={classes.sectionTitle} id={id}>
        {section.title}
      </p>
      <ul className={classes.list} aria-labelledby={id}>
        {section.pages.map((p) => (
          <li key={p.to}>
            <Link
              to={p.to}
              className={classes.item}
              aria-current={isCurrentPage(p, pathname) ? 'page' : undefined}
            >
              <span className={classes.label}>{p.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SkillsSection() {
  const { skills, loading, error, refetch } = useSkills();
  const profile = useActiveProfile();
  return (
    <div className={classes.section}>
      <p className={classes.sectionTitle} id="nav-skills">
        Skills
      </p>
      {!skills && error ? (
        <div className={classes.inset}>
          <ErrorState
            compact
            headingLevel={3}
            title="Skills didn't load"
            error={describeLoadError(error)}
            onRetry={refetch}
            retrying={loading}
          />
        </div>
      ) : !skills ? (
        <div className={classes.inset} aria-busy="true" aria-label="Loading skills">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} height={16} my={8} width={`${60 + ((i * 17) % 30)}%`} />
          ))}
        </div>
      ) : (
        <>
          {SKILL_CATEGORIES.map((cat) => {
            const inCat = skills.filter((s) => s.category === cat.id);
            if (inCat.length === 0) return null;
            const id = `nav-skills-${cat.id.toLowerCase()}`;
            return (
              <div key={cat.id}>
                <p className={classes.groupTitle} id={id}>
                  {cat.label}
                </p>
                <ul className={classes.list} aria-labelledby={id}>
                  {inCat.map((s) => (
                    <li key={s.id}>
                      <NavLink
                        to={skillPath(s.id)}
                        className={classes.item}
                        data-no-hub={s.hasHub ? undefined : true}
                        title={s.hasHub ? undefined : `${s.name}: hub not generated yet`}
                      >
                        <SkillIcon skill={s.id} alt="" />
                        <span className={classes.label}>{s.name}</span>
                        {!s.hasHub && (
                          <span className={classes.noHub}>
                            <span aria-hidden="true">◇</span>
                            <span className="visually-hidden">, hub not generated yet</span>
                          </span>
                        )}
                        <span className={classes.level}>
                          <span className="visually-hidden">, level </span>
                          {profile.skills[s.id]?.level ?? 1}
                        </span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {skills.some((s) => !s.hasHub) && (
            <p className={classes.legend} aria-hidden="true">
              ◇ hub not generated yet
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** The primary navigation. Rendered in the persistent sidebar and in the mobile drawer. */
export function Sidebar({ touch }: { touch?: boolean }) {
  return (
    <nav className={classes.nav} aria-label="Main" data-touch={touch || undefined}>
      <PageSection section={PLAYER_SECTION} />
      <SkillsSection />
      <PageSection section={GE_SECTION} />
      <PageSection section={TOOLS_SECTION} />
    </nav>
  );
}
