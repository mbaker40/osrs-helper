import { TtlCache } from './cache.js';
import { getJson, type Fetch } from './http.js';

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
  page_name?: string;
  production_json?: string;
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
  if (!row.page_name || !row.production_json) return null;
  let p: Record<string, unknown>;
  try {
    p = JSON.parse(row.production_json) as Record<string, unknown>;
  } catch {
    return null;
  }
  const skills = Array.isArray(p.skills) ? (p.skills as Record<string, unknown>[]) : [];
  const lvl = (skill: string) =>
    num(skills.find((s) => String(s.name ?? '').toLowerCase() === skill)?.level);
  const mats = Array.isArray(p.materials) ? (p.materials as Record<string, unknown>[]) : [];
  const output = (p.output ?? null) as Record<string, unknown> | null;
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

/** Structured data from the OSRS Wiki's Bucket API, cached for six hours. */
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
        const body = await getJson<{ bucket?: RawRow[] }>(this.fetchImpl, url, 20_000);
        return (body.bucket ?? []).map(parseRecipeRow).filter((r): r is WikiRecipe => !!r);
      } catch {
        return [];
      }
    });
  }
}
