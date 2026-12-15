/**
 * Defence's unique tabs. Armour comes from the `pnpm sync:defence` snapshot. Milestones are
 * assembled per request from that snapshot's level tiers, the level-up table's prayers and
 * other gates (milestones.json), and the shared quest and diary snapshots.
 */
import { wikiUrl, type DataSource, type SnapshotLoaders } from '../../hub/hub.js';
import type {
  ArmourPiece,
  DefenceArmourSnapshot,
  DefenceMilestoneRow,
  DiaryTierRow,
  QuestSnapshotRow,
} from '../../snapshots/types.js';

export type ArmourSlotEnum = 'HEAD' | 'BODY' | 'LEGS' | 'FEET' | 'HANDS' | 'SHIELD';
export type ArmourClassEnum = 'MELEE' | 'RANGED' | 'MAGIC';
export type MilestoneKind = 'ARMOUR' | 'PRAYER' | 'QUEST' | 'DIARY' | 'OTHER';

export interface ArmourPieceModel {
  id: string;
  name: string;
  itemId: number | null;
  wikiUrl: string;
  version: string | null;
  slot: ArmourSlotEnum;
  classes: ArmourClassEnum[];
  classFromBonuses: boolean;
  defenceLevel: number;
  levelFromItemPage: boolean;
  members: boolean;
  set: string | null;
  setWikiUrl: string | null;
  requirements: string;
  stab: number;
  slash: number;
  crush: number;
  ranged: number;
  magic: number;
  prayer: number;
}

export interface DefenceArmourModel {
  syncedAt: string | null;
  sources: DataSource[];
  pieces: ArmourPieceModel[];
}

export interface DefenceMilestoneModel {
  id: string;
  level: number;
  kind: MilestoneKind;
  title: string;
  detail: string | null;
  members: boolean;
  /** Wiki page for the milestone, when it has one. */
  url: string | null;
  /** Hub tab that lists what the milestone summarises (`armour`, `quests`). */
  tab: string | null;
}

export interface DefenceHubModel {
  armour: DefenceArmourModel;
  milestones: DefenceMilestoneModel[];
}

const upper = <T extends string>(s: string) => s.toUpperCase() as T;

export const toArmourPiece = (p: ArmourPiece): ArmourPieceModel => ({
  id: p.id,
  name: p.name,
  itemId: p.itemId,
  wikiUrl: wikiUrl(p.name),
  version: p.version,
  slot: upper<ArmourSlotEnum>(p.slot),
  classes: p.classes.map((c) => upper<ArmourClassEnum>(c)),
  classFromBonuses: p.classSource === 'bonuses',
  defenceLevel: p.defenceLevel,
  levelFromItemPage: p.levelSource === 'item-page',
  members: p.members,
  set: p.set,
  setWikiUrl: p.setWikiPage ? wikiUrl(p.setWikiPage) : null,
  requirements: p.requirements,
  stab: p.stab,
  slash: p.slash,
  crush: p.crush,
  ranged: p.ranged,
  magic: p.magic,
  prayer: p.prayer,
});

/** "A, B, C and 4 more": at most `max` names spelled out. */
export function summarise(names: readonly string[], max = 3): string {
  if (names.length <= max) return names.join(', ');
  return `${names.slice(0, max).join(', ')} and ${names.length - max} more`;
}

const KIND_ORDER: Record<MilestoneKind, number> = {
  ARMOUR: 0,
  PRAYER: 1,
  QUEST: 2,
  DIARY: 3,
  OTHER: 4,
};

function byLevel<T>(rows: readonly T[], level: (row: T) => number | undefined): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const row of rows) {
    const l = level(row);
    if (l == null) continue;
    const list = out.get(l);
    if (list) list.push(row);
    else out.set(l, [row]);
  }
  return out;
}

/**
 * One compact row per level for armour, quests and diaries (their own tabs list them in full),
 * plus one row per prayer or other gate. Level 1 armour is not a milestone. Quest requirements
 * that apply only to ironmen are left out.
 */
