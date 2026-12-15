/**
 * Pure parsing behind `pnpm sync:slayer`: the Slayer Masters' task tables, the Slayer Rewards
 * shop and the reward point table become masters.json, rewards.json and points.json. Nothing
 * here touches the network.
 *
 * Where each fact comes from:
 * - Master levels, quest and block cost: the table on `Slayer Master`; the location and the
 *   block slots: `Slayer Rewards`.
 * - Tasks, weights, amounts and requirements: the "Tasks" table of each master (TASK_PAGES).
 * - Task names: "List of assignments" on `Slayer task`. It also fills in the requirements of a
 *   task whose master only names the reward that unlocks it.
 * - Rewards: the five tables on `Slayer Rewards`.
 * - Points: the table on `Slayer reward point`.
 */
import type {
  SlayerLevelReq,
  SlayerMasterRow,
  SlayerMastersSnapshot,
  SlayerPointMasterRow,
  SlayerPointMilestone,
  SlayerPointsSnapshot,
  SlayerQuestReq,
  SlayerRewardRow,
  SlayerRewardSection,
  SlayerRewardsSnapshot,
  SlayerTaskRow,
} from '../../src/snapshots/types.js';
import { parseRange } from './agility.js';
import { firstLinkTarget, parseNumber, slugify, toSkillId } from './normalize.js';
import {
  extractFootnotes,
  notesIn,
  parseWikiTable,
  plain,
  sectionText,
  unmarked,
  type Footnotes,
  type WikiTable,
} from './runecraft.js';
import { namedParams, templateBodies } from './woodcutting.js';

export const MASTERS_PAGE = 'Slayer Master';
export const REWARDS_PAGE = 'Slayer Rewards';
export const TASK_PAGE = 'Slayer task';
export const POINTS_PAGE = 'Slayer reward point';

/** The page that holds each master's task table. Some are transcluded by two masters. */
export const TASK_PAGES: Readonly<Record<string, string>> = {
  turael: 'Turael/Slayer assignments',
  spria: 'Spria',
  krystilia: 'Krystilia',
  mazchna: 'Mazchna/Slayer assignments',
  vannaka: 'Vannaka',
  chaeldar: 'Chaeldar',
  'konar-quo-maten': 'Konar quo Maten',
  nieve: 'Nieve/Slayer assignments',
  duradel: 'Duradel/Slayer assignments',
  mortimer: 'Mortimer',
};

/* ---------- wikitext ---------- */

const NONE = 'N/A';

