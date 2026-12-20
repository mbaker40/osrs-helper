import { GraphQLError } from 'graphql';
import { isSkillId } from '../skills/registry.js';
import { SKILL_IDS, type SkillId } from '../snapshots/types.js';
import { levelForXp } from '../xp.js';
import { MAX_KEYED_ENTRIES, TtlCache } from './cache.js';
import {
  asArray,
  getJson,
  isRecord,
  numOrNull,
  strOrNull,
  UpstreamError,
  type Fetch,
} from './http.js';
import type { AccountType } from './hiscores.js';

export const WOM_API = 'https://api.wiseoldman.net/v2';

export interface RateMethod {
  startXp: number;
  startLevel: number;
  /** XP per hour. */
  rate: number;
  description: string;
}

export interface SkillRates {
  skill: SkillId;
  methods: RateMethod[];
}

export interface XpPoint {
  /** ISO date-time. */
  date: string;
  xp: number;
}

export interface XpHistory {
  tracked: boolean;
  points: XpPoint[];
}

export type HistoryPeriod = 'WEEK' | 'MONTH' | 'YEAR';

/** Wise Old Man has no hardcore rates; hardcore accounts train like ironmen. */
export const WOM_RATE_TYPE: Record<AccountType, 'main' | 'ironman' | 'ultimate'> = {
  MAIN: 'main',
  IRONMAN: 'ironman',
  HARDCORE_IRONMAN: 'ironman',
  ULTIMATE_IRONMAN: 'ultimate',
};

const PERIOD_PARAM: Record<HistoryPeriod, string> = { WEEK: 'week', MONTH: 'month', YEAR: 'year' };

/** Wise Old Man calls the skill "runecrafting"; the game, the Hiscores and this app say Runecraft. */
const fromWom = (metric: string): SkillId | null => {
  const id = metric === 'runecrafting' ? 'runecraft' : metric;
  return isSkillId(id) ? id : null;
};
export const toWomMetric = (skill: SkillId): string =>
  skill === 'runecraft' ? 'runecrafting' : skill;

/**
 * `[{ skill, methods: [{ startExp, rate, description }], bonuses: [...] }]`, returned in
 * skill-tab order. Skills Wise Old Man has no rates for (it omits some combat skills) are
 * left out, as are skills this app does not know.
 */
export function parseRates(raw: unknown): SkillRates[] {
  const found = new Map<SkillId, RateMethod[]>();
  for (const row of asArray(raw)) {
    if (!isRecord(row)) continue;
    const skill = fromWom(strOrNull(row.skill) ?? '');
    if (!skill) continue;
    const methods: RateMethod[] = [];
    for (const m of asArray(row.methods)) {
      if (!isRecord(m)) continue;
      const startXp = numOrNull(m.startExp);
      const rate = numOrNull(m.rate);
      if (startXp == null || rate == null) continue;
      methods.push({
        startXp,
        startLevel: levelForXp(startXp),
        rate,
        description: strOrNull(m.description) ?? '',
      });
    }
    found.set(
      skill,
      methods.sort((a, b) => a.startXp - b.startXp),
    );
  }
  return SKILL_IDS.flatMap((skill) => {
    const methods = found.get(skill);
    return methods ? [{ skill, methods }] : [];
  });
}

/** `[{ value, rank, date }]`, newest first upstream; returned oldest first. -1 means unranked. */
export function parseTimeline(raw: unknown): XpPoint[] {
  const points: XpPoint[] = [];
  for (const row of asArray(raw)) {
    if (!isRecord(row)) continue;
    const xp = numOrNull(row.value);
    const date = strOrNull(row.date);
    if (xp == null || xp < 0 || !date) continue;
    points.push({ date, xp });
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

const unavailable = () =>
  new GraphQLError('Wise Old Man could not be reached. Try again shortly.', {
    extensions: { code: 'UPSTREAM_UNAVAILABLE' },
  });

/**
 * Wise Old Man API v2. Unauthenticated clients get 20 requests per minute, so everything is
 * cached and nothing fans out: rates come as one call for all skills, history as one call per
 * player, skill and period. Set WOM_API_KEY for the higher limit.
 */
export class WomSource {
  private rates = new TtlCache<SkillRates[]>(24 * 60 * 60_000);
  private history = new TtlCache<XpHistory>(10 * 60_000, Date.now, MAX_KEYED_ENTRIES);

  constructor(
    private fetchImpl: Fetch = fetch,
    private apiKey: string | null = process.env.WOM_API_KEY || null,
  ) {}

  private get(url: string) {
    return getJson(this.fetchImpl, url, {
      headers: this.apiKey ? { 'x-api-key': this.apiKey } : {},
    });
  }

  /** EHP meta methods for every skill, one per XP bracket. */
  async efficiencyRates(accountType: AccountType = 'MAIN'): Promise<SkillRates[]> {
    const type = WOM_RATE_TYPE[accountType];
    try {
      return await this.rates.get(type, async () =>
        parseRates(await this.get(`${WOM_API}/efficiency/rates?metric=ehp&type=${type}`)),
      );
    } catch {
      throw unavailable();
    }
  }

  /** XP over time for one skill. `tracked` is false when Wise Old Man has never seen the player. */
  async xpHistory(
    username: string,
    skill: SkillId,
    period: HistoryPeriod = 'MONTH',
  ): Promise<XpHistory> {
    const name = username.trim();
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) {
      throw new GraphQLError('OSRS usernames are 1–12 letters, numbers, spaces, - or _.', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    const key = `${name.toLowerCase().replace(/[ -]/g, '_')}:${skill}:${period}`;
    try {
      return await this.history.get(key, async () => {
        const url =
          `${WOM_API}/players/${encodeURIComponent(name)}/snapshots/timeline` +
          `?metric=${toWomMetric(skill)}&period=${PERIOD_PARAM[period]}`;
        try {
          return { tracked: true, points: parseTimeline(await this.get(url)) };
        } catch (e) {
          // 404 = never tracked. Cached like a hit so repeat views don't spend the rate limit.
          if (e instanceof UpstreamError && e.status === 404) return { tracked: false, points: [] };
          throw e;
        }
      });
    } catch {
      throw unavailable();
    }
  }
}