export function defenceMilestones(
  pieces: readonly ArmourPiece[],
  rows: readonly DefenceMilestoneRow[],
  quests: readonly QuestSnapshotRow[],
  diaries: readonly DiaryTierRow[],
): DefenceMilestoneModel[] {
  const out: DefenceMilestoneModel[] = [];

  for (const [level, list] of byLevel(pieces, (p) =>
    p.defenceLevel > 1 ? p.defenceLevel : undefined,
  )) {
    // Sets first, largest first (so "Rune armour" leads level 40), then single items by name.
    const size = new Map<string, number>();
    for (const p of list) if (p.set) size.set(p.set, (size.get(p.set) ?? 0) + 1);
    const sets = [...size.keys()].sort(
      (a, b) => size.get(b)! - size.get(a)! || (a < b ? -1 : a > b ? 1 : 0),
    );
    const singles = list.filter((p) => !p.set).map((p) => p.name);
    out.push({
      id: `armour-${level}`,
      level,
      kind: 'ARMOUR',
      title: summarise([...sets, ...singles]),
      detail: `${list.length} ${list.length === 1 ? 'piece' : 'pieces'}`,
      members: list.every((p) => p.members),
      url: null,
      tab: 'armour',
    });
  }

  const questLevel = (q: QuestSnapshotRow) =>
    q.skillReqs.find((r) => r.skill === 'defence' && !r.ironmanOnly)?.level;
  for (const [level, list] of byLevel(quests, questLevel)) {
    out.push({
      id: `quests-${level}`,
      level,
      kind: 'QUEST',
      title: summarise(list.map((q) => q.name)),
      detail: null,
      members: list.every((q) => q.members),
      url: list.length === 1 ? wikiUrl(list[0]!.wikiPage) : null,
      tab: 'quests',
    });
  }

  const diaryLevel = (d: DiaryTierRow) => d.skillReqs.find((r) => r.skill === 'defence')?.level;
  for (const [level, list] of byLevel(diaries, diaryLevel)) {
    out.push({
      id: `diaries-${level}`,
      level,
      kind: 'DIARY',
      title: summarise(list.map((d) => `${d.area} ${d.tier}`)),
      detail: null,
      members: true,
      url: list.length === 1 ? wikiUrl(list[0]!.wikiPage) : null,
      tab: 'quests',
    });
  }

  for (const r of rows) {
    out.push({
      id: r.id,
      level: r.level,
      kind: r.kind === 'prayer' ? 'PRAYER' : 'OTHER',
      title: r.title,
      detail: r.detail || null,
      members: r.members,
      url: r.wikiPage ? wikiUrl(r.wikiPage) : null,
      tab: null,
    });
  }

  return out.sort(
    (a, b) =>
      a.level - b.level || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || (a.id < b.id ? -1 : 1),
  );
}

const toArmour = (snapshot: DefenceArmourSnapshot | null): DefenceArmourModel => ({
  syncedAt: snapshot?.syncedAt ?? null,
  sources: snapshot?.sources ?? [],
  pieces: (snapshot?.pieces ?? []).map(toArmourPiece),
});

/** Both tabs. Snapshots that have not been generated yet give empty lists, not an error. */
export async function defenceHub(loaders: SnapshotLoaders): Promise<DefenceHubModel> {
  const [armour, milestones, quests, diaries] = await Promise.all([
    loaders.loadDefenceArmour(),
    loaders.loadDefenceMilestones(),
    loaders.loadQuests(),
    loaders.loadDiaries(),
  ]);
  return {
    armour: toArmour(armour),
    milestones: defenceMilestones(
      armour?.pieces ?? [],
      milestones?.milestones ?? [],
      quests?.quests ?? [],
      diaries?.tiers ?? [],
    ),
  };
}

export const DEFENCE_DATA_INFO = {
  notes: [
    "Defence armour levels come from the Wiki's Defence level-up table, set pieces from each set's page, and bonuses from the Wiki's equipment bonuses data. Where a piece's own page states a different Defence level from its set, the page's level is used and marked.",
  ],
};
