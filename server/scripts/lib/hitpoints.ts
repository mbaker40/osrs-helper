/**
 * Pure parsing behind `pnpm sync:hitpoints`: the XP each combat style gives per point of damage,
 * and the ways to heal that are not food, become planner.json and healing.json. Nothing here
 * touches the network.
 *
 * Where each fact comes from:
 * - XP per damage: the sentence under each style on `Combat Options`. Powered staves have theirs on
 *   `Powered staff` and cannons on `Dwarf multicannon`. The default Hitpoints XP is on `Hitpoints`,
 *   and every Combat Options style must agree with it.
 * - Slayer XP per monster hitpoint: the rule on `Slayer`.
 * - Regeneration: the rule on `Hitpoints`, and the table of combinations on `Dream`.
 * - Other ways to heal: the bullets under "Restoration" and "Healing from others" on `Hitpoints`,
 *   and the two tables it includes, `Life leech/Sources` and `Temporary skill boost/Hitpoints`.
 * - Levels and quests needed: what each thing's own page states.
 * Anything already in the Cooking hub's food snapshot is left out.
 */
import type {
  HitpointsHealingKind,
  HitpointsHealingRow,
  HitpointsHealingSnapshot,
  HitpointsPlannerSnapshot,
  HitpointsRegenRate,
  HitpointsStyleRow,
  ItemQty,
  SkillId,
} from '../../src/snapshots/types.js';
import { duplicates, expandScp, expectHeaders, parseGridTables } from './hunter.js';
import {
  parseNumber,
  resolveItem,
  round,
  slugify,
  toSkillId,
  type ItemIndex,
} from './normalize.js';
import { MARKUP, extractFootnotes, pageName, plain, sectionText, unmarked } from './runecraft.js';
import { templateBody } from './wikitext.js';

export const HITPOINTS_PAGE = 'Hitpoints';
export const STYLES_PAGE = 'Combat Options';
export const STAFF_PAGE = 'Powered staff';
export const CANNON_PAGE = 'Dwarf multicannon';
export const SLAYER_PAGE = 'Slayer';
export const DREAM_PAGE = 'Dream';
export const LEECH_PAGE = 'Life leech/Sources';
export const OVERHEAL_PAGE = 'Temporary skill boost/Hitpoints';

function need(wikitext: string, heading: string, where: string): string {
  const section = sectionText(wikitext, heading);
  if (section == null) throw new Error(`${where}: no "${heading}" section`);
  return section;
}

/** First capture of the pattern as a number. Throws when the Wiki no longer says it. */
function stated(text: string, pattern: RegExp, what: string): number {
  const n = parseNumber(pattern.exec(text)?.[1]);
  if (n == null) throw new Error(`The Wiki page no longer states ${what}`);
  return n;
}

/* ---------- planner: XP per damage ---------- */

export function parseHitpointsXpPerDamage(wikitext: string): number {
  return stated(
    need(wikitext, 'Earning experience', HITPOINTS_PAGE),
    /for every point of damage dealt, ([\d.]+) experience points are given to the player's Hitpoints/,
    'the Hitpoints XP per point of damage',
  );
}

/** Slayer XP is "equal to the monster's Hitpoints", times any experience bonus: 1 per hitpoint. */
export function parseSlayerXpPerHitpoint(wikitext: string): number {
  const rule =
    /\[\[experience\]\] is awarded each time the player kills an assigned monster, and is equal to the monster's \[\[Hitpoints\]\] multiplied by its \[\[experience bonus\]\]/;
  if (!rule.test(wikitext)) throw new Error(`${SLAYER_PAGE}: the Slayer XP rule has changed`);
  return 1;
}

/**
 * "for every point of damage a player deals, they gain 2 experience in [[Ranged]], 2 experience
 * in [[Defence]], and 1.33 in [[Hitpoints]]": each number applies to the skills after it, up to
 * the next number, which also reads "1.33 experience each in [[Attack]], [[Strength]], ...".
 */
