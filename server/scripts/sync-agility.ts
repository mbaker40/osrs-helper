/**
 * pnpm sync:agility
 * Writes the snapshots behind the Agility hub's unique tabs:
 * - server/data/skills/agility/courses.json: the Wiki's course list with its marks per hour.
 * - server/data/skills/agility/shortcuts.json: the Wiki's list of shortcuts.
 * - server/data/skills/agility/sepulchre.json: the Hallowed Sepulchre's reward shop.
 * It also lists the three tabs in hub.json `uniqueTabs`. Everything is fetched and validated
 * first; on any failure nothing is written and the exit code is non-zero.
 */
import { join } from 'node:path';
import type {
  AgilityCoursesSnapshot,
  AgilitySepulchreSnapshot,
  AgilityShortcutsSnapshot,
  HubConfig,
  SnapshotSource,
} from '../src/snapshots/types.js';
import {
  AGILITY_PAGE,
  MARKS_PAGE,
  SEPULCHRE_PAGE,
  SHORTCUTS_PAGE,
  buildCourses,
  buildSepulchre,
  parseCourses,
  parseMarks,
  parseSepulchreShop,
  parseShortcuts,
  validateCourses,
  validateSepulchre,
  validateShortcuts,
} from './lib/agility.js';
import { buildItemIndex } from './lib/normalize.js';
import { DATA_DIR, readJson, writeJsonIfChanged, writeSnapshot } from './lib/snapshot.js';
import { MAPPING_URL, fetchMapping, fetchRawPage, rawPageUrl } from './lib/wiki.js';

const TABS: HubConfig['uniqueTabs'] = [
  { id: 'courses', label: 'Courses' },
  { id: 'shortcuts', label: 'Shortcuts' },
  { id: 'sepulchre', label: 'Sepulchre shop' },
];

async function rawPage(title: string): Promise<string> {
  const text = await fetchRawPage(title);
  if (text == null) throw new Error(`"${title}" not found`);
  return text;
}
const pageSource = (title: string): SnapshotSource => ({ label: title, url: rawPageUrl(title) });

async function main(): Promise<void> {
  const dir = join(DATA_DIR, 'skills', 'agility');
  const hubPath = join(dir, 'hub.json');
  const hub = readJson<HubConfig>(hubPath);
  if (!hub) throw new Error('No agility hub.json: run `pnpm sync:skill agility` first.');

  const parsedCourses = parseCourses(await rawPage(AGILITY_PAGE));
  const marks = parseMarks(await rawPage(MARKS_PAGE));
  const parsedShortcuts = parseShortcuts(await rawPage(SHORTCUTS_PAGE));
  const parsedRewards = parseSepulchreShop(await rawPage(SEPULCHRE_PAGE));
  const items = buildItemIndex(await fetchMapping());

  const now = new Date().toISOString();
  const courses: AgilityCoursesSnapshot = {
    skill: 'agility',
    syncedAt: now,
    sources: [pageSource(AGILITY_PAGE), pageSource(MARKS_PAGE)],
    courses: buildCourses(parsedCourses, marks),
  };
  const shortcuts: AgilityShortcutsSnapshot = {
    skill: 'agility',
    syncedAt: now,
    sources: [pageSource(SHORTCUTS_PAGE)],
    shortcuts: parsedShortcuts,
  };
  const sepulchre: AgilitySepulchreSnapshot = {
    skill: 'agility',
    syncedAt: now,
    sources: [pageSource(SEPULCHRE_PAGE), { label: 'GE item mapping', url: MAPPING_URL }],
    rewards: buildSepulchre(parsedRewards, items),
  };

  const errors = [
    ...validateCourses(courses),
    ...validateShortcuts(shortcuts),
    ...validateSepulchre(sepulchre),
  ];
  if (errors.length) {
    for (const e of errors.slice(0, 20)) console.error(`  ✗ ${e}`);
    throw new Error(`agility: ${errors.length} validation error(s); nothing written`);
  }

  const coursesChanged = writeSnapshot(join(dir, 'courses.json'), courses);
  const shortcutsChanged = writeSnapshot(join(dir, 'shortcuts.json'), shortcuts);
  const sepulchreChanged = writeSnapshot(join(dir, 'sepulchre.json'), sepulchre);
  const known = new Set(hub.uniqueTabs.map((t) => t.id));
  const hubChanged = writeJsonIfChanged(hubPath, {
    ...hub,
    uniqueTabs: [...hub.uniqueTabs, ...TABS.filter((t) => !known.has(t.id))],
  });

  const state = (changed: boolean) => (changed ? 'written' : 'unchanged');
  console.log(
    `agility courses: ${courses.courses.length} rows, ${marks.length} marks rates on ` +
      `${courses.courses.filter((c) => c.marks.length).length} of them, ` +
      `${courses.courses.filter((c) => c.xpPerHourHigh == null).length} without an XP rate, ` +
      `courses.json ${state(coursesChanged)}`,
  );
  console.log(
    `agility shortcuts: ${shortcuts.shortcuts.length} rows ` +
      `(${shortcuts.shortcuts.filter((s) => s.requirements.length > 1).length} with alternative levels, ` +
      `${shortcuts.shortcuts.filter((s) => s.xp == null).length} without XP), ` +
      `shortcuts.json ${state(shortcutsChanged)}`,
  );
  const noId = sepulchre.rewards.filter((r) => r.itemId == null).map((r) => r.name);
  console.log(
    `agility sepulchre: ${sepulchre.rewards.length} rewards, ${noId.length} without a GE id ` +
      `(${noId.join(', ')}), sepulchre.json ${state(sepulchreChanged)}, hub.json ${state(hubChanged)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
