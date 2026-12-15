/**
 * Polite fetch helpers for the OSRS Wiki and the prices API. Requests are sequential (a shared
 * queue), spaced by a small delay, time out after 20s and are retried once. A descriptive
 * User-Agent is always sent: the wiki blocks default library agents.
 */
export const WIKI_BASE = 'https://oldschool.runescape.wiki';
export const WIKI_API = `${WIKI_BASE}/api.php`;
export const MAPPING_URL = 'https://prices.runescape.wiki/api/v2/osrs/mapping';
export const USER_AGENT =
  process.env.OSRS_HELPER_USER_AGENT ||
  'osrs-helper/0.2 (local companion app; github.com/osrs-helper)';

const DELAY_MS = 250;
const TIMEOUT_MS = 20_000;
export const BUCKET_PAGE_SIZE = 5000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let queue: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;

export class HttpError extends Error {
  constructor(
    public status: number,
    public url: string,
  ) {
    super(`HTTP ${status} for ${url}`);
  }
}

async function fetchOnce(url: string): Promise<Response> {
  const wait = lastRequestAt + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();
  return fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: '*/*' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** Sequential GET with one retry on network errors, timeouts, 429 and 5xx. 4xx are not retried. */
export function politeFetch(url: string): Promise<Response> {
  const run = async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetchOnce(url);
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          await sleep(1500);
          continue;
        }
        return res;
      } catch (err) {
        if (attempt > 0)
          throw new Error(`Fetch failed for ${url}: ${(err as Error).message}`, { cause: err });
        await sleep(1500);
      }
    }
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

export async function fetchText(url: string): Promise<string> {
  const res = await politeFetch(url);
  if (!res.ok) throw new HttpError(res.status, url);
  return res.text();
}

export async function fetchJson<T>(url: string): Promise<T> {
  return JSON.parse(await fetchText(url)) as T;
}

export async function fetchBytes(url: string): Promise<Uint8Array> {
  const res = await politeFetch(url);
  if (!res.ok) throw new HttpError(res.status, url);
  return new Uint8Array(await res.arrayBuffer());
}

/** "Module:Skill calc/Mining" -> ".../w/Module:Skill_calc/Mining?action=raw". */
export function rawPageUrl(title: string): string {
  const path = encodeURIComponent(title.replaceAll(' ', '_'))
    .replaceAll('%2F', '/')
    .replaceAll('%3A', ':');
  return `${WIKI_BASE}/w/${path}?action=raw`;
}

/** Raw wikitext (or Lua source) of one page; null when the page does not exist. */
export async function fetchRawPage(title: string): Promise<string | null> {
  try {
    return await fetchText(rawPageUrl(title));
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return null;
    throw err;
  }
}

export function bucketUrl(query: string): string {
  return `${WIKI_API}?action=bucket&format=json&query=${encodeURIComponent(query)}`;
}

