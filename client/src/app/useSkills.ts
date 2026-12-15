import { useQuery } from '@apollo/client/react';
import { SkillsQuery } from '../graphql/shell';

/** The 24 skills from the server (cached after the first load). */
export function useSkills() {
  const q = useQuery(SkillsQuery);
  return {
    skills: q.data?.skills,
    loading: q.loading,
    error: q.error,
    refetch: () => void q.refetch(),
  };
}