export function parseXpSentence(text: string, where: string): Map<SkillId, number> {
  const sentence =
    /for (?:every|each) point of damage [^,]*, they gain ([\s\S]*?)(?:\.(?!\d)|, in addition to)/.exec(
      text,
    )?.[1];
  if (!sentence) throw new Error(`${where}: no sentence giving the XP per point of damage`);
  const out = new Map<SkillId, number>();
  let xp: number | null = null;
  for (const m of sentence.matchAll(/(\d+(?:\.\d+)?)|\[\[([^\]|]+)/g)) {
    if (m[1]) {
      xp = Number(m[1]);
      continue;
    }
    const skill = toSkillId(m[2]!);
    if (!skill || xp == null || out.has(skill))
      throw new Error(`${where}: cannot read "${sentence.slice(0, 80)}"`);
    out.set(skill, xp);
  }
  return out;
}

/** Every style on Combat Options, by the two headings it is under. */
const STYLE_SECTIONS: readonly {
  group: HitpointsStyleRow['group'];
  section: string;
  heading: string;
  name: string;
}[] = [
  { group: 'melee', section: 'Melee weapons', heading: 'Accurate', name: 'Accurate' },
  { group: 'melee', section: 'Melee weapons', heading: 'Aggressive', name: 'Aggressive' },
  { group: 'melee', section: 'Melee weapons', heading: 'Defensive', name: 'Defensive' },
  { group: 'melee', section: 'Melee weapons', heading: 'Controlled', name: 'Controlled' },
  { group: 'ranged', section: 'Ranged weapons', heading: 'Accurate', name: 'Accurate' },
  { group: 'ranged', section: 'Ranged weapons', heading: 'Rapid', name: 'Rapid' },
  { group: 'ranged', section: 'Ranged weapons', heading: 'Longrange', name: 'Longrange' },
  { group: 'magic', section: 'Autocast', heading: 'Standard', name: 'Standard casting' },
  { group: 'magic', section: 'Autocast', heading: 'Defensive', name: 'Defensive casting' },
];

export function parseCombatStyles(wikitext: string): HitpointsStyleRow[] {
  return STYLE_SECTIONS.map(({ group, section, heading, name }) => {
    const where = `${STYLES_PAGE}: "${section}" / "${heading}"`;
    const text = need(need(wikitext, section, STYLES_PAGE), heading, where);
    const xp = parseXpSentence(text, where);
    const hitpointsXp = xp.get('hitpoints');
    if (hitpointsXp == null) throw new Error(`${where}: no Hitpoints XP`);
    xp.delete('hitpoints');
    return {
      id: `${group}-${slugify(name)}`,
      name,
      group,
      xpPerDamage: [...xp].map(([skill, n]) => ({ skill, xp: n })),
      hitpointsXp,
      baseSpellXp: /experience from casting the spell/.test(text),
      wikiPage: STYLES_PAGE,
    };
  });
}

/** Powered staves give no base XP, so their Magic XP is all from damage. */
export function parsePoweredStaff(wikitext: string, hitpointsXp: number): HitpointsStyleRow {
  const magic = stated(
    wikitext,
    /The built-in spells give no base experience and grants the player (\d+) \[?\[?Magic\]?\]? \[?\[?experience\]?\]? per damage dealt/,
    "a powered staff's XP per damage",
  );
  return {
    id: 'magic-powered-staff',
    name: 'Powered staff',
    group: 'magic',
    xpPerDamage: [{ skill: 'magic', xp: magic }],
    hitpointsXp,
    baseSpellXp: false,
    wikiPage: STAFF_PAGE,
  };
}

export function parseCannon(wikitext: string): HitpointsStyleRow {
  const text = plain(wikitext);
  const m =
    /Damage with the cannon yields (\d+) Ranged experience per damage rather than the standard \d+, and does not yield any Hitpoints experience/.exec(
      text,
    );
  if (!m) throw new Error(`${CANNON_PAGE}: the cannon's XP rule has changed`);
  return {
    id: 'ranged-cannon',
    name: 'Dwarf multicannon',
    group: 'ranged',
    xpPerDamage: [{ skill: 'ranged', xp: Number(m[1]) }],
    hitpointsXp: 0,
    baseSpellXp: false,
    wikiPage: CANNON_PAGE,
  };
}

const GROUPS = ['melee', 'ranged', 'magic'] as const;

/** The styles in menu order, cannon and powered staff after the others of their group. */
export const orderStyles = (styles: readonly HitpointsStyleRow[]): HitpointsStyleRow[] =>
  GROUPS.flatMap((g) => styles.filter((s) => s.group === g));

export function validatePlanner(s: HitpointsPlannerSnapshot): string[] {
  const errors = duplicates('style', s.styles);
  if (!(s.hitpointsXpPerDamage > 0)) errors.push('no Hitpoints XP per damage');
  for (const style of s.styles) {
    const where = `style ${style.id}`;
    if (style.xpPerDamage.length === 0) errors.push(`${where}: trains nothing`);
    if (style.xpPerDamage.some((x) => !(x.xp > 0 && x.xp <= 4)))
      errors.push(`${where}: XP per damage is not between 0 and 4`);
    if (style.hitpointsXp !== s.hitpointsXpPerDamage && style.id !== 'ranged-cannon')
      errors.push(
        `${where}: ${style.hitpointsXp} Hitpoints XP, the Hitpoints page says ${s.hitpointsXpPerDamage}`,
      );
  }
  for (const skill of ['attack', 'strength', 'defence', 'ranged', 'magic'] as const)
    if (!s.styles.some((x) => x.xpPerDamage.some((p) => p.skill === skill)))
      errors.push(`no style trains ${skill}`);
  return errors;
}

/* ---------- healing: regeneration ---------- */

interface RegenRule {
  base: number;
  rapidExtra: number;
  both: number;
  dream: number;
}

/** The rule under "Regeneration" on the Hitpoints page. */
export function parseRegenRule(wikitext: string): RegenRule {
  const text = plain(need(wikitext, 'Regeneration', HITPOINTS_PAGE));
  for (const [rule, what] of [
    [/Rapid Heal Prayer or the Hitpoints cape double the regeneration rate/, 'Rapid Heal'],
    [/These effects do not stack with each other/, 'that Rapid Heal and the cape do not stack'],
    [/Regen bracelet also doubles the regeneration rate/, 'the regen bracelet'],
  ] as const)
    if (!rule.test(text)) throw new Error(`${HITPOINTS_PAGE}: the rule for ${what} has changed`);
  return {
    base: stated(text, /Players regenerate (\d+) Hitpoint per minute/, 'natural regeneration'),
    rapidExtra: stated(text, /healing an additional (\d+) Hitpoint per minute/, 'Rapid Heal'),
    both: stated(
      text,
      /stack with either of the above effects, resulting in a regeneration rate of (\d+) Hitpoints per minute/,
      'the regen bracelet with Rapid Heal',
    ),
    dream: stated(text, /increase the regeneration rate to (\d+) Hitpoints per minute/, 'Dream'),
  };
}

/** The "Combination with other methods" table on `Dream`: each group starts with Dream itself. */
export function parseDreamRates(wikitext: string): HitpointsRegenRate[] {
  const table = parseGridTables(extractFootnotes(wikitext).text, DREAM_PAGE).find(
    (t) => t.headers[0]?.map(plain).join('|') === 'Effect|Heals',
  );
  if (!table) throw new Error(`${DREAM_PAGE}: no table of combined effects`);
  const rates: HitpointsRegenRate[] = [];
  for (const [effectCell, healsCell] of table.rows as [string, string][]) {
    const effect = plain(effectCell);
    const perMinute = parseNumber(plain(healsCell));
    if (perMinute == null) throw new Error(`${DREAM_PAGE}: no number in "${healsCell}"`);
    if (effect === 'Dream') {
      rates.push({ rapid: false, bracelet: false, dream: true, perMinute });
      continue;
    }
    const group = rates.at(-1);
    if (!group || group.perMinute !== perMinute)
      throw new Error(`${DREAM_PAGE}: "${effect}" is not in a group`);
    if (effect === 'Regen bracelet') group.bracelet = true;
    else if (effect === 'Rapid Heal or Hitpoints cape') group.rapid = true;
    else throw new Error(`${DREAM_PAGE}: unknown effect "${effect}"`);
  }
  return rates;
}

export function buildRegenRates(
  rule: RegenRule,
  dream: readonly HitpointsRegenRate[],
): HitpointsRegenRate[] {
  const alone = dream.find((r) => !r.rapid && !r.bracelet);
  if (alone?.perMinute !== rule.dream)
    throw new Error(`Dream heals ${alone?.perMinute} on its page, ${rule.dream} on Hitpoints`);
  const rate = (rapid: boolean, bracelet: boolean, perMinute: number) => ({
    rapid,
    bracelet,
    dream: false,
    perMinute,
  });
  return [
    rate(false, false, rule.base),
    rate(true, false, rule.base + rule.rapidExtra),
    rate(false, true, rule.base * 2),
    rate(true, true, rule.both),
    ...dream,
  ];
}

export function parseOverhealDecay(wikitext: string): number {
  if (!/decay at a rate of one per minute/.test(need(wikitext, 'Overhealing', HITPOINTS_PAGE)))
    throw new Error(`${HITPOINTS_PAGE}: the overhealing decay rule has changed`);
  return 1;
}

/* ---------- healing: what a page says is needed ---------- */

const UNTIL_CHANGES = /\n==\s*Changes\s*==[\s\S]*$/;
const SKILL_LINK = String.raw`\[?\[?(\w+)\]?\]?`;
const WEAR = String.raw`(?:wield|wear|equip)`;

/** Levels and quest a page states for using the thing. Unstated means empty, not "none". */
export function statedNeeds(wikitext: string): Pick<HitpointsHealingRow, 'skillReqs' | 'quest'> {
  const text = wikitext.replace(UNTIL_CHANGES, '');
  const reqs = new Map<SkillId, number>();
  const add = (name: string, level: string) => {
    const skill = toSkillId(name);
    const n = Number(level);
    if (skill && n >= 1 && n <= 99) reqs.set(skill, n);
  };
  const boxes = { 'Infobox Spell': 'Magic', 'Infobox Prayer': 'Prayer' };
  for (const [box, skill] of Object.entries(boxes)) {
    const level = /^\s*\|\s*level\s*=\s*(\d+)\s*$/m.exec(templateBody(text, box) ?? '')?.[1];
    if (level) add(skill, level);
  }
  const before = new RegExp(
    String.raw`requir(?:es?|ing) (?:level )?(\d+) ${SKILL_LINK} to ${WEAR}`,
    'gi',
  );
  const after = new RegExp(
    String.raw`requires? (?:a )?${SKILL_LINK} level of (\d+) to ${WEAR}`,
    'gi',
  );
  for (const m of text.matchAll(before)) add(m[2]!, m[1]!);
  for (const m of text.matchAll(after)) add(m[1]!, m[2]!);
  const cape = /achieving \[\[Skill mastery\|level 99\]\] in the \[\[(\w+)\]\]/.exec(text);
  if (cape) add(cape[1]!, '99');
  const build = /requires (\d+) \[\[Construction\]\] to upgrade/.exec(text);
  if (build) add('Construction', build[1]!);
  const quest =
    /the quest \[\[([^\]|]+)\]\] must be completed to cast/.exec(text) ??
    /Players must complete \[\[([^\]|]+)\]\] to cast/.exec(text);
  return {
    skillReqs: [...reqs].map(([skill, level]) => ({ skill, level })),
    quest: quest ? pageName(quest[1]!) : '',
  };
}

