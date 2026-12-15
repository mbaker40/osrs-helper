import { TtlCache } from '../../sources/cache.js';
import { asArray, asRecord, getJson, isRecord, type Fetch } from '../../sources/http.js';

const API = 'https://oldschool.runescape.wiki/api.php';

export interface WikiMaterial {
  item: string;
  quantity: number;
}

export interface WikiRecipe {
  pageName: string;
  output: string | null;
  /** "raft", "skiff" or "sloop" when the wiki gives a separate recipe per boat. */
  boat: string | null;
  sailingLevel: number | null;
  constructionLevel: number | null;
  materials: WikiMaterial[];
}

interface RawRow {
  page_name?: unknown;
  production_json?: unknown;
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? '').replace(/,/g, ''), 10);
  return Number.isFinite(n) ? n : null;
};

/**
 * Reads one row of the wiki's `recipe` bucket. production_json is written by the wiki's
 * Recipe template; its exact shape isn't documented, so every field is read defensively and
 * anything unrecognised is dropped rather than guessed.
 */
export function parseRecipeRow(row: RawRow): WikiRecipe | null {
  if (typeof row.page_name !== 'string' || !row.page_name) return null;
  if (typeof row.production_json !== 'string' || !row.production_json) return null;
  let p: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(row.production_json);
    if (!isRecord(parsed)) return null;
    p = parsed;
  } catch {
    return null;
  }
  const skills = asArray(p.skills).filter(isRecord);
  const lvl = (skill: string) =>
    num(skills.find((s) => String(s.name ?? '').toLowerCase() === skill)?.level);
  const mats = asArray(p.materials).filter(isRecord);
  const output = isRecord(p.output) ? p.output : null;
  const sub = output && typeof output.subtxt === 'string' ? output.subtxt.toLowerCase() : '';
  return {
    pageName: row.page_name,
    output: output && typeof output.name === 'string' ? output.name : null,
    boat: ['raft', 'skiff', 'sloop'].includes(sub) ? sub : null,
    sailingLevel: lvl('sailing'),
    constructionLevel: lvl('construction'),
    materials: mats
      .map((m) => ({ item: String(m.name ?? ''), quantity: num(m.quantity) ?? 0 }))
      .filter((m) => m.item && m.quantity > 0),
  };
}

/** Sailing recipes from the OSRS Wiki's Bucket API, cached for six hours. */
export class WikiSource {
  private cache = new TtlCache<WikiRecipe[]>(6 * 60 * 60_000);

  constructor(private fetchImpl: Fetch = fetch) {}

  /** Every recipe the wiki tags with the Sailing skill. Empty if the wiki can't be reached. */
  async sailingRecipes(): Promise<WikiRecipe[]> {
    return this.cache.get('sailing', async () => {
      const query =
        "bucket('recipe').select('page_name','production_json')" +
        ".where('uses_skill','Sailing').limit(5000).run()";
      const url = `${API}?action=bucket&format=json&query=${encodeURIComponent(query)}`;
      try {
        const body = asRecord(await getJson(this.fetchImpl, url, { timeoutMs: 20_000 }));
        return asArray(body.bucket)
          .filter(isRecord)
          .map(parseRecipeRow)
          .filter((r): r is WikiRecipe => !!r);
      } catch {
        return [];
      }
    });
  }
}