/** Removes every `{{Cite...}}` and `{{PlainCite...}}`, nested templates included. */
function dropCites(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    if (!/^\{\{\s*(?:Plain)?Cite/i.test(text.slice(i, i + 14))) {
      out += text[i];
      continue;
    }
    let depth = 0;
    let end = i;
    for (; end < text.length; end++) {
      if (text.startsWith('{{', end)) {
        depth++;
        end++;
      } else if (text.startsWith('}}', end)) {
        depth--;
        end++;
        if (depth === 0) break;
      }
    }
    i = end;
  }
  return out;
}

/**
 * Turns the templates that carry facts into text the shared helpers keep: `{{SCP|Slayer|60}}`
 * -> `<<Slayer 60>>` (in guillemets), `{{+=|weight|7|echo=2}}` -> `7`, `{{NA}}` -> `N/A`.
 */
export function prepare(wikitext: string): string {
  return dropCites(wikitext.replace(/<!--[\s\S]*?-->/g, ''))
    .replace(
      /\{\{\s*SCP\s*\|\s*([^|{}]+?)\s*(?:\|\s*(\d*)\s*)?(?:\|[^{}]*)?\}\}/gi,
      (_m, skill: string, level?: string) => `«${skill}${level ? ` ${level}` : ''}»`,
    )
    .replace(/\{\{\s*\+=\s*\|[^|{}]*\|\s*(\d+)\s*(?:\|[^{}]*)?\}\}/g, '$1')
    .replace(/\{\{\s*#var:[^{}]*\}\}/g, '')
    .replace(/\{\{\s*NA\s*(?:\|[^{}]*)?\}\}/gi, NONE);
}

const text = (cell: string) => plain(unmarked(cell));
const key = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/ies$/, 'y')
    .replace(/s$/, '');

interface FoundTable {
  table: WikiTable;
  notes: Footnotes['notes'];
  /** Index of the first header that matches. Throws when there is none. */
  col(pattern: RegExp): number;
  optional(pattern: RegExp): number | null;
}

/** The first table whose header row matches every pattern. */
function findTable(prepared: string, patterns: readonly RegExp[], where: string): FoundTable {
  const { text: body, notes } = extractFootnotes(prepared);
  for (let at = body.indexOf('{|'); at >= 0; at = body.indexOf('{|', at + 2)) {
    const table = parseWikiTable(body.slice(at));
    const headers = (table?.headers[0] ?? []).map(text);
    if (!table || !patterns.every((p) => headers.some((h) => p.test(h)))) continue;
    const optional = (p: RegExp) => {
      const i = headers.findIndex((h) => p.test(h));
      return i < 0 ? null : i;
    };
    return {
      table,
      notes,
      optional,
      col(p) {
        const i = optional(p);
        if (i == null) throw new Error(`${where}: no column matching ${p}`);
        return i;
      },
    };
  }
  throw new Error(`${where}: no table with columns ${patterns.join(', ')}`);
}

/* ---------- requirements ---------- */

export interface Requirements {
  slayerLevel: number | null;
  combatLevel: number | null;
  levelReqs: SlayerLevelReq[][];
  questReqs: SlayerQuestReq[];
  /** The reward named in "Unlocked the X ability". */
  unlock: string | null;
}

const emptyReqs = (): Requirements => ({
  slayerLevel: null,
  combatLevel: null,
  levelReqs: [],
  questReqs: [],
  unlock: null,
});

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Reads a requirement cell that `prepare` and `plain` have turned into text. Every word has to
 * be accounted for: text that matches no known form throws.
 */
export function parseRequirements(
  cell: string,
  questNames: readonly string[],
  where: string,
): Requirements {
  const out = emptyReqs();
  let rest = cell.trim();
  if (!rest || /^(none|n\/a)\.?$/i.test(rest)) return out;

  const quest = `(?:${[...questNames]
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join('|')})`;
  const QUEST = new RegExp(
    `^(partial completion of|partially completed?|completion of|completed|complete|started)?\\s*(?:the )?(?:quest )?(${quest}(?: or ${quest})*)(?: quest)?( for access to [A-Z][\\w' ]+)?`,
    'i',
  );
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(rest);
    if (m) rest = rest.slice(m[0].length);
    return m;
  };
  const addLevels = (levels: { skill: string; level: number }[]) => {
    const [first] = levels;
    if (levels.length === 1 && first!.skill === 'Slayer') out.slayerLevel = first!.level;
    else if (levels.length === 1 && first!.skill === 'Combat') out.combatLevel = first!.level;
    else
      out.levelReqs.push(
        levels.map(({ skill, level }) => {
          const id = toSkillId(skill);
          if (!id) throw new Error(`${where}: unknown skill "${skill}"`);
          return { skill: id, level };
        }),
      );
  };

  while (rest) {
    if (take(/^(?:[,;.\s]+|and\b|have\b|at least\b|either\b)/i)) continue;
    if (take(/^to access the Wilderness God Wars Dungeon/i)) continue;
    let m = take(/^«\w+ \d+»(?:\s*or\s*«\w+ \d+»)*/);
    if (m) {
      addLevels(
        [...m[0].matchAll(/«(\w+) (\d+)»/g)].map((l) => ({ skill: l[1]!, level: Number(l[2]) })),
      );
      continue;
    }
    m = take(/^level (\d+) in «(\w+)» or «(\w+)»/i);
    if (m) {
      const level = Number(m[1]);
      addLevels([
        { skill: m[2]!, level },
        { skill: m[3]!, level },
      ]);
      continue;
    }
    m = take(
      /^unlocked (?:the )?(.+?)(?: ability)? via spending \d+ Slayer reward points(?:, as well as various requirements for specific bosses)?/i,
    );
    if (m) {
      out.unlock = m[1]!.trim();
      continue;
    }
    m = take(/^progressed the [^,]*?(Barbarian Training)\b.*$/i);
    if (m) {
      out.questReqs.push({ anyOf: [m[1]!], partial: true });
      continue;
    }
    m = take(QUEST);
    if (m) {
      // "completion of Watchtower for access to Ogre Enclave" opens one more place to do the
      // task; the task is assigned without it.
      if (m[3]) continue;
      const anyOf = m[2]!
        .split(new RegExp(` or (?=${quest})`, 'i'))
        .map((n) => questNames.find((q) => q.toLowerCase() === n.toLowerCase())!);
      out.questReqs.push({ anyOf, partial: /^(partial|started)/i.test(m[1] ?? '') });
      continue;
    }
    throw new Error(`${where}: cannot read requirement "${rest.slice(0, 120)}"`);
  }
  return out;
}

/** Krystilia's requirements are footnotes on the monster's name. */
function footnoteRequirements(
  notes: Footnotes['notes'],
  questNames: readonly string[],
  where: string,
): Requirements {
  const out = emptyReqs();
  for (const note of notes) {
    const wildy = /enabled or disabled for free.*"([^"]+)" unlock/i.exec(note.text);
    if (wildy) {
      out.unlock = wildy[1]!;
      continue;
    }
    const m = /^Only assigned to players (?:if they|who) have\b(.*)$/i.exec(note.text);
    if (!m) {
      if (/only assigned|unlock|require/i.test(note.text))
        throw new Error(`${where}: cannot read footnote "${note.text}"`);
      continue;
    }
    const r = parseRequirements(m[1]!, questNames, where);
    out.slayerLevel = r.slayerLevel ?? out.slayerLevel;
    out.combatLevel = r.combatLevel ?? out.combatLevel;
    out.levelReqs.push(...r.levelReqs);
    out.questReqs.push(...r.questReqs);
    out.unlock = r.unlock ?? out.unlock;
  }
  return out;
}

