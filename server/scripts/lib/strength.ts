/**
 * Pure parsing behind `pnpm sync:strength`: the numbers of the Max hit tab. Nothing here touches
 * the network.
 * - Potion, prayer, style, Void and special multipliers: the two tables on `Maximum melee hit`.
 * - Every other boost with a formula: `Temporary skill boost/Strength`, which must agree with the
 *   four potions on `Maximum melee hit` and with its own "Level increase" column.
 * - Prayer levels: the table on `Prayer`, whose "+23% Strength" must agree with the multiplier.
 */
import type {
  StrengthBoostRow,
  StrengthEffectRow,
  StrengthMaxHitSnapshot,
  StrengthPrayerRow,
  StrengthStyleRow,
} from '../../src/snapshots/types.js';
import { cmpStr, slugify } from './normalize.js';
import { MARKUP, pageName, plain, splitParams } from './runecraft.js';

export const MAX_HIT_PAGE = 'Maximum melee hit';
export const BOOST_PAGE = 'Temporary skill boost/Strength';
export const PRAYER_PAGE = 'Prayer';

const percentOf = (level: number, percent: number) => Math.floor((level * percent) / 100);
/** "0.15" -> 15 without a float's remainder. */
const toPercent = (s: string) => Math.round(Number(s) * 100);

/* ---------- Temporary skill boost/Strength ---------- */

export type ParsedBoost = Omit<StrengthBoostRow, 'id' | 'alsoFrom'>;

/**
 * Boosts written as "N + floor(StaticLevel * 0.x)". Left out, and returned by name: a flat or
 * random boost, a formula that depends on another skill, and a formula that contradicts the
 * row's own range at level 1 or 99.
 */
