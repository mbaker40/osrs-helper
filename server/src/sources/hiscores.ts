import { GraphQLError } from 'graphql';
import { MAX_KEYED_ENTRIES, TtlCache } from './cache.js';
import {
  asArray,
  asRecord,
  getJson,
  isRecord,
  numOrNull,
  strOrNull,
  UpstreamError,
  type Fetch,
} from './http.js';

export type AccountType = 'MAIN' | 'IRONMAN' | 'HARDCORE_IRONMAN' | 'ULTIMATE_IRONMAN';

/** The Hiscores table each account type is ranked on. */
export const HISCORE_ENDPOINTS: Record<AccountType, string> = {
  MAIN: 'hiscore_oldschool',
  IRONMAN: 'hiscore_oldschool_ironman',
  HARDCORE_IRONMAN: 'hiscore_oldschool_hardcore_ironman',
  ULTIMATE_IRONMAN: 'hiscore_oldschool_ultimate',
};

export const hiscoresUrl = (username: string, accountType: AccountType): string =>
  `https://secure.runescape.com/m=${HISCORE_ENDPOINTS[accountType]}/index_lite.json?player=${encodeURIComponent(username)}`;

export interface Skill {
  /** Lowercase Hiscores name, e.g. "mining" or "overall". */
  id: string;
  name: string;
  level: number;
  xp: number;
  rank: number | null;
}

export interface Activity {
  name: string;
  score: number | null;
  rank: number | null;
}

export interface HiscoresResult {
  username: string;
  accountType: AccountType;
  skills: Skill[];
  activities: Activity[];
  fetchedAt: string;
}

/**
 * Reads index_lite.json. Rows are keyed by their `name`, never by position: Jagex appends and
 * reorders rows when content is released. The Hiscores write -1 for "unranked", which becomes
 * null; an unranked skill keeps the level and XP it was given.
 */
export function parseHiscores(
  username: string,
  accountType: AccountType,
  raw: unknown,
): HiscoresResult {
  const body = asRecord(raw);
  const skills: Skill[] = [];
  for (const row of asArray(body.skills)) {
    if (!isRecord(row)) continue;
    const name = strOrNull(row.name);
    if (!name) continue;
    const rank = numOrNull(row.rank);
    skills.push({
      id: name.toLowerCase(),
      name,
      level: Math.max(1, numOrNull(row.level) ?? 1),
      xp: Math.max(0, numOrNull(row.xp) ?? 0),
      rank: rank != null && rank > 0 ? rank : null,
    });
  }
  const activities: Activity[] = [];
  for (const row of asArray(body.activities)) {
    if (!isRecord(row)) continue;
    const name = strOrNull(row.name);
    if (!name) continue;
    const rank = numOrNull(row.rank);
    const score = numOrNull(row.score);
    const ranked = rank != null && rank > 0;
    activities.push({
      name,
      // Unranked rows carry -1 (or 0 in newer responses) for the score.
      score: score != null && (ranked ? score >= 0 : score > 0) ? score : null,
      rank: ranked ? rank : null,
    });
  }
  return { username, accountType, skills, activities, fetchedAt: new Date().toISOString() };
}

export class HiscoresSource {
  // Hiscores update when a player logs out; five minutes keeps repeat lookups cheap.
  private cache = new TtlCache<HiscoresResult>(5 * 60_000, Date.now, MAX_KEYED_ENTRIES);

  constructor(private fetchImpl: Fetch = fetch) {}

  async lookup(username: string, accountType: AccountType = 'MAIN'): Promise<HiscoresResult> {
    const name = username.trim();
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) {
      throw new GraphQLError('OSRS usernames are 1–12 letters, numbers, spaces, - or _.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    return this.cache.get(`${accountType}:${name.toLowerCase()}`, async () => {
      try {
        const raw = await getJson(this.fetchImpl, hiscoresUrl(name, accountType));
        return parseHiscores(name, accountType, raw);
      } catch (e) {
        if (e instanceof UpstreamError && e.status === 404) {
          throw new GraphQLError(`No ${LABEL[accountType]} Hiscores entry for "${name}".`, {
            extensions: { code: 'NOT_FOUND' },
          });
        }
        throw new GraphQLError('The OSRS Hiscores could not be reached. Try again shortly.', {
          extensions: { code: 'UPSTREAM_UNAVAILABLE' },
        });
      }
    });
  }
}

const LABEL: Record<AccountType, string> = {
  MAIN: 'main',
  IRONMAN: 'ironman',
  HARDCORE_IRONMAN: 'hardcore ironman',
  ULTIMATE_IRONMAN: 'ultimate ironman',
};
