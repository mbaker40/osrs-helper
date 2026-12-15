/**
 * Compares the hand-maintained fallback data with the live OSRS Wiki and prices API.
 * Run `pnpm check-data` after a game update (add --verbose to list every wiki recipe).
 * Exits non-zero when something differs, so it can run in CI.
 */
import { FACILITIES, PARTS, type BoatType, type Mat } from '../src/skills/sailing/data/parts.js';
import {
  matchFacilities,
  matchRecipes,
  expandMaterial,
} from '../src/skills/sailing/logic/wikiFacts.js';
import { PricesSource } from '../src/sources/prices.js';
import { WikiSource } from '../src/skills/sailing/wiki.js';

let problems = 0;
const warn = (msg: string) => {
  problems++;
  console.log(`  ✗ ${msg}`);
};
const matStr = (ms: Mat[]) =>
  ms
    .map((x) => `${x.quantity} ${x.item}`)
    .sort()
    .join(', ');
const BOAT_MIN: Record<BoatType, number> = { raft: 1, skiff: 15, sloop: 50 };

console.log('Comparing boat parts and facilities with the OSRS Wiki recipe data…');
const recipes = await new WikiSource().sailingRecipes();
if (!recipes.length) {
  warn('No Sailing recipes came back from the wiki (unreachable, or the bucket query changed).');
} else {
  console.log(`  ${recipes.length} Sailing recipes found.`);
  const parts = matchRecipes(recipes);
  for (const { part, tier, boat, recipe } of parts) {
    const def = PARTS[part]!;
    const t = def.tiers[tier]!;
    const b = (boat ?? 'skiff') as BoatType;
    const ourSailing = Math.max(t.sailing, boat ? BOAT_MIN[b] : 1);
    const name = `${t.name} ${def.label.toLowerCase()}${boat ? ` (${boat})` : ''}`;
    if (recipe.sailingLevel !== ourSailing)
      warn(`${name}: Sailing ${ourSailing} here, ${recipe.sailingLevel} on the wiki`);
    if (recipe.constructionLevel != null && recipe.constructionLevel !== t.construction)
      warn(`${name}: Construction ${t.construction} here, ${recipe.constructionLevel} on the wiki`);
    const ours = matStr(def.materials(tier, b));
    const theirs = matStr(recipe.materials);
    if (ours !== theirs)
      warn(`${name}: materials differ\n      here: ${ours}\n      wiki: ${theirs}`);
  }
  const facs = matchFacilities(recipes);
  for (const { id, recipe } of facs) {
    const f = FACILITIES[id]!;
    if (recipe.sailingLevel !== f.sailing)
      warn(`${f.label}: Sailing ${f.sailing} here, ${recipe.sailingLevel} on the wiki`);
    if (recipe.constructionLevel != null && recipe.constructionLevel !== f.construction)
      warn(
        `${f.label}: Construction ${f.construction} here, ${recipe.constructionLevel} on the wiki`,
      );
    if (matStr(f.materials) !== matStr(recipe.materials))
      warn(
        `${f.label}: materials differ\n      here: ${matStr(f.materials)}\n      wiki: ${matStr(recipe.materials)}`,
      );
  }
  const unmatched = Object.keys(FACILITIES).filter((id) => !facs.some((x) => x.id === id));
  console.log(`  ${parts.length} part recipes and ${facs.length} facilities matched.`);
  if (unmatched.length)
    console.log(`  Facilities with no wiki recipe match: ${unmatched.join(', ')}`);
  if (process.argv.includes('--verbose'))
    for (const r of recipes)
      console.log(
        `    ${r.pageName}${r.boat ? ` [${r.boat}]` : ''}: S${r.sailingLevel ?? '?'} C${r.constructionLevel ?? '?'} :: ${matStr(r.materials)}`,
      );
}

console.log('Checking that shopping-list items exist on the Grand Exchange…');
const known = await new PricesSource().knownNames().catch(() => null);
if (!known) {
  warn('The prices API could not be reached.');
} else {
  const names = new Set<string>();
  const add = (ms: Mat[]) => ms.flatMap(expandMaterial).forEach((x) => names.add(x.item));
  for (const p of Object.values(PARTS))
    p.tiers.forEach((_, i) =>
      (['raft', 'skiff', 'sloop'] as const).forEach((b) => add(p.materials(i, b))),
    );
  for (const f of Object.values(FACILITIES)) add(f.materials);
  for (const r of recipes) add(r.materials);
  const missing = [...names].filter((n) => !known.has(n.toLowerCase())).sort();
  // Untradeable items are expected here; they just show without a price.
  if (missing.length) console.log(`  No GE price (untradeable or misnamed): ${missing.join(', ')}`);
}

console.log(problems ? `\n${problems} thing(s) to review.` : '\nEverything matches.');
process.exit(problems ? 1 : 0);
