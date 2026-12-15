/**
 * pnpm validate:editorial [skillId]
 * Checks guide.json and methods.json for one skill, or for every skill that has a hub.
 * Exits non-zero on any error. A hub must have a guide; combat hubs must also have methods.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  SKILL_IDS,
  type GuideSnapshot,
  type HubConfig,
  type MethodsSnapshot,
  type SkillId,
} from '../src/snapshots/types.js';
import { validateGuide, validateMethods } from './lib/editorial.js';
import { DATA_DIR, readJson } from './lib/snapshot.js';

const arg = process.argv[2];
if (arg && !SKILL_IDS.includes(arg as SkillId)) {
  console.error(`Unknown skill "${arg}". Use one of: ${SKILL_IDS.join(', ')}`);
  process.exit(1);
}
const skillsDir = join(DATA_DIR, 'skills');
const skills = (arg ? [arg] : existsSync(skillsDir) ? readdirSync(skillsDir) : []).filter(
  (s): s is SkillId => SKILL_IDS.includes(s as SkillId),
);

let failed = false;
for (const skill of skills.sort()) {
  const dir = join(skillsDir, skill);
  const hub = readJson<HubConfig>(join(dir, 'hub.json'));
  if (!hub) {
    console.error(`${skill}: no hub.json. Run pnpm sync:skill ${skill} first.`);
    failed = true;
    continue;
  }
  const errors: string[] = [];
  const guide = readJson<GuideSnapshot>(join(dir, 'guide.json'));
  if (!guide) errors.push('guide.json is missing');
  else errors.push(...validateGuide(guide, skill).map((e) => `guide.json ${e}`));
  const methods = readJson<MethodsSnapshot>(join(dir, 'methods.json'));
  if (hub.variant === 'combat' && !methods) errors.push('methods.json is missing (combat hub)');
  if (methods) errors.push(...validateMethods(methods, skill).map((e) => `methods.json ${e}`));

  if (errors.length) {
    failed = true;
    console.error(`${skill}: ${errors.length} problem(s)`);
    for (const e of errors) console.error(`  - ${e}`);
  } else {
    const g = guide!.tracks;
    console.log(
      `${skill}: ok (fast ${g.fast.length}, afk ${g.afk.length}, profit ${g.profit.length}` +
        (methods ? `, methods ${methods.methods.length})` : ')'),
    );
  }
}
process.exit(failed ? 1 : 0);
