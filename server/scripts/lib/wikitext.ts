/** Small pure wikitext helpers shared by the quest, diary and money-maker parsers. */
import { SKILL_IDS, type SkillId } from '../../src/snapshots/types.js';

/**
 * Skill levels in rendered {{SCP}} markup: <span class="scp" data-skill="Mining" data-level="21">.
 * Returned in document order. Spans without a level (a bare icon) and non-skills ("Combat",
 * "Quest") are skipped; "70+" reads as 70.
 */
export function scpSpans(markup: string): { skill: SkillId; level: number }[] {
  const out: { skill: SkillId; level: number }[] = [];
  for (const m of markup.matchAll(/<span\b[^>]*\bclass="[^"]*\bscp\b[^"]*"[^>]*>/g)) {
    const tag = m[0];
    const name = /\bdata-skill="([^"]*)"/.exec(tag)?.[1]?.trim().toLowerCase();
    const level = Number(/\bdata-level="\s*(\d+)/.exec(tag)?.[1]);
    const skill = SKILL_IDS.find((s) => s === name);
    if (skill && Number.isInteger(level) && level >= 1 && level <= 99) out.push({ skill, level });
  }
  return out;
}

/** Body of the first `{{Name ...}}` template (between the name and the closing braces), or null. */
export function templateBody(text: string, name: string): string | null {
  const re = new RegExp(
    `\\{\\{\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[ _]')}\\s*(?=[|}\\n])`,
    'i',
  );
  const m = re.exec(text);
  if (!m) return null;
  let depth = 1;
  let i = m.index + m[0].length;
  const start = i;
  while (i < text.length) {
    if (text.startsWith('{{', i)) {
      depth++;
      i += 2;
    } else if (text.startsWith('}}', i)) {
      depth--;
      if (depth === 0) return text.slice(start, i);
      i += 2;
    } else i++;
  }
  return null;
}

/** Decodes the handful of HTML entities that appear in data-rowid attributes. */
export function decodeEntities(s: string): string {
  return s
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}