export function parseBoosts(wikitext: string): {
  boosts: ParsedBoost[];
  noFormula: string[];
  disagree: string[];
} {
  const boosts: ParsedBoost[] = [];
  const noFormula: string[] = [];
  const disagree: string[] = [];
  for (const row of wikitext.split(/^\|-.*$/m)) {
    const link = /^\s*\|\{\{\s*plinkt\s*\|([^{}]+)\}\}/i.exec(row);
    if (!link) continue;
    const page = pageName(splitParams(link[1]!)[0]!);
    const formula = /\{\{SCP\|Strength\|link=yes\}\}\s*([^\n]*?)(?=<br\s*\/?>|\n|$)/i.exec(
      row,
    )?.[1];
    const m = /^(\d+) \+ floor\(StaticLevel \* (0\.\d+)\)$/.exec(formula?.trim() ?? '');
    if (!m) {
      noFormula.push(page);
      continue;
    }
    const flat = Number(m[1]);
    const percent = toPercent(m[2]!);
    const range = /^\|(\d+)-(\d+)\s*$/m.exec(row);
    if (!range) throw new Error(`${BOOST_PAGE}: no range for ${page}`);
    if (
      flat + percentOf(1, percent) !== Number(range[1]) ||
      flat + percentOf(99, percent) !== Number(range[2])
    ) {
      disagree.push(page);
      continue;
    }
    boosts.push({
      name: page.replace(/ \(item\)$/, ''),
      wikiPage: page,
      flat,
      percent,
      area: /''Only usable (?:with)?in (?:the )?\[\[([^\]|]+)/.exec(row)?.[1] ?? null,
    });
  }
  return { boosts, noFormula, disagree };
}

/** One row per formula and area, named after the table's first item with it. */
export function groupBoosts(boosts: readonly ParsedBoost[]): StrengthBoostRow[] {
  const out: StrengthBoostRow[] = [];
  for (const b of boosts) {
    const same = out.find((o) => o.flat === b.flat && o.percent === b.percent && o.area === b.area);
    if (same) same.alsoFrom.push(b.name);
    else out.push({ id: slugify(b.wikiPage), ...b, alsoFrom: [] });
  }
  const at99 = (b: StrengthBoostRow) => b.flat + percentOf(99, b.percent);
  return out.sort((a, b) => at99(a) - at99(b) || a.percent - b.percent || cmpStr(a.name, b.name));
}

/* ---------- Maximum melee hit ---------- */

interface SectionedRow {
  section: string;
  /** The first cell as text, link labels only. */
  name: string;
  page: string | null;
  value: string;
}

/** Rows of a two-column table that has full-width section headers. */
function sectionedRows(wikitext: string, header: RegExp): SectionedRow[] {
  const table = [...wikitext.matchAll(/^\{\|[^\n]*\n([\s\S]*?)\n\|\}/gm)].find((t) =>
    header.test(t[1]!),
  )?.[1];
  if (!table) throw new Error(`${MAX_HIT_PAGE}: no table with ${header}`);
  const out: SectionedRow[] = [];
  let section = '';
  for (const chunk of table.split(/^\|-.*$/m)) {
    const head = /^!\s*colspan="2"\s*\|(.*)$/m.exec(chunk);
    if (head) {
      section = plain(head[1]!);
      continue;
    }
    const cells = [...chunk.matchAll(/^\|(.*)$/gm)].map((c) => c[1]!);
    if (cells.length === 0) continue;
    if (cells.length !== 2 || !section)
      throw new Error(`${MAX_HIT_PAGE}: cannot read the row "${chunk.trim().slice(0, 80)}"`);
    out.push({
      section,
      name: plain(cells[0]!),
      page: /\[\[([^\]|#]+)/.exec(cells[0]!)?.[1] ?? null,
      value: cells[1]!.trim(),
    });
  }
  return out;
}

export interface ParsedMaxHit {
  damageCap: number;
  voidPercent: number;
  potions: { name: string; flat: number; percent: number }[];
  battleaxe: StrengthMaxHitSnapshot['battleaxe'];
  prayers: { name: string; percent: number; minimumBoost: number }[];
  styles: StrengthStyleRow[];
  effects: StrengthEffectRow[];
  variableEffects: string[];
}

const decimal = (value: string, where: string) => {
  const m = /^(\d(?:\.\d+)?)/.exec(value);
  if (!m) throw new Error(`${MAX_HIT_PAGE}: no multiplier in "${value}" for ${where}`);
  return toPercent(m[1]!);
};
const footnote = (wikitext: string, name: string) =>
  new RegExp(`\\{\\{efn\\|([^{}|]+)\\|name="${name}"\\}\\}`, 'i').exec(wikitext)?.[1] ?? '';

/** 1.375 -> 1375/1000, reduced, so the floor is exact. */
export function toFraction(value: string): { numerator: number; denominator: number } {
  const places = value.split('.')[1]?.length ?? 0;
  const denominator = 10 ** places;
  const numerator = Math.round(Number(value) * denominator);
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const d = gcd(numerator, denominator);
  return { numerator: numerator / d, denominator: denominator / d };
}

export function parseMaxHit(wikitext: string): ParsedMaxHit {
  const cap = /All damage players can deal is capped at (\d+)/.exec(wikitext);
  if (!cap) throw new Error(`${MAX_HIT_PAGE}: no damage cap`);

  const step1 = sectionedRows(wikitext, /^!Condition$/m);
  const inSection = (re: RegExp) => step1.filter((r) => re.test(r.section));
  const potions: ParsedMaxHit['potions'] = [];
  let battleaxe: ParsedMaxHit['battleaxe'] | null = null;
  for (const r of inSection(/^Potion/)) {
    const simple =
      /^<math>\\lfloor \\text\{Strength Level\} \\times (\d+)% \\rfloor \+ (\d+)<\/math>$/.exec(
        r.value,
      );
    if (simple) potions.push({ name: r.name, flat: Number(simple[2]), percent: Number(simple[1]) });
    else if (r.page === 'Dragon battleaxe') {
      const drains = [...r.value.matchAll(/\\lfloor \\text\{(\w+)\} \\times (\d+)% \\rfloor/g)];
      const tail = /\) \\times (\d+)% \\big\\rfloor \+ (\d+)/.exec(r.value);
      const percents = new Set(drains.map((d) => Number(d[2])));
      if (drains.length !== 4 || percents.size !== 1 || !tail)
        throw new Error(`${MAX_HIT_PAGE}: the Dragon battleaxe formula has changed`);
      battleaxe = {
        flat: Number(tail[2]),
        drainPercent: [...percents][0]!,
        sharePercent: Number(tail[1]),
        drainSkills: drains.map(
          (d) => d[1]!.toLowerCase() as ParsedMaxHit['battleaxe']['drainSkills'][number],
        ),
      };
    } else throw new Error(`${MAX_HIT_PAGE}: cannot read the boost of ${r.name}`);
  }
  if (!battleaxe) throw new Error(`${MAX_HIT_PAGE}: no Dragon battleaxe row`);

  const burst = /at least (\d+)/.exec(footnote(wikitext, 'burst'))?.[1];
  if (!burst) throw new Error(`${MAX_HIT_PAGE}: Burst of Strength's minimum is gone`);
  const prayers = inSection(/^Prayer/).map((r) => ({
    name: r.page!,
    percent: decimal(r.value, r.name),
    minimumBoost: /name="burst"/.test(r.value) ? Number(burst) : 0,
  }));
  const voidRows = inSection(/^Void/);
  if (voidRows.length !== 1) throw new Error(`${MAX_HIT_PAGE}: expected one Void row`);
  const styles = inSection(/^Style/).map((r) => {
    if (!/^\d$/.test(r.value)) throw new Error(`${MAX_HIT_PAGE}: style bonus "${r.value}"`);
    return { id: slugify(r.name), name: r.name, bonus: Number(r.value) };
  });

  const effects: StrengthEffectRow[] = [];
  const variableEffects: string[] = [];
  for (const r of sectionedRows(wikitext, /^!Attack\/Effect$/m)) {
    const value = r.value.replace(/\{\{efn[\s\S]*$/i, '').trim();
    // The Slayer helmet and Salve amulet: "1.16 recurring (7/6)".
    const fraction = /\((\d+)\/(\d+)\)$/.exec(value);
    const twice = /^(\d\.\d+) \+ (\d\.\d+)$/.exec(value);
    const number = twice && twice[1] === twice[2] ? twice[1]! : value;
    if (!fraction && !/^\d(?:\.\d+)?$/.test(number)) {
      variableEffects.push(r.name);
      continue;
    }
    effects.push({
      id: slugify(r.name),
      name: r.name,
      kind: /^Special attack/i.test(r.section) ? 'special' : 'passive',
      ...(fraction
        ? { numerator: Number(fraction[1]), denominator: Number(fraction[2]) }
        : toFraction(number)),
      hits: twice ? 2 : 1,
    });
  }
  return {
    damageCap: Number(cap[1]),
    voidPercent: decimal(voidRows[0]!.value, 'Void'),
    potions,
    battleaxe,
    prayers,
    styles,
    effects,
    variableEffects,
  };
}

/* ---------- Prayer ---------- */

/** Level, Strength percentage and membership of every prayer that raises Strength. */
export function parseStrengthPrayers(
  wikitext: string,
): Map<string, { level: number; plus: number; members: boolean }> {
  const out = new Map<string, { level: number; plus: number; members: boolean }>();
  for (const row of wikitext.split(/^\|-.*$/m)) {
    const m =
      /^\s*\|\s*(\d{1,2})\s*\n\|\{\{plinkt\|([^{}|]+)\}\}\n\|([^\n]*)[\s\S]*?\{\{Members\|(Yes|No)\}\}/.exec(
        row,
      );
    const plus = m && /\+(\d+)% \[\[Strength\]\]/.exec(m[3]!);
    if (m && plus)
      out.set(m[2]!, { level: Number(m[1]), plus: Number(plus[1]), members: m[4] === 'Yes' });
  }
  return out;
}

/* ---------- snapshot ---------- */

export function buildMaxHit(
  parsed: ParsedMaxHit,
  boosts: readonly ParsedBoost[],
  prayerTable: ReturnType<typeof parseStrengthPrayers>,
): Omit<StrengthMaxHitSnapshot, 'skill' | 'syncedAt' | 'sources'> {
  // The formula page's potions must be in the fuller table with the same formula.
  for (const p of parsed.potions) {
    const short = p.name.replace(/ potion$/, '');
    const row = boosts.find((b) => b.name === p.name || b.name === short);
    if (!row) throw new Error(`"${p.name}" is not on ${BOOST_PAGE}`);
    if (row.flat !== p.flat || row.percent !== p.percent)
      throw new Error(`"${p.name}" has another formula on ${BOOST_PAGE}`);
  }
  const prayers: StrengthPrayerRow[] = parsed.prayers.map((p) => {
    const row = prayerTable.get(p.name);
    if (!row) throw new Error(`"${p.name}" is not in the table on ${PRAYER_PAGE}`);
    if (100 + row.plus !== p.percent)
      throw new Error(`"${p.name}" is +${row.plus}% on ${PRAYER_PAGE}, not ${p.percent - 100}%`);
    return {
      id: slugify(p.name),
      name: p.name,
      wikiPage: p.name,
      level: row.level,
      percent: p.percent,
      minimumBoost: p.minimumBoost,
      members: row.members,
    };
  });
  const { damageCap, voidPercent, battleaxe, styles, effects, variableEffects } = parsed;
  return {
    damageCap,
    voidPercent,
    boosts: groupBoosts(boosts),
    battleaxe,
    prayers,
    styles,
    effects,
    variableEffects,
  };
}

export function validateMaxHit(s: StrengthMaxHitSnapshot): string[] {
  const errors: string[] = [];
  const least = (what: string, n: number, min: number) => {
    if (n < min) errors.push(`max hit: only ${n} ${what}`);
  };
  least('boosts', s.boosts.length, 8);
  least('prayers', s.prayers.length, 6);
  least('styles', s.styles.length, 3);
  least('effects', s.effects.length, 18);
  if (s.voidPercent !== 110) errors.push(`max hit: Void is ${s.voidPercent}%, expected 110`);
  for (const [kind, rows] of [
    ['boost', s.boosts],
    ['prayer', s.prayers],
    ['style', s.styles],
    ['effect', s.effects],
  ] as const) {
    const seen = new Set<string>();
    for (const r of rows) {
      if (seen.has(r.id)) errors.push(`max hit: duplicate ${kind} id ${r.id}`);
      seen.add(r.id);
      if (!r.name || MARKUP.test(r.name)) errors.push(`max hit: ${kind} name "${r.name}"`);
    }
  }
  for (const p of s.prayers)
    if (p.percent < 101 || p.percent > 150 || p.level < 1 || p.level > 99)
      errors.push(`max hit: ${p.name} is ×${p.percent / 100} at level ${p.level}`);
  for (const e of s.effects) {
    const m = e.numerator / e.denominator;
    if (!(m > 0.5 && m < 2)) errors.push(`max hit: ${e.name} multiplies by ${m}`);
  }
  for (const name of s.variableEffects)
    if (MARKUP.test(name)) errors.push(`max hit: effect name "${name}"`);
  return errors;
}