/* ---------- list of assignments ---------- */

export interface Assignment {
  id: string;
  name: string;
  wikiPage: string;
  reqs: Requirements;
}

/** "List of assignments": the one name, page and requirements for each task. */
export function parseAssignments(
  wikitext: string,
  questNames: readonly string[],
): Map<string, Assignment> {
  const section = sectionText(wikitext, 'List of assignments');
  if (section == null) throw new Error(`${TASK_PAGE}: no "List of assignments"`);
  const { table, col } = findTable(
    prepare(section),
    [/^Task$/, /^Other requirements$/],
    'List of assignments',
  );
  const [taskCol, reqCol] = [col(/^Task$/), col(/^Other requirements$/)];
  const out = new Map<string, Assignment>();
  for (const row of table.rows) {
    const name = text(row[taskCol] ?? '');
    const where = `List of assignments: ${name}`;
    const level = parseNumber(text(row[0] ?? ''));
    if (!name || level == null) throw new Error(`${where}: cannot read the row`);
    const reqs = emptyReqs();
    for (const line of unmarked(row[reqCol] ?? '').split('\n')) {
      const req = plain(line.replace(/^\s*\*+/, '')).replace(/«Quest»\s*/gi, '');
      if (!req) continue;
      // Anything here that is not a level or a quest (an item, a reward's name) is covered by
      // the masters' own tables, which are the source for everything but the fallback below.
      let r: Requirements;
      try {
        r = parseRequirements(req, questNames, where);
      } catch {
        continue;
      }
      reqs.combatLevel = r.combatLevel ?? reqs.combatLevel;
      reqs.levelReqs.push(...r.levelReqs);
      reqs.questReqs.push(...r.questReqs);
    }
    reqs.slayerLevel = level > 1 ? level : null;
    out.set(key(name), {
      id: slugify(name),
      name,
      wikiPage: firstLinkTarget(unmarked(row[taskCol]!)) ?? name,
      reqs,
    });
  }
  return out;
}

/** Names the masters' tables use for a task that the list of assignments calls something else. */
const TASK_ALIASES: Readonly<Record<string, string>> = { [key('Mutated zygomites')]: 'zygomite' };
export const BOSS_TASK = { id: 'bosses', name: 'Bosses', wikiPage: 'Slayer task/Bosses' } as const;
const isBossTask = (name: string) => /\bboss(es)?\b/i.test(name);

