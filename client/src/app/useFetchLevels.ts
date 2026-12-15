import { useCallback, useState } from 'react';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { useApolloClient } from '@apollo/client/react';
import { HiscoresQuery } from '../graphql/shell';
import { ACCOUNT_TYPE_LABEL, skillName } from '../lib/skills';
import { applyHiscores, getState } from '../state/store';

export interface FetchNotice {
  tone: 'danger' | 'info' | 'success';
  title: string;
  detail?: string;
  /** Offer a link to Settings (no username yet). */
  settingsLink?: boolean;
}

function describe(error: unknown, username: string, accountType: keyof typeof ACCOUNT_TYPE_LABEL) {
  const code = CombinedGraphQLErrors.is(error) ? error.errors[0]?.extensions?.code : undefined;
  if (code === 'NOT_FOUND') {
    return {
      title: `No Hiscores entry for "${username}"`,
      detail: `Nothing was changed. Check the spelling and that the account type (${ACCOUNT_TYPE_LABEL[accountType]}) is right; an account with no ranked skills is not listed.`,
    };
  }
  if (code === 'UPSTREAM_UNAVAILABLE') {
    return {
      title: 'The Hiscores are not responding',
      detail: 'Nothing was changed. This is usually brief: try again in a minute.',
    };
  }
  return {
    title: "Couldn't fetch levels",
    detail: 'Nothing was changed. The osrs-helper server did not answer; is it running?',
  };
}

/** Fetches the active profile's Hiscores and writes them into the store. */
export function useFetchLevels() {
  const client = useApolloClient();
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<FetchNotice | null>(null);

  const fetchLevels = useCallback(async () => {
    const state = getState();
    const profile = state.profiles[state.activeProfileId]!;
    const username = profile.username.trim();
    if (!username) {
      setNotice({
        tone: 'info',
        title: 'This profile has no username yet',
        detail: 'Add your OSRS username to fetch levels from the Hiscores.',
        settingsLink: true,
      });
      return;
    }
    setLoading(true);
    setNotice(null);
    try {
      const { data } = await client.query({
        query: HiscoresQuery,
        variables: { username, accountType: profile.accountType },
        fetchPolicy: 'network-only',
      });
      if (!data) throw new Error('No data');
      // The profile id was captured before the request, so switching profile mid-fetch is safe.
      const unranked = applyHiscores(profile.id, data.hiscores);
      setNotice(
        unranked.length > 0
          ? {
              tone: 'info',
              title: `Levels updated for ${data.hiscores.username}`,
              detail: `Unranked on the Hiscores, so left as they were: ${unranked.map(skillName).join(', ')}.`,
            }
          : { tone: 'success', title: `Levels updated for ${data.hiscores.username}` },
      );
    } catch (e) {
      setNotice({ tone: 'danger', ...describe(e, username, profile.accountType) });
    } finally {
      setLoading(false);
    }
  }, [client]);

  return { fetchLevels, loading, notice, dismiss: () => setNotice(null) };
}
