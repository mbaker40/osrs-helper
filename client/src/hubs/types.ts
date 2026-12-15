import type { ComponentType } from 'react';
import type { SkillHubFieldsFragment } from '../gql/graphql';
import type { Profile } from '../state/store';

/** Everything the `skillHub` query returns for one skill (see src/graphql/hub.ts). */
export type SkillHub = SkillHubFieldsFragment;

/**
 * Props every hub tab receives, standard or unique.
 * - `hub` is the full SkillHub for the skill in the URL, already loaded.
 * - `profile` is the active profile; it re-renders the tab when the store changes. Write with
 *   the store helpers (setSkillTick(hub.skill.id, id, on), updateProfile, …).
 */
export interface HubTabProps {
  hub: SkillHub;
  profile: Profile;
}

export interface HubTabDefinition {
  /** URL segment: /skills/<skillId>/<id>. Lowercase, no spaces. */
  id: string;
  label: string;
  /** Lazy import of a module whose default export is the tab component. */
  load: () => Promise<{ default: ComponentType<HubTabProps> }>;
}