/* ---------- task tables ---------- */

/** A task as its master's table states it, before rewards are matched to it. */
export interface ParsedTask extends Omit<
  SlayerTaskRow,
  'unlockedBy' | 'extendedBy' | 'removedBy' | 'raisedBy'
> {
  /** Reward names. */
  unlock: string | null;
  raise: string | null;
  /** Requirements came from the list of assignments. */
  filled: boolean;
}

/** "120-185" and "50"; a footnote marker is dropped, anything else throws. */
function amount(cell: string, where: string): { low: number; high: number } {
  const r = parseRange(text(cell));
  if (!r || r.low < 1) throw new Error(`${where}: cannot read amount "${text(cell)}"`);
  return r;
}

export function parseTasks(
  wikitext: string,
  master: string,
  assignments: ReadonlyMap<string, Assignment>,
  questNames: readonly string[],
): ParsedTask[] {
  const { table, notes, col, optional } = findTable(
    prepare(wikitext),
    [/^Monster$/i, /^Amount$/i, /weight$/i],
    `${master} tasks`,
  );
  const nameCol = col(/^Monster$/i);
  const amountCol = col(/^Amount$/i);
  const weightCol = col(/weight$/i);
  const extendedCol = optional(/^Extended/i);
  const reqCol = optional(/^Unlock requirement$/i);
  const locationCol = optional(/^(Possible locations|Location)$/i);
  // Turael's "Location" column is advice on where to go, not where the task has to be done.
  const bound = master === 'konar-quo-maten' || master === 'krystilia';
  const width = table.headers[0]!.length;

  const out: ParsedTask[] = [];
  let bossLines = 0;
  for (const row of table.rows) {
    const label = text(row[nameCol] ?? '');
    // Krystilia's last task lists one boss a line: only the first line has the shared cells.
    if (bossLines > 0 && row.length < width) {
      bossLines--;
      continue;
    }
    const where = `${master}: ${label}`;
    if (row.length !== width) throw new Error(`${where}: ${row.length} cells, expected ${width}`);
    const boss = isBossTask(label);
    if (boss && master === 'krystilia') bossLines = Number.MAX_SAFE_INTEGER;
    const k = key(label);
    const known = boss ? null : assignments.get(TASK_ALIASES[k] ?? k);
    if (!boss && !known) throw new Error(`${where}: not in the list of assignments`);

    const weight = parseNumber(text(row[weightCol]!));
    if (weight == null || weight <= 0) throw new Error(`${where}: cannot read weight`);
    const { low: amountLow, high: amountHigh } = amount(row[amountCol]!, where);
    const ext = extendedCol == null ? NONE : text(row[extendedCol]!);
    const extended = ext === NONE || ext === '' ? null : amount(row[extendedCol!]!, where);

    let reqs =
      reqCol == null
        ? footnoteRequirements(notesIn(row[nameCol]!, notes), questNames, where)
        : parseRequirements(text(row[reqCol]!), questNames, where);
    const bare =
      reqs.slayerLevel == null &&
      reqs.combatLevel == null &&
      !reqs.levelReqs.length &&
      !reqs.questReqs.length;
    const filled = Boolean(known && reqs.unlock && bare);
    if (filled) reqs = { ...known!.reqs, unlock: reqs.unlock };

    const raised = notesIn(row[weightCol]!, notes)
      .map((n) => /increased from (\d+) to (\d+) by purchasing the (.+?) unlock/i.exec(n.text))
      .find(Boolean);
    if (raised && Number(raised[1]) !== weight)
      throw new Error(`${where}: weight ${weight}, but its footnote says ${raised[1]}`);

    const locations =
      !bound || locationCol == null || boss
        ? []
        : unmarked(row[locationCol]!)
            .split('\n')
            .map((l) => plain(l.replace(/^\s*\*+/, '')))
            .filter(Boolean);
    if (bound && !boss && locations.length === 0) throw new Error(`${where}: no location`);

    out.push({
      id: known?.id ?? BOSS_TASK.id,
      name: known?.name ?? BOSS_TASK.name,
      weight,
      raisedWeight: raised ? Number(raised[2]) : null,
      amountLow,
      amountHigh,
      extendedLow: extended?.low ?? null,
      extendedHigh: extended?.high ?? null,
      slayerLevel: reqs.slayerLevel,
      combatLevel: reqs.combatLevel,
      levelReqs: reqs.levelReqs,
      questReqs: reqs.questReqs,
      locations,
      wikiPage: known?.wikiPage ?? BOSS_TASK.wikiPage,
      unlock: reqs.unlock,
      raise: raised?.[3] ?? null,
      filled,
    });
  }
  const stated = parseNumber(text(table.headers[1]?.[1] ?? ''));
  const total = out.reduce((n, t) => n + t.weight, 0);
  if (stated != null && stated !== total)
    throw new Error(`${master}: weights add up to ${total}, the page says ${stated}`);
  return out;
}

