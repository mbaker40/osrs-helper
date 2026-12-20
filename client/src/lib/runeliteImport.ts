/**
 * Reads the JSON copied by the osrs-helper export RuneLite plugin (`runelite-plugin/`) and
 * works out which quest and diary ticks it changes. The shape is `PlayerExport.java`.
 */

export const EXPORT_FORMAT = 'osrs-helper/runelite-export';
export const EXPORT_VERSION = 1;

export type QuestState = 'NOT_STARTED' | 'IN_PROGRESS' | 'FINISHED';

export interface RuneliteExport {
  username: string | null;
  exportedAt: string;
  quests: { name: string; state: QuestState }[];
  diaries: { area: string; tier: string; complete: boolean }[];
}

const QUEST_STATES: readonly string[] = ['NOT_STARTED', 'IN_PROGRESS', 'FINISHED'];
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** Parses and checks an export. Throws an Error with a message fit to show. */
export function parseRuneliteExport(text: string): RuneliteExport {
  let raw: unknown;
  try {
    raw = JSON.parse(text.trim());
  } catch {
    throw new Error(
      'That is not a RuneLite export. Copy it again with the plugin’s Copy export button.',
    );
  }
  if (!isObject(raw) || raw.format !== EXPORT_FORMAT) {
    throw new Error('That is not a RuneLite export from the osrs-helper export plugin.');
  }
  if (raw.version !== EXPORT_VERSION) {
    throw new Error(
      `This export is version ${String(raw.version)}; osrs-helper reads version ${EXPORT_VERSION}. Update osrs-helper or the plugin.`,
    );
  }
  if (!Array.isArray(raw.quests) || !Array.isArray(raw.diaries)) {
    throw new Error('That export is damaged or incomplete.');
  }
  const quests = raw.quests.flatMap((q) =>
    isObject(q) && typeof q.name === 'string' && QUEST_STATES.includes(q.state as string)
      ? [{ name: q.name, state: q.state as QuestState }]
      : [],
  );
  const diaries = raw.diaries.flatMap((d) =>
    isObject(d) &&
    typeof d.area === 'string' &&
    typeof d.tier === 'string' &&
    typeof d.complete === 'boolean'
      ? [{ area: d.area, tier: d.tier, complete: d.complete }]
      : [],
  );
  if (quests.length !== raw.quests.length || diaries.length !== raw.diaries.length) {
    throw new Error('That export is damaged or incomplete.');
  }
  return {
    username: typeof raw.username === 'string' && raw.username ? raw.username : null,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    quests,
    diaries,
  };
}

/**
 * RuneLite names Recipe for Disaster's subquests after who is freed; the Wiki names the pages
 * "Recipe for Disaster/Freeing …". Keys are RuneLite's `Quest.getName()`.
 */
const RUNELITE_ALIASES: Record<string, string> = {
  'Recipe for Disaster - Mountain Dwarf': 'Recipe for Disaster/Freeing the Mountain Dwarf',
  'Recipe for Disaster - Wartface & Bentnoze': 'Recipe for Disaster/Freeing the Goblin generals',
  'Recipe for Disaster - Pirate Pete': 'Recipe for Disaster/Freeing Pirate Pete',
  'Recipe for Disaster - Lumbridge Guide': 'Recipe for Disaster/Freeing the Lumbridge Guide',
  'Recipe for Disaster - Evil Dave': 'Recipe for Disaster/Freeing Evil Dave',
  'Recipe for Disaster - Skrach Uglogwee': 'Recipe for Disaster/Freeing Skrach Uglogwee',
  'Recipe for Disaster - Sir Amik Varze': 'Recipe for Disaster/Freeing Sir Amik Varze',
  'Recipe for Disaster - King Awowogei': 'Recipe for Disaster/Freeing King Awowogei',
  'Recipe for Disaster - Culinaromancer': 'Recipe for Disaster/Defeating the Culinaromancer',
};

/** Compares names ignoring case, punctuation, "(miniquest)" and "/" versus " - ". */
const questKey = (name: string) =>
  name
    .replace(/\s*\(miniquest\)\s*$/i, '')
    .replace(/\//g, ' - ')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const diaryKey = (area: string, tier: string) =>
  `${area.toLowerCase().replace(/[^a-z0-9]/g, '')}|${tier.toLowerCase()}`;

export interface ImportPlan {
  username: string | null;
  exportedAt: string;
  /** Wiki quest name → done, for every quest in the export that osrs-helper knows. */
  quests: Record<string, boolean>;
  /** Diary tier id → complete. */
  diaries: Record<string, boolean>;
  /** Export quest names osrs-helper has no row for; their ticks are left alone. */
  unmatchedQuests: string[];
  unmatchedDiaries: string[];
}

/** Matches an export to osrs-helper's quest names and diary tier ids. */
export function planImport(
  exp: RuneliteExport,
  questNames: readonly string[],
  diaryTiers: readonly { id: string; area: string; tier: string }[],
): ImportPlan {
  const byQuestKey = new Map(questNames.map((n) => [questKey(n), n]));
  const byDiaryKey = new Map(diaryTiers.map((d) => [diaryKey(d.area, d.tier), d.id]));

  const quests: Record<string, boolean> = {};
  const unmatchedQuests: string[] = [];
  for (const q of exp.quests) {
    const name = byQuestKey.get(questKey(RUNELITE_ALIASES[q.name] ?? q.name));
    if (name) quests[name] = q.state === 'FINISHED';
    else unmatchedQuests.push(q.name);
  }

  const diaries: Record<string, boolean> = {};
  const unmatchedDiaries: string[] = [];
  for (const d of exp.diaries) {
    const id = byDiaryKey.get(diaryKey(d.area, d.tier));
    if (id) diaries[id] = d.complete;
    else unmatchedDiaries.push(`${d.tier} ${d.area}`);
  }

  return {
    username: exp.username,
    exportedAt: exp.exportedAt,
    quests,
    diaries,
    unmatchedQuests,
    unmatchedDiaries,
  };
}

export interface ImportResult {
  quests: Record<string, true>;
  diaries: Record<string, true>;
  questsTicked: string[];
  questsUnticked: string[];
  diariesTicked: string[];
  diariesUnticked: string[];
}

function applyTo(current: Record<string, true>, wanted: Record<string, boolean>) {
  const next = { ...current };
  const ticked: string[] = [];
  const unticked: string[] = [];
  for (const [id, done] of Object.entries(wanted)) {
    if (done && !next[id]) {
      next[id] = true;
      ticked.push(id);
    } else if (!done && next[id]) {
      delete next[id];
      unticked.push(id);
    }
  }
  return { next, ticked, unticked };
}

/**
 * The game is the source of truth for everything the export covers: matched quests and tiers
 * are ticked or unticked to match it. Ticks the export doesn't cover are kept.
 */
export function applyImport(
  current: { quests: Record<string, true>; diaries: Record<string, true> },
  plan: ImportPlan,
): ImportResult {
  const q = applyTo(current.quests, plan.quests);
  const d = applyTo(current.diaries, plan.diaries);
  return {
    quests: q.next,
    diaries: d.next,
    questsTicked: q.ticked,
    questsUnticked: q.unticked,
    diariesTicked: d.ticked,
    diariesUnticked: d.unticked,
  };
}
