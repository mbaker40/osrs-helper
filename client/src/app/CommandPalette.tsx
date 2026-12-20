import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { Spotlight, type SpotlightActionGroupData } from '@mantine/spotlight';
import { SearchIcon, SkillIcon } from '../components';
import { SKILLS } from '../lib/skills';
import { useActiveProfile } from '../state/store';
import { GE_SECTION, itemPath, PLAYER_SECTION, skillPath, TOOLS_SECTION } from './navigation';
import { useSkills } from './useSkills';
import classes from './CommandPalette.module.css';

/** Cmd/Ctrl+K: jump to any page, skill or recently viewed item. Arrow keys move, Enter opens, Escape closes. */
export function CommandPalette() {
  const navigate = useNavigate();
  const { skills } = useSkills();
  const profile = useActiveProfile();

  const actions = useMemo<SpotlightActionGroupData[]>(() => {
    const pages = (section: typeof PLAYER_SECTION): SpotlightActionGroupData => ({
      group: section.title,
      actions: section.pages.map((p) => ({
        id: `page:${p.to}`,
        label: p.label,
        keywords: p.keywords,
        onClick: () => void navigate(p.to),
      })),
    });
    // The static list keeps all 24 skills reachable before (or without) the server.
    const list = [...(skills ?? SKILLS.map((s) => ({ ...s, hasHub: true })))].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    const player = pages(PLAYER_SECTION);
    // A view of the Quests & diaries page rather than a page of its own, so not in the sidebar.
    player.actions.push({
      id: 'page:/player/quests?view=diaries',
      label: 'Achievement diaries',
      keywords: ['diary', 'tiers', 'easy', 'medium', 'hard', 'elite'],
      onClick: () => void navigate('/player/quests?view=diaries'),
    });
    const ge = pages(GE_SECTION);
    for (const item of profile.recentItems ?? []) {
      ge.actions.push({
        id: `item:${item.id}`,
        label: item.name,
        description: 'Recently viewed item',
        keywords: ['item', 'price'],
        onClick: () => void navigate(itemPath(item.id)),
      });
    }
    return [
      player,
      ge,
      {
        group: 'Skills',
        actions: list.map((s) => ({
          id: `skill:${s.id}`,
          label: s.name,
          description: `Level ${profile.skills[s.id]?.level ?? 1}${s.hasHub ? '' : ' · hub not generated yet'}`,
          keywords: ['skill', 'hub'],
          leftSection: <SkillIcon skill={s.id} alt="" />,
          onClick: () => void navigate(skillPath(s.id)),
        })),
      },
      pages(TOOLS_SECTION),
    ];
  }, [navigate, skills, profile.skills, profile.recentItems]);

  return (
    <Spotlight
      actions={actions}
      shortcut={['mod + K']}
      nothingFound="No page or skill matches."
      highlightQuery
      scrollable
      maxHeight={420}
      searchProps={{
        leftSection: <SearchIcon />,
        placeholder: 'Go to a page or skill…',
        'aria-label': 'Search pages and skills',
      }}
      classNames={{
        content: classes.content,
        search: classes.search,
        action: classes.action,
        actionLabel: classes.actionLabel,
        actionDescription: classes.actionDescription,
        actionsGroup: classes.group,
        empty: classes.empty,
      }}
    />
  );
}