/* ---------- masters ---------- */

export type ParsedMaster = Omit<SlayerMasterRow, 'tasks'>;

/** "[[Turael]]/[[Aya]]" -> id from the first name, both names for display. */
function masterNames(cell: string): { id: string; name: string; wikiPage: string } {
  const page = firstLinkTarget(cell);
  if (!page) throw new Error(`No Slayer Master in "${cell.slice(0, 60)}"`);
  return { id: slugify(page), name: text(cell).replace(/\s*\/\s*/g, '/'), wikiPage: page };
}

export function parseMasters(
  mastersPage: string,
  rewardsPage: string,
  questNames: readonly string[],
): ParsedMaster[] {
  const { table, col } = findTable(
    prepare(mastersPage),
    [/^Slayer Master$/, /^Levels required$/, /^Block cost$/, /^Notes$/],
    MASTERS_PAGE,
  );
  const infobox = namedParams(templateBodies(rewardsPage, 'Infobox Shop')[0] ?? '', REWARDS_PAGE);
  const places = new Map<string, { name: string; location: string }>();
  for (const [k, v] of infobox) {
    const n = /^owner(\d+)$/.exec(k)?.[1];
    if (!n) continue;
    const { id, name } = masterNames(v);
    places.set(id, { name, location: plain(infobox.get(`location${n}`) ?? '') });
  }
  const slots = Number(/maximum limit of (\d+) types of assignments/.exec(rewardsPage)?.[1]);
  if (!slots) throw new Error(`${REWARDS_PAGE}: no maximum number of blocked tasks`);

  return table.rows.map((row) => {
    const { id, wikiPage } = masterNames(unmarked(row[col(/^Slayer Master$/)]!));
    const place = places.get(id);
    if (!place?.location) throw new Error(`${MASTERS_PAGE}: no location for ${id}`);
    const levels = parseRequirements(text(row[col(/^Levels required$/)]!), questNames, id);
    const blockCost = parseNumber(text(row[col(/^Block cost$/)]!));
    if (blockCost == null) throw new Error(`${MASTERS_PAGE}: ${id} has no block cost`);
    const notes = unmarked(row[col(/^Notes$/)] ?? '');
    const questReqs = [...notes.matchAll(/^\*\s*Requires (.+)$/gm)].flatMap(
      (m) =>
        parseRequirements(plain(m[1]!).replace(/\s*\(to gain access.*$/, ''), questNames, id)
          .questReqs,
    );
    const ownSlots = /only (\d+) block slots/.exec(notes)?.[1];
    return {
      id,
      name: place.name,
      location: place.location,
      combatLevel: levels.combatLevel,
      slayerLevel: levels.slayerLevel,
      questReqs,
      ignoresCombatLevel: /Does not take into account the player's combat level/i.test(notes),
      blockCost,
      blockSlots: ownSlots ? Number(ownSlots) : slots,
      wikiPage,
    };
  });
}

/* ---------- rewards ---------- */

const TOGGLES: readonly [RegExp, SlayerRewardRow['toggle']][] = [
  [/^\{\{\s*Yes\s*\|\s*Permanent\s*\}\}$/i, 'permanent'],
  [/^\{\{\s*Yes\s*\}\}$/i, 'free'],
  [/^\{\{\s*No\s*\}\}$/i, 'paid'],
];

export type ParsedReward = Omit<SlayerRewardRow, 'tasks'>;

/** Stands in for a blank line, which the table parser drops. */
const PARAGRAPH = '¶';

/** A cell's first paragraph, without the Wiki's own "Main article" lines and bug notes. */
const firstParagraph = (cell: string) =>
  plain(
    unmarked(cell)
      .replace(/''Main article:[^\n]*?<br\s*\/?>/i, '')
      .split(PARAGRAPH)[0]!,
  );

function rewardTable(page: string, heading: string, section: SlayerRewardSection): ParsedReward[] {
  const body = sectionText(page, heading);
  if (body == null) throw new Error(`${REWARDS_PAGE}: no "${heading}" section`);
  const { table, notes, col, optional } = findTable(
    prepare(body).replace(/\n[ \t]*\n/g, `\n${PARAGRAPH}\n`),
    [/^(Unlock|Action)$/, /^Points cost$/, /^Notes$/],
    `${REWARDS_PAGE}: ${heading}`,
  );
  const nameCol = col(/^(Unlock|Action)$/);
  const toggleCol = optional(/^Toggle$/);
  return table.rows.map((row) => {
    const name = text(row[nameCol] ?? '');
    const where = `${REWARDS_PAGE}: ${name}`;
    const cost = parseRange(text(row[col(/^Points cost$/)] ?? ''));
    if (!name || !cost) throw new Error(`${where}: cannot read the row`);
    const toggleCell = toggleCol == null ? '' : unmarked(row[toggleCol]!).trim();
    const toggle = toggleCol == null ? null : TOGGLES.find(([re]) => re.test(toggleCell))?.[1];
    if (toggle === undefined) throw new Error(`${where}: cannot read toggle "${toggleCell}"`);
    const effectCell = row[col(/^Notes$/)]!;
    const after = notesIn(effectCell, notes).find((n) => /^After completion of/.test(n.text));
    return {
      id: slugify(name),
      section,
      name,
      points: cost.low,
      pointsHigh: cost.high,
      toggle,
      effect: [firstParagraph(effectCell), after?.text].filter(Boolean).join(' '),
    };
  });
}

export function parseRewards(wikitext: string): ParsedReward[] {
  const stock = sectionText(wikitext, 'Buy');
  if (stock == null) throw new Error(`${REWARDS_PAGE}: no "Buy" section`);
  const buy = templateBodies(stock, 'StoreLine').map((body): ParsedReward => {
    const params = namedParams(body, `${REWARDS_PAGE}: Buy`);
    const name = params.get('displayname') || params.get('name') || '';
    const points = parseNumber(params.get('sell') ?? '');
    if (!name || points == null) throw new Error(`${REWARDS_PAGE}: cannot read "${name}"`);
    return {
      id: slugify(params.get('name')!),
      section: 'buy',
      name,
      points,
      pointsHigh: points,
      toggle: null,
      effect: plain(params.get('column2') ?? ''),
    };
  });
  return [
    ...rewardTable(wikitext, 'Unlock', 'unlock'),
    ...rewardTable(wikitext, 'Extend', 'extend'),
    ...buy,
    ...rewardTable(wikitext, 'Tasks', 'tasks'),
    ...rewardTable(wikitext, 'Cosmetics', 'cosmetics'),
  ];
}

/** Joins the masters' tasks to the rewards that unlock, extend, remove or re-weight them. */
export function joinRewards(
  masters: readonly (ParsedMaster & { tasks: ParsedTask[] })[],
  rewards: readonly ParsedReward[],
): { masters: SlayerMasterRow[]; rewards: SlayerRewardRow[] } {
  const byName = new Map(rewards.map((r) => [key(r.name), r]));
  const find = (name: string, where: string) => {
    const r = byName.get(key(name));
    if (!r) throw new Error(`${where}: no reward called "${name}"`);
    return r.id;
  };
  const extendOf = new Map<string, string>();
  for (const r of rewards.filter((x) => x.section === 'extend')) {
    const name = /^Number of (.+?) assigned is increased/.exec(r.effect)?.[1];
    if (!name) throw new Error(`${r.name}: cannot read which task it extends`);
    extendOf.set(key(name), r.id);
  }
  const wyvern = rewards.find((r) =>
    /^Stops you getting Fossil Island Wyvern tasks/.test(r.effect),
  );
  if (!wyvern) throw new Error('No reward that stops Fossil Island Wyvern tasks');

  const outMasters = masters.map((m): SlayerMasterRow => ({
    ...m,
    tasks: m.tasks.map(({ unlock, raise, filled: _filled, ...t }): SlayerTaskRow => {
      const where = `${m.id}: ${t.name}`;
      const extendedBy = t.extendedLow == null ? null : (extendOf.get(key(t.name)) ?? null);
      if (t.extendedLow != null && !extendedBy) throw new Error(`${where}: nothing extends it`);
      return {
        ...t,
        raisedBy: raise ? find(raise, where) : null,
        unlockedBy: unlock ? find(unlock, where) : null,
        extendedBy,
        removedBy: key(t.name) === key('Fossil Island Wyverns') ? wyvern.id : null,
      };
    }),
  }));

  const FIELDS = [
    ['unlock', 'unlockedBy'],
    ['extend', 'extendedBy'],
    ['weight', 'raisedBy'],
    ['remove', 'removedBy'],
  ] as const;
  return {
    masters: outMasters,
    rewards: rewards.map((r) => {
      const tasks: SlayerRewardRow['tasks'] = [];
      for (const [effect, field] of FIELDS)
        for (const m of outMasters)
          for (const t of m.tasks.filter((x) => x[field] === r.id)) {
            const seen = tasks.find((x) => x.taskId === t.id && x.effect === effect);
            if (seen) seen.masters.push(m.id);
            else tasks.push({ taskId: t.id, taskName: t.name, effect, masters: [m.id] });
          }
      return { ...r, tasks };
    }),
  };
}

/* ---------- points ---------- */

const MILESTONES = [10, 50, 100, 250, 1000];

/** "12 (15)" -> the usual points and those with the diary. */
function pointsCell(cell: string, where: string): { base: number; diary: number | null } {
  const m = /^([\d,]+)(?:\s*\(([\d,]+)\))?$/.exec(text(cell));
  if (!m) throw new Error(`${where}: cannot read points "${text(cell)}"`);
  return { base: parseNumber(m[1])!, diary: m[2] ? parseNumber(m[2]) : null };
}

export function parsePoints(
  wikitext: string,
  masters: readonly Pick<SlayerMasterRow, 'id' | 'name' | 'wikiPage'>[],
): Pick<SlayerPointsSnapshot, 'tasksWithoutPoints' | 'milestones' | 'masters'> {
  if (!/points are not awarded for the first four tasks/i.test(wikitext))
    throw new Error(`${POINTS_PAGE}: the rule about the first four tasks has changed`);
  const milestones = MILESTONES.map((every): SlayerPointMilestone => {
    const m = new RegExp(
      `^\\*\\s*(\\d+)x points every ${every.toLocaleString('en-US')}th task`,
      'm',
    ).exec(wikitext);
    if (!m) throw new Error(`${POINTS_PAGE}: no multiplier for every ${every}th task`);
    return { every, multiplier: Number(m[1]) };
  });

  const { table, notes, col } = findTable(
    prepare(wikitext),
    [/^Slayer Master$/, /^Points per task$/, /^Notes$/],
    POINTS_PAGE,
  );
  const rows: SlayerPointMasterRow[] = [];
  for (const row of table.rows) {
    const label = text(row[0]!);
    const note = text(row[col(/^Notes$/)]!);
    const perTask = row[col(/^Points per task$/)]!;
    const range = parseRange(text(perTask));
    const ranged = range && range.high > range.low ? range : null;
    const { base, diary } = ranged ? { base: ranged.low, diary: null } : pointsCell(perTask, label);
    if (!ranged)
      for (const { every, multiplier } of milestones) {
        const c = pointsCell(
          row[col(new RegExp(`^Points per ${every.toLocaleString('en-US')}th$`))]!,
          `${label}, ${every}th`,
        );
        if (c.base !== base * multiplier || c.diary !== (diary == null ? null : diary * multiplier))
          throw new Error(`${label}: the ${every}th task is not ${multiplier} times the points`);
      }
    const diaryNote =
      diary == null
        ? null
        : /Completion of the (\w+) (.+?) Diary increases/.exec(
            notesIn(perTask, notes)[0]?.text ?? '',
          );
    if (diary != null && !diaryNote) throw new Error(`${label}: cannot read which diary`);
    const named = masters.filter((m) =>
      [...row[0]!.matchAll(/\[\[([^\]|]+)/g)].some((l) => l[1] === m.wikiPage),
    );
    if (!named.length) throw new Error(`${POINTS_PAGE}: unknown master "${label}"`);
    for (const m of named)
      rows.push({
        id: m.id,
        name: m.name,
        points: base,
        modifierMax: ranged?.high ?? null,
        diaryPoints: diary,
        diary: diaryNote ? { tier: diaryNote[1]!, area: diaryNote[2]! } : null,
        streak: /do not contribute towards the task completion counter/i.test(note)
          ? 'none'
          : /separate task completion counter/i.test(note)
            ? 'own'
            : 'shared',
      });
  }
  return { tasksWithoutPoints: 4, milestones, masters: rows };
}

/* ---------- validation ---------- */

const duplicates = (ids: readonly string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

export function validateMasters({ masters }: SlayerMastersSnapshot): string[] {
  const errors: string[] = [];
  const expected = Object.keys(TASK_PAGES);
  const ids = masters.map((m) => m.id);
  for (const id of expected) if (!ids.includes(id)) errors.push(`no master "${id}"`);
  for (const id of duplicates(ids)) errors.push(`duplicate master "${id}"`);
  for (const m of masters) {
    if (m.tasks.length < 20) errors.push(`${m.id}: only ${m.tasks.length} tasks`);
    for (const id of duplicates(m.tasks.map((t) => t.id)))
      errors.push(`${m.id}: duplicate task "${id}"`);
    for (const t of m.tasks) {
      const levels = [t.slayerLevel, ...t.levelReqs.flat().map((r) => r.level)];
      if (levels.some((l) => l != null && (l < 1 || l > 99)))
        errors.push(`${m.id}: ${t.name} has a level outside 1-99`);
      if (t.combatLevel != null && (t.combatLevel < 3 || t.combatLevel > 126))
        errors.push(`${m.id}: ${t.name} combat level ${t.combatLevel}`);
      if (t.extendedHigh != null && t.extendedHigh <= t.amountHigh)
        errors.push(`${m.id}: ${t.name} is not longer when extended`);
    }
  }
  return errors;
}

/** Masters named in an unlock's text, by the names the page uses. */
const namedMasters = (effect: string, masters: readonly SlayerMasterRow[]) =>
  masters
    .filter((m) =>
      m.name.split('/').some((n) => new RegExp(`\\b${n.split(' ')[0]}\\b`).test(effect)),
    )
    .map((m) => m.id);

export function validateRewards(
  { rewards }: SlayerRewardsSnapshot,
  { masters }: SlayerMastersSnapshot,
): string[] {
  const errors: string[] = [];
  for (const id of duplicates(rewards.map((r) => r.id))) errors.push(`duplicate reward "${id}"`);
  for (const section of ['unlock', 'extend', 'buy', 'tasks', 'cosmetics'] as const)
    if (!rewards.some((r) => r.section === section)) errors.push(`no rewards under "${section}"`);
  for (const r of rewards) {
    if (!r.effect) errors.push(`${r.name}: no effect`);
    if (r.section === 'extend' && r.tasks.length !== 1)
      errors.push(`${r.name}: extends ${r.tasks.length} tasks`);
    if (/will be able to assign/.test(r.effect)) {
      const said = namedMasters(r.effect, masters).sort().join(', ');
      const has = [...new Set(r.tasks.flatMap((t) => t.masters))].sort().join(', ');
      if (said !== has) errors.push(`${r.name}: page says ${said}; task tables say ${has}`);
    }
  }
  return errors;
}

export function validatePoints(
  { masters }: SlayerPointsSnapshot,
  mastersSnapshot: SlayerMastersSnapshot,
): string[] {
  const ids = masters.map((m) => m.id);
  return [
    ...duplicates(ids).map((id) => `points: duplicate master "${id}"`),
    ...mastersSnapshot.masters
      .filter((m) => !ids.includes(m.id))
      .map((m) => `points: no row for ${m.name}`),
  ];
}
