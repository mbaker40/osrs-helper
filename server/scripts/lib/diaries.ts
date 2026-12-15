/** Pure parsing for shared/diaries.json. */
import {
  SKILL_IDS,
  type DiariesSnapshot,
  type DiaryTierRow,
  type SkillId,
} from '../../src/snapshots/types.js';
import { cmpStr, parseNumber, toSkillId } from './normalize.js';
import { decodeEntities, templateBody } from './wikitext.js';

/** The twelve achievement diary pages; areas are the page titles without " Diary". */
export const DIARY_PAGES = [
  'Ardougne Diary',
  'Desert Diary',
  'Falador Diary',
  'Fremennik Diary',
  'Kandarin Diary',
  'Karamja Diary',
  'Kourend & Kebos Diary',
  'Lumbridge & Draynor Diary',
  'Morytania Diary',
  'Varrock Diary',
  'Western Provinces Diary',
  'Wilderness Diary',
];
export const DIARY_TIERS = ['Easy', 'Medium', 'Hard', 'Elite'] as const;

/**
 * A diary page's Overview is a <tabber> with one tab per tier; each tab holds one
 * {{DiarySkillStats|Thieving=5|...}} and a "Quest requirements" table whose rows carry
 * data-rowid="<quest>". Keys that are not skills (Quest, Total, Combat, maxrefs, *Notes) are ignored.
 */
export function parseDiaryPage(wikiPage: string, wikitext: string): DiaryTierRow[] {
  const area = wikiPage.replace(/ Diary$/, '');
  const open = wikitext.indexOf('<tabber>');
  const close = wikitext.indexOf('</tabber>', open);
  if (open < 0 || close < 0) throw new Error(`${wikiPage}: no <tabber> overview`);
  const rows: DiaryTierRow[] = [];
  for (const tab of wikitext.slice(open + 8, close).split(/^\|-\|\s*$/m)) {
    const head = /^\s*(Easy|Medium|Hard|Elite)\s*=/.exec(tab);
    if (!head) continue;
    const tier = head[1] as DiaryTierRow['tier'];
    if (rows.some((r) => r.tier === tier))
      throw new Error(`${wikiPage}: tier ${tier} appears twice`);
    const stats = templateBody(tab, 'DiarySkillStats');
    if (stats == null) throw new Error(`${wikiPage}: ${tier} has no DiarySkillStats`);
    const skillReqs: { skill: SkillId; level: number }[] = [];
    for (const m of stats.matchAll(/^\s*\|\s*([A-Za-z]+)\s*=\s*([\d,]+)\s*$/gm)) {
      const skill = toSkillId(m[1]);
      const level = parseNumber(m[2]);
      if (!skill || level == null || skillReqs.some((s) => s.skill === skill)) continue;
      skillReqs.push({ skill, level });
    }
    skillReqs.sort((a, b) => SKILL_IDS.indexOf(a.skill) - SKILL_IDS.indexOf(b.skill));
    const questReqs = new Set<string>();
    const table = /^!\s*Quest requirements\s*$([\s\S]*?)^\|\}/m.exec(tab);
    for (const m of (table?.[1] ?? '').matchAll(/data-rowid="([^"]+)"/g))
      questReqs.add(decodeEntities(m[1]!).trim());
    rows.push({ area, tier, wikiPage, skillReqs, questReqs: [...questReqs].sort(cmpStr) });
  }
  return rows.sort((a, b) => DIARY_TIERS.indexOf(a.tier) - DIARY_TIERS.indexOf(b.tier));
}

export function validateDiaries(snap: DiariesSnapshot): string[] {
  const errors: string[] = [];
  if (snap.tiers.length !== DIARY_PAGES.length * 4)
    errors.push(`${snap.tiers.length} diary tiers, expected ${DIARY_PAGES.length * 4}`);
  const seen = new Set<string>();
  for (const t of snap.tiers) {
    const k = `${t.area}/${t.tier}`;
    if (seen.has(k)) errors.push(`duplicate tier ${k}`);
    seen.add(k);
    for (const s of t.skillReqs)
      if (!(Number.isInteger(s.level) && s.level >= 1 && s.level <= 99))
        errors.push(`${k}: ${s.skill} level ${s.level}`);
  }
  if (snap.tiers.filter((t) => t.skillReqs.length > 0).length < 40)
    errors.push('fewer than 40 tiers have skill requirements');
  return errors;
}
