import { GraphQLError } from 'graphql';
import { TtlCache } from './cache.js';
import { getJson, UpstreamError, type Fetch } from './http.js';

const URL_BASE = 'https://secure.runescape.com/m=hiscore_oldschool/index_lite.json?player=';

interface RawSkill {
  id?: number;
  name: string;
  rank: number;
  level: number;
  xp: number;
}

export interface Skill {
  name: string;
  level: number;
  xp: number;
  rank: number | null;
}

export interface HiscoresResult {
  username: string;
  skills: Skill[];
  sailing: Skill | null;
  fetchedAt: string;
}

/** Turns the Hiscores' "-1 means unranked" convention into nulls and level 1. */
export function parseHiscores(username: string, raw: { skills?: RawSkill[] }): HiscoresResult {
  const skills = (raw.skills ?? []).map((s) => ({
    name: s.name,
    level: s.level > 0 ? s.level : 1,
    xp: s.xp > 0 ? s.xp : 0,
    rank: s.rank > 0 ? s.rank : null,
  }));
  return {
    username,
    skills,
    sailing: skills.find((s) => s.name.toLowerCase() === 'sailing') ?? null,
    fetchedAt: new Date().toISOString(),
  };
}

export class HiscoresSource {
  // Hiscores update when a player logs out; five minutes keeps repeat lookups cheap.
  private cache = new TtlCache<HiscoresResult>(5 * 60_000);

  constructor(private fetchImpl: Fetch = fetch) {}

  async lookup(username: string): Promise<HiscoresResult> {
    const name = username.trim();
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) {
      throw new GraphQLError('OSRS usernames are 1–12 letters, numbers, spaces, - or _.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    return this.cache.get(name.toLowerCase(), async () => {
      try {
        const raw = await getJson<{ skills?: RawSkill[] }>(
          this.fetchImpl,
          URL_BASE + encodeURIComponent(name),
        );
        return parseHiscores(name, raw);
      } catch (e) {
        if (e instanceof UpstreamError && e.status === 404) {
          throw new GraphQLError(`No Hiscores entry for "${name}".`, {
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