const luaStr = (s: string) => `'${s.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

/** Builds `bucket('x').select(...).where(...)` without the limit/offset/run tail. */
export function bucketQuery(
  bucket: string,
  fields: string[],
  where?: [field: string, value: string],
): string {
  let q = `bucket(${luaStr(bucket)}).select(${fields.map(luaStr).join(',')})`;
  if (where) q += `.where(${luaStr(where[0])},${luaStr(where[1])})`;
  return q;
}

export type BucketRow = Record<string, unknown>;

/** Runs a bucket query, paging 5000 rows at a time until a short page comes back. */
export async function fetchBucket(baseQuery: string): Promise<BucketRow[]> {
  const rows: BucketRow[] = [];
  for (let offset = 0; ; offset += BUCKET_PAGE_SIZE) {
    const url = bucketUrl(`${baseQuery}.limit(${BUCKET_PAGE_SIZE}).offset(${offset}).run()`);
    const body = await fetchJson<{ bucket?: BucketRow[]; error?: unknown }>(url);
    if (body.error || !Array.isArray(body.bucket)) {
      throw new Error(
        `Bucket query failed (${baseQuery}): ${JSON.stringify(body.error ?? body).slice(0, 300)}`,
      );
    }
    rows.push(...body.bucket);
    if (body.bucket.length < BUCKET_PAGE_SIZE) return rows;
  }
}

interface QueryResponse {
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages?: {
      title: string;
      missing?: boolean;
      revisions?: { slots?: { main?: { content?: string } } }[];
    }[];
  };
}

/**
 * Wikitext of many pages in batches of 50 (one request per batch instead of one per page).
 * Redirects are followed. The map is keyed by the requested title; `title` is the resolved one.
 * Missing pages are absent from the map.
 */
export async function fetchPages(
  titles: string[],
): Promise<Map<string, { title: string; text: string }>> {
  const out = new Map<string, { title: string; text: string }>();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const url =
      `${WIKI_API}?action=query&format=json&formatversion=2&redirects=1&prop=revisions&rvprop=content&rvslots=main` +
      `&titles=${encodeURIComponent(batch.join('|'))}`;
    const body = await fetchJson<QueryResponse>(url);
    if (!body.query?.pages) throw new Error(`Page query returned no pages: ${url}`);
    const hop = new Map<string, string>();
    for (const n of body.query.normalized ?? []) hop.set(n.from, n.to);
    for (const r of body.query.redirects ?? []) hop.set(r.from, r.to);
    const byTitle = new Map(body.query.pages.map((p) => [p.title, p]));
    for (const requested of batch) {
      let t = requested;
      for (let n = 0; n < 5 && hop.has(t); n++) t = hop.get(t)!;
      const page = byTitle.get(t);
      const text = page?.revisions?.[0]?.slots?.main?.content;
      if (page && !page.missing && typeof text === 'string')
        out.set(requested, { title: page.title, text });
    }
  }
  return out;
}

/** Page titles in one category (main namespace only), following continuation. */
export async function fetchCategoryMembers(category: string): Promise<string[]> {
  const titles: string[] = [];
  for (let cont = ''; ;) {
    const url =
      `${WIKI_API}?action=query&format=json&formatversion=2&list=categorymembers&cmnamespace=0&cmlimit=500` +
      `&cmtitle=${encodeURIComponent(`Category:${category}`)}` +
      (cont ? `&cmcontinue=${encodeURIComponent(cont)}` : '');
    const body = await fetchJson<{
      continue?: { cmcontinue?: string };
      query?: { categorymembers?: { title: string }[] };
    }>(url);
    if (!body.query?.categorymembers) throw new Error(`Category query failed: ${url}`);
    titles.push(...body.query.categorymembers.map((m) => m.title));
    cont = body.continue?.cmcontinue ?? '';
    if (!cont) return titles;
  }
}

export interface MappingEntry {
  id: number;
  name: string;
  members?: boolean;
}

export async function fetchMapping(): Promise<MappingEntry[]> {
  const rows = await fetchJson<MappingEntry[]>(MAPPING_URL);
  if (!Array.isArray(rows) || rows.length < 1000) throw new Error('GE mapping looks truncated');
  return rows;
}

/** Resolved title (redirects followed) of the first candidate page that exists, else null. */
export async function firstExistingPage(candidates: string[]): Promise<string | null> {
  const url = `${WIKI_API}?action=query&format=json&formatversion=2&redirects=1&titles=${encodeURIComponent(candidates.join('|'))}`;
  const body = await fetchJson<QueryResponse>(url);
  if (!body.query?.pages) throw new Error(`Title query returned no pages: ${url}`);
  const hop = new Map<string, string>();
  for (const n of body.query.normalized ?? []) hop.set(n.from, n.to);
  for (const r of body.query.redirects ?? []) hop.set(r.from, r.to);
  const existing = new Set(body.query.pages.filter((p) => !p.missing).map((p) => p.title));
  for (const c of candidates) {
    let t = c;
    for (let n = 0; n < 5 && hop.has(t); n++) t = hop.get(t)!;
    if (existing.has(t)) return t;
  }
  return null;
}
