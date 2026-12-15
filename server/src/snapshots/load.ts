/**
 * Typed, cached readers for the committed JSON snapshots under server/data/. Files are read
 * once per process; restart the server after running a sync. Missing per-skill files are null,
 * missing shared files are empty snapshots.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  SKILL_IDS,
  type ActionsSnapshot,
  type DefenceArmourSnapshot,
  type DefenceMilestonesSnapshot,
  type DiariesSnapshot,
  type GuideSnapshot,
  type HubConfig,
  type MethodsSnapshot,
  type MoneyMakersSnapshot,
  type QuestsSnapshot,
  type SkillId,
} from './types.js';

const DATA_DIR = new URL('../../data/', import.meta.url);
const cache = new Map<string, unknown>();

function read<T>(relativePath: string): T | null {
  if (cache.has(relativePath)) return cache.get(relativePath) as T | null;
  const path = fileURLToPath(new URL(relativePath, DATA_DIR));
  const value = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : null;
  cache.set(relativePath, value);
  return value;
}

/** Forgets everything read so far (tests, or after a sync in a long-running process). */
export function clearSnapshotCache(): void {
  cache.clear();
}

export function loadActions(skill: SkillId): ActionsSnapshot | null {
  return read<ActionsSnapshot>(`skills/${skill}/actions.json`);
}

export function loadHub(skill: SkillId): HubConfig | null {
  return read<HubConfig>(`skills/${skill}/hub.json`);
}

export function loadGuide(skill: SkillId): GuideSnapshot | null {
  return read<GuideSnapshot>(`skills/${skill}/guide.json`);
}

export function loadMethods(skill: SkillId): MethodsSnapshot | null {
  return read<MethodsSnapshot>(`skills/${skill}/methods.json`);
}

export function loadQuests(): QuestsSnapshot {
  return read<QuestsSnapshot>('shared/quests.json') ?? { syncedAt: '', sources: [], quests: [] };
}

export function loadDiaries(): DiariesSnapshot {
  return read<DiariesSnapshot>('shared/diaries.json') ?? { syncedAt: '', sources: [], tiers: [] };
}

export function loadMoneyMakers(): MoneyMakersSnapshot {
  return (
    read<MoneyMakersSnapshot>('shared/moneymakers.json') ?? {
      syncedAt: '',
      sources: [],
      guides: [],
    }
  );
}

export function loadDefenceArmour(): DefenceArmourSnapshot | null {
  return read<DefenceArmourSnapshot>('skills/defence/armour.json');
}

export function loadDefenceMilestones(): DefenceMilestonesSnapshot | null {
  return read<DefenceMilestonesSnapshot>('skills/defence/milestones.json');
}

export interface SnapshotInfo {
  /** Path under server/data without the extension, e.g. "skills/mining/actions". */
  name: string;
  syncedAt: string;
  rows: number;
}

/**
 * Every synced snapshot present on disk: per-skill actions (in SKILL_IDS order), unique-tab
 * snapshots, then shared.
 */
export function listSnapshots(): SnapshotInfo[] {
  const out: SnapshotInfo[] = [];
  for (const skill of SKILL_IDS) {
    const a = loadActions(skill);
    if (a)
      out.push({ name: `skills/${skill}/actions`, syncedAt: a.syncedAt, rows: a.actions.length });
  }
  const armour = loadDefenceArmour();
  if (armour)
    out.push({
      name: 'skills/defence/armour',
      syncedAt: armour.syncedAt,
      rows: armour.pieces.length,
    });
  const milestones = loadDefenceMilestones();
  if (milestones)
    out.push({
      name: 'skills/defence/milestones',
      syncedAt: milestones.syncedAt,
      rows: milestones.milestones.length,
    });
  const quests = read<QuestsSnapshot>('shared/quests.json');
  if (quests)
    out.push({ name: 'shared/quests', syncedAt: quests.syncedAt, rows: quests.quests.length });
  const diaries = read<DiariesSnapshot>('shared/diaries.json');
  if (diaries)
    out.push({ name: 'shared/diaries', syncedAt: diaries.syncedAt, rows: diaries.tiers.length });
  const money = read<MoneyMakersSnapshot>('shared/moneymakers.json');
  if (money)
    out.push({ name: 'shared/moneymakers', syncedAt: money.syncedAt, rows: money.guides.length });
  return out;
}