/* ---------- healing: rows ---------- */

/** A row before its own page has been read. */
export interface ParsedHealing extends Pick<
  HitpointsHealingRow,
  'name' | 'kind' | 'amount' | 'byLevel' | 'detail' | 'quest'
> {
  /** Page the row links to, as the source writes it. */
  page: string;
  /** Items to buy when they are not the page itself. */
  items?: string[];
}

/** Sentences as plain text. Fairy ring codes are written out; level templates become words. */
function sentences(wikitext: string): string[] {
  const text = plain(
    expandScp(unmarked(wikitext)).replace(
      /\{\{\s*Fairycode\s*\|\s*([a-z]{3})\s*\}\}/gi,
      (_m, code: string) => code.toUpperCase(),
    ),
  );
  return text.split(/(?<=[.!])\s+(?=[A-Z])/);
}

const DETAIL_SENTENCES = 2;

/** The amount a bullet gives, in short. Empty when it gives none ("some"). */
export function bulletAmount(text: string): string {
  const current = /(?:(\d+) \+ )?(\d+)% of the (player|caster)'s current Hitpoints/.exec(text);
  if (current) {
    const whose = current[3] === 'caster' ? "the caster's " : '';
    return `${current[1] ? `${current[1]} + ` : ''}${current[2]}% of ${whose}current Hitpoints`;
  }
  const max = /by (\d+)% of their maximum/.exec(text);
  if (max) return `${max[1]}% of maximum Hitpoints`;
  const fixed = /Hitpoints by (\d+)(?![\d%])/.exec(text);
  if (fixed) return fixed[1]!;
  const share = /current Hitpoints by (\d+)% and heals/.exec(text);
  if (share) return `${share[1]}% of the caster's current Hitpoints`;
  return /completely heals|restores? all of (?:a|the) player's Hitpoints/.test(text) ? 'All' : '';
}

