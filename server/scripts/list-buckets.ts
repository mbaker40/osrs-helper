/**
 * pnpm --filter server exec tsx scripts/list-buckets.ts [search]
 * Lists the OSRS Wiki's Bucket tables (structured data) whose name contains the search text.
 * Used when looking for a data source for a unique hub tab.
 */
import { WIKI_API, fetchJson } from './lib/wiki.js';

interface AllPages {
  continue?: { apcontinue: string };
  query: { allpages: { title: string }[] };
}

const search = (process.argv[2] ?? '').toLowerCase();
const names: string[] = [];
let cont = '';
do {
  const url =
    `${WIKI_API}?action=query&list=allpages&apnamespace=9592&aplimit=500&format=json` +
    (cont ? `&apcontinue=${encodeURIComponent(cont)}` : '');
  const body = await fetchJson<AllPages>(url);
  names.push(...body.query.allpages.map((p) => p.title.replace(/^Bucket:/, '')));
  cont = body.continue?.apcontinue ?? '';
} while (cont);

const hits = names.filter((n) => n.toLowerCase().includes(search)).sort();
for (const n of hits)
  console.log(`${n}\thttps://oldschool.runescape.wiki/w/Bucket:${encodeURIComponent(n)}`);
console.log(`${hits.length} of ${names.length} buckets`);
