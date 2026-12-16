/**
 * pnpm validate:editorial [skillId]
 * Checks guide.json and methods.json for one skill, or for every skill that has a hub.
 * Exits non-zero on any error. A hub must have a guide; combat hubs must also have methods.
 * With no skill given, ge/botted-npcs.json (the Bot watch page's researched list) is checked too.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  SKILL_IDS,
  type BottedActivitiesSnapshot,
  type BotMarketHistorySnapshot,
  type BottedNpcsSnapshot,
  type GuideSnapshot,
  type HubConfig,
  type MethodsSnapshot,
  type NpcDropsSnapshot,
  type SkillingSnapshot,
  type SkillId,
} from '../src/snapshots/types.js';
import {
  validateBotMarketHistory,
  validateBottedActivities,
  validateBottedNpcs,
  validateGuide,
  validateMethods,
} from './lib/editorial.js';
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
        (g.tick?.length ? `, tick ${g.tick.length}` : '') +
        (methods ? `, methods ${methods.methods.length})` : ')'),
    );
  }
}

if (!arg) {
  const botted = readJson<BottedNpcsSnapshot>(join(DATA_DIR, 'ge', 'botted-npcs.json'));
  if (botted) {
    const drops = readJson<NpcDropsSnapshot>(join(DATA_DIR, 'shared', 'drops.json'));
    if (!drops) console.warn('ge/botted-npcs.json: no shared/drops.json, NPC names not checked');
    const errors = validateBottedNpcs(botted, new Set(drops?.npcs.map((n) => n.wikiPage)));
    if (errors.length) {
      failed = true;
      console.error(`ge/botted-npcs.json: ${errors.length} problem(s)`);
      for (const e of errors) console.error(`  - ${e}`);
    } else console.log(`ge/botted-npcs.json: ok (${botted.npcs.length} NPCs)`);
  }
  const activities = readJson<BottedActivitiesSnapshot>(
    join(DATA_DIR, 'ge', 'botted-activities.json'),
  );
  if (activities) {
    const sk = readJson<SkillingSnapshot>(join(DATA_DIR, 'shared', 'skilling.json'));
    if (!sk) console.warn('ge/botted-activities.json: no shared/skilling.json, pages not checked');
    const errors = validateBottedActivities(
      activities,
      sk && {
        activities: new Map(sk.activities.map((a) => [a.wikiPage, a.skill])),
        itemIds: new Set(sk.products.map((p) => p.itemId)),
      },
    );
    if (errors.length) {
      failed = true;
      console.error(`ge/botted-activities.json: ${errors.length} problem(s)`);
      for (const e of errors) console.error(`  - ${e}`);
    } else console.log(`ge/botted-activities.json: ok (${activities.activities.length} entries)`);
  }
  const history = readJson<BotMarketHistorySnapshot>(
    join(DATA_DIR, 'ge', 'bot-market-history.json'),
  );
  if (history) {
    const errors = validateBotMarketHistory(history);
    if (errors.length) {
      failed = true;
      console.error(`ge/bot-market-history.json: ${errors.length} problem(s)`);
      for (const e of errors) console.error(`  - ${e}`);
    } else
      console.log(
        `ge/bot-market-history.json: ok (${history.banWaves.length} ban waves, ${history.caseStudies.length} case studies)`,
      );
  }
}
process.exit(failed ? 1 : 0);