interface BulletSpec {
  /** A page the bullet links to, and no other bullet does. */
  link: string;
  /** Rows to make, with a name for the thing. `skip` says why there are none. */
  rows?: { name: string; page?: string; items?: string[]; clause?: RegExp }[];
  kind?: HitpointsHealingKind;
  skip?: string;
}

const IN_COOKING = "food is in the Cooking hub's tab";

/**
 * The bullets under "Restoration" and "Healing from others". Their sentences name places and
 * people in many ways, so the names are written here; every figure is read from the text. A
 * bullet that is not listed, or a listed one that has gone, fails the sync.
 */
export const BULLETS: readonly BulletSpec[] = [
  { link: 'Food', skip: IN_COOKING },
  { link: 'Saradomin brew', skip: IN_COOKING },
  {
    link: 'Edgeville Monastery',
    kind: 'place',
    rows: [
      { name: 'Edgeville Monastery monks', page: 'Edgeville Monastery' },
      { name: 'Abbot Langley', page: 'Abbot Langley', clause: /which heals .*$/ },
    ],
  },
  { link: 'Nelta of Ralos', kind: 'place', rows: [{ name: 'Nelta and Cuali of Ralos' }] },
  { link: 'Litlihui, Teoki of Ralos', kind: 'place', rows: [{ name: 'Litlihui, Teoki of Ralos' }] },
  { link: "Emir's Arena", kind: 'place', rows: [{ name: "Emir's Arena nurses" }] },
  { link: 'Elidinis Statuette', kind: 'place', rows: [{ name: 'Elidinis Statuette' }] },
  {
    link: 'ornate rejuvenation pool',
    kind: 'place',
    rows: [
      { name: 'Ornate rejuvenation pool', page: 'Ornate rejuvenation pool' },
      { name: 'Pool of Refreshment', page: 'Pool of Refreshment' },
    ],
  },
  { link: 'Free-for-all portal', kind: 'place', rows: [{ name: 'Free-for-all portal' }] },
  { link: 'The Gauntlet', kind: 'place', rows: [{ name: 'The Gauntlet lobby' }] },
  { link: 'Fairy Nuff', kind: 'place', rows: [{ name: 'Fairy Nuff' }] },
  {
    link: 'Phoenix necklace',
    kind: 'item',
    rows: [{ name: 'Phoenix necklace', items: ['Phoenix necklace'] }],
  },
  { link: 'Ring of life', skip: 'it teleports you out but does not heal' },
  { link: 'Heal Other', kind: 'others', rows: [{ name: 'Heal Other' }] },
  { link: 'Heal Group', kind: 'others', rows: [{ name: 'Heal Group' }] },
  {
    link: 'Snowy knight',
    kind: 'others',
    rows: [{ name: 'Snowy knight', items: ['Snowy knight'] }],
  },
];

