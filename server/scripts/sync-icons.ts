/**
 * pnpm sync:icons [--force]
 * Downloads the 24 skill icons from the OSRS Wiki into client/public/icons/skills/<id>.png.
 * Existing files are kept unless --force is given. Exits non-zero if any icon fails.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKILL_IDS } from '../src/snapshots/types.js';
import { skillWikiName } from './lib/normalize.js';
import { WIKI_BASE, fetchBytes } from './lib/wiki.js';

const OUT_DIR = fileURLToPath(new URL('../../client/public/icons/skills/', import.meta.url));
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const force = process.argv.includes('--force');

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });
  let downloaded = 0;
  let kept = 0;
  const failed: string[] = [];
  for (const skill of SKILL_IDS) {
    const path = join(OUT_DIR, `${skill}.png`);
    if (!force && existsSync(path)) {
      kept++;
      continue;
    }
    try {
      const bytes = await fetchBytes(`${WIKI_BASE}/images/${skillWikiName(skill)}_icon.png`);
      if (!PNG_MAGIC.every((b, i) => bytes[i] === b)) throw new Error('response is not a PNG');
      writeFileSync(path, bytes);
      downloaded++;
    } catch (err) {
      failed.push(`${skill} (${(err as Error).message})`);
    }
  }
  console.log(`icons: ${downloaded} downloaded, ${kept} already present, ${failed.length} failed`);
  if (failed.length) throw new Error(`Failed icons: ${failed.join(', ')}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
