/**
 * Jagex's Old School news feed (RSS): the dated game updates, events and announcements that
 * explain many Grand Exchange price jumps. About the last 20 posts; the feed asks readers to
 * check at most every 30 minutes.
 */
import { TtlCache } from './cache.js';
import { USER_AGENT, UpstreamError, type Fetch } from './http.js';

export const NEWS_RSS = 'https://secure.runescape.com/m=news/latest_news.rss?oldschool=true';

export interface NewsPost {
  title: string;
  /** Jagex's category, e.g. Game Updates, Community, Dev Blogs, Technical. */
  category: string;
  url: string;
  /** YYYY-MM-DD (Jagex dates posts at midnight UTC). */
  date: string;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** Decodes the named and numeric entities RSS text uses, and drops CDATA wrappers. */
export function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m)
    .trim();
}

const tag = (block: string, name: string) => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block);
  return m ? decodeXml(m[1]!) : null;
};

/** The feed's items, newest first. Items without a title, link or valid date are skipped. */
export function parseNewsRss(xml: string): NewsPost[] {
  const out: NewsPost[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = m[1]!;
    const title = tag(block, 'title');
    const url = tag(block, 'link');
    const pub = tag(block, 'pubDate');
    const t = pub ? Date.parse(pub) : NaN;
    if (!title || !url || Number.isNaN(t)) continue;
    out.push({
      title,
      category: tag(block, 'category') ?? '',
      url,
      date: new Date(t).toISOString().slice(0, 10),
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export class NewsSource {
  private cache = new TtlCache<NewsPost[]>(30 * 60_000);

  constructor(private fetchImpl: Fetch = fetch) {}

  /** Recent posts, newest first. Null when the feed could not be read. */
  async recent(): Promise<NewsPost[] | null> {
    try {
      return await this.cache.get('all', async () => {
        const res = await this.fetchImpl(NEWS_RSS, {
          headers: { 'User-Agent': USER_AGENT },
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) throw new UpstreamError(`Jagex news answered ${res.status}`, res.status);
        return parseNewsRss(await res.text());
      });
    } catch {
      return null;
    }
  }
}