const linksIn = (wikitext: string) =>
  [...wikitext.matchAll(/\[\[([^\]|#]+)/g)].map((m) => pageName(m[1]!));

export function parseBulletRows(wikitext: string): ParsedHealing[] {
  const bullets = ['Restoration', 'Healing from others'].flatMap((heading) =>
    [...need(wikitext, heading, HITPOINTS_PAGE).matchAll(/^\*(?!\*)\s*(.+)$/gm)].map((m) => m[1]!),
  );
  const used = new Set<BulletSpec>();
  const rows = bullets.flatMap((bullet): ParsedHealing[] => {
    const links = linksIn(bullet);
    const matches = BULLETS.filter((b) => links.includes(pageName(b.link)));
    // A bullet's first listed link is its subject: the statuette's also mentions a diary.
    const spec = links.map((l) => matches.find((b) => pageName(b.link) === l)).find(Boolean);
    const where = `${HITPOINTS_PAGE}: "${plain(bullet).slice(0, 60)}"`;
    if (!spec) throw new Error(`${where}: a way to heal this sync does not know`);
    if (used.has(spec)) throw new Error(`${where}: second bullet about ${spec.link}`);
    used.add(spec);
    if (!spec.rows || !spec.kind) return [];
    const kind = spec.kind;
    const text = sentences(bullet);
    const quest = /can only be used after \[\[([^\]|]+)\]\] is complete/.exec(bullet)?.[1];
    return spec.rows.map(({ name, page, items, clause }) => ({
      name,
      kind,
      amount: bulletAmount(clause ? (clause.exec(text.join(' '))?.[0] ?? '') : text.join(' ')),
      byLevel: null,
      detail: text.slice(0, DETAIL_SENTENCES).join(' '),
      quest: quest ? pageName(quest) : '',
      page: page ?? pageName(spec.link),
      ...(items && { items }),
    }));
  });
  const gone = BULLETS.filter((b) => !used.has(b));
  if (gone.length)
    throw new Error(`${HITPOINTS_PAGE}: no bullet about ${gone.map((b) => b.link).join(', ')}`);
  return rows;
}

/** Rapid Heal, the cape, the bracelet and Dream, with the Hitpoints page's sentence on each. */
export function buildRegenRows(
  wikitext: string,
  rates: readonly HitpointsRegenRate[],
): ParsedHealing[] {
  const text = need(wikitext, 'Regeneration', HITPOINTS_PAGE);
  return (
    [
      { page: 'Rapid Heal', effect: 'rapid' },
      { page: 'Hitpoints cape', effect: 'rapid' },
      { page: 'Regen bracelet', effect: 'bracelet' },
      { page: 'Dream', effect: 'dream' },
    ] as const
  ).map(({ page, effect }) => {
    const line = text.split('\n').find((l) => linksIn(l).includes(page));
    const only = rates.find(
      (r) =>
        r.rapid === (effect === 'rapid') &&
        r.bracelet === (effect === 'bracelet') &&
        r.dream === (effect === 'dream'),
    );
    if (!line || !only) throw new Error(`${HITPOINTS_PAGE}: no regeneration line about ${page}`);
    return {
      name: page,
      kind: 'regeneration' as const,
      amount: `${only.perMinute} a minute`,
      byLevel: null,
      detail: sentences(line.replace(/^\*+/, '')).join(' '),
      quest: '',
      page,
    };
  });
}

/** `{{plinkt|Blood Rush}}`, `{{plinkp|Nectar (4)}}` or `[[Abidor Crank]]`: the page and its name. */
function tableLink(cells: readonly string[], where: string): string {
  // Some rows have the picture in one cell and a link in the next; the link names the page.
  for (const cell of [...cells].reverse()) {
    const link =
      /^\[\[([^\]|#]+)/.exec(cell.trim()) ?? /^\{\{\s*plinkt\s*\|([^|{}]+)/i.exec(cell.trim());
    if (link) return pageName(link[1]!);
  }
  throw new Error(`${where}: no link in "${cells.join(' ').slice(0, 60)}"`);
}

const onlyTable = (wikitext: string, where: string) => {
  const tables = parseGridTables(extractFootnotes(wikitext).text, where);
  if (tables.length !== 1) throw new Error(`${where}: ${tables.length} tables, expected one`);
  return tables[0]!;
};

/** The life leech table. A row whose effect needs the "full ... set" becomes one row for the set. */
export function parseLeech(wikitext: string): ParsedHealing[] {
  const { headers, rows } = onlyTable(wikitext, LEECH_PAGE);
  expectHeaders(headers[0] ?? [], ['Item', 'Name', 'Type', 'Leech %', 'Method'], LEECH_PAGE);
  const out: ParsedHealing[] = [];
  const sets = new Map<string, ParsedHealing>();
  rows.forEach((cells, i) => {
    const where = `${LEECH_PAGE}: row ${i + 1}`;
    const page = tableLink(cells.slice(0, 2), where);
    const [type, percent, method] = [plain(cells[2]!), plain(cells[3]!), cells[4]!];
    if (!/^~?[\d.]+%$/.test(percent) || !/^(Passive|Special)$/.test(type))
      throw new Error(`${where}: cannot read "${type}" and "${percent}"`);
    const row: ParsedHealing = {
      name: page,
      kind: 'leech',
      amount: `${percent} of damage, ${type === 'Special' ? 'special attack' : 'passive'}`,
      byLevel: null,
      detail: plain(method),
      quest: '',
      page,
    };
    const set = /full (\w+)'s set/.exec(row.detail)?.[1];
    if (!set || !page.startsWith(set)) {
      out.push(row);
      return;
    }
    const known = sets.get(set);
    if (known) known.items!.push(page);
    else {
      const whole = {
        ...row,
        name: `${set}'s set`,
        page: `${set} the Infested's equipment`,
        items: [page],
      };
      sets.set(set, whole);
      out.push(whole);
    }
  });
  return out;
}

/**
 * "2 + floor(StaticLevel * 0.25)" after the Hitpoints icon, or "by floor(StaticLevel * 0.1)".
 * Null when there is none, or when it does not give the top of the table's own range at 99.
 */
export function boostFormula(info: string, top: number): HitpointsHealingRow['byLevel'] {
  const m =
    /Hitpoints (\d+) \+ floor\(StaticLevel \* ([\d.]+)\)/.exec(info) ??
    /by ()floor\(StaticLevel \* ([\d.]+)\)/.exec(info);
  if (!m) return null;
  const formula = { flat: Number(m[1] || 0), percent: round(Number(m[2]) * 100) };
  return boostAt(formula, 99) === top ? formula : null;
}

const boostAt = (f: { flat: number; percent: number }, level: number) =>
  f.flat + Math.floor((level * f.percent) / 100);

/**
 * The "Other info" cell in words. Its lines for other skills are an icon and a formula, so skills
 * with the same formula share one line; the Hitpoints formula is left to `boostFormula`.
 */
export function overhealDetail(cell: string): string {
  const formulas = new Map<string, string[]>();
  const prose: string[] = [];
  for (const line of cell.split(/<br\s*\/?>/i)) {
    const stat = /^\s*\{\{\s*SCP\s*\|\s*(\w+)[^{}]*\}\}\s*(.+)$/i.exec(line);
    if (!stat) {
      const text = plain(expandScp(line));
      if (text) prose.push(/[.!]$/.test(text) ? text : `${text}.`);
    } else if (stat[1] !== 'Hitpoints') {
      const formula = plain(stat[2]!).replaceAll(' * ', ' × ');
      formulas.set(formula, [...(formulas.get(formula) ?? []), stat[1]!]);
    }
  }
  return [...[...formulas].map(([f, skills]) => `${skills.join(', ')}: ${f}.`), ...prose].join(' ');
}

/** The table of Hitpoints boosts: what can take the player above the maximum. */
export function parseOverheal(wikitext: string): ParsedHealing[] {
  const { headers, rows } = onlyTable(wikitext, OVERHEAL_PAGE);
  expectHeaders(
    headers[0] ?? [],
    ['Boost', 'Boost', 'Level increase', 'Visibility', 'Other info'],
    OVERHEAL_PAGE,
  );
  return rows.map((cells, i) => {
    const where = `${OVERHEAL_PAGE}: row ${i + 1}`;
    const page = tableLink(cells.slice(0, 2), where);
    const boost = /^(?:(\d+|\?)-)?(\d+)$/.exec(plain(cells[2]!));
    if (!boost) throw new Error(`${where}: cannot read the boost "${cells[2]}"`);
    const [low, top] = [boost[1], Number(boost[2])];
    const info = plain(expandScp(cells[4]!));
    return {
      name: page,
      kind: 'overheal' as const,
      amount: low == null ? `+${top}` : low === '?' ? `Up to +${top}` : `+${low} to +${top}`,
      byLevel: low == null ? { flat: top, percent: 0 } : boostFormula(info, top),
      detail: overhealDetail(cells[4]!),
      quest: /Requires completion of ([^.]+)\./.exec(info)?.[1] ?? '',
      page,
    };
  });
}

/** How the Grand Exchange names the form it trades, when that is not the page's own name. */
const TRADED_FORMS = ['', ' (uncharged)', ' (empty)', ' (full)', ' (item)'];

function tradedName(name: string, items: ItemIndex): string {
  return TRADED_FORMS.map((form) => `${name}${form}`).find((n) => items.has(n)) ?? name;
}

/**
 * Joins each row to its page. `pages` is keyed by the title asked for; `title` is the canonical
 * one. A row whose page has an item infobox is something to buy.
 */
export function buildHealing(
  parsed: readonly ParsedHealing[],
  pages: ReadonlyMap<string, { title: string; text: string }>,
  items: ItemIndex,
): HitpointsHealingRow[] {
  return parsed.map((row) => {
    const page = pages.get(row.page);
    if (!page) throw new Error(`"${row.page}" not found`);
    const needs = statedNeeds(page.text);
    const buys = row.items ?? (templateBody(page.text, 'Infobox Item') == null ? [] : [row.name]);
    return {
      id: `${row.kind}-${slugify(row.name)}`,
      name: row.name,
      kind: row.kind,
      amount: row.amount,
      byLevel: row.byLevel,
      detail: row.detail,
      skillReqs: needs.skillReqs,
      quest: row.quest || needs.quest,
      items: buys.map((name): ItemQty => resolveItem(items, tradedName(name, items), 1)),
      wikiPage: page.title,
    };
  });
}

const LEAST: Readonly<Record<HitpointsHealingKind, number>> = {
  regeneration: 4,
  place: 8,
  item: 1,
  others: 3,
  leech: 8,
  overheal: 6,
};

export function validateHealing(s: HitpointsHealingSnapshot): string[] {
  const errors = duplicates('healing row', s.rows);
  if (s.regenRates.length !== 8) errors.push(`${s.regenRates.length} regeneration rates, not 8`);
  if (new Set(s.regenRates.map((r) => `${r.rapid}${r.bracelet}${r.dream}`)).size !== 8)
    errors.push('two regeneration rates for the same effects');
  for (const [kind, least] of Object.entries(LEAST)) {
    const n = s.rows.filter((r) => r.kind === kind).length;
    if (n < least) errors.push(`only ${n} rows of kind ${kind}, expected ${least}+`);
  }
  for (const r of s.rows) {
    const where = `healing row ${r.id}`;
    if (!r.detail) errors.push(`${where}: no detail`);
    if (MARKUP.test(`${r.name}${r.amount}${r.detail}${r.quest}`))
      errors.push(`${where}: unparsed wiki markup`);
  }
  return errors;
}
