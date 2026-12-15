import { FACILITIES, PARTS, type Mat } from '../data/parts.js';
import type { WikiRecipe } from '../sources/wiki.js';

export interface Fact {
  sailing: number;
  construction: number;
  materials: Mat[];
}

/** Facts from the wiki keyed "part:hull:2:skiff", "part:hook:3:*" or "facility:keg". */
export type FactOverrides = Map<string, Fact>;

export const partKey = (part: string, tier: number, boat: string | null) =>
  `part:${part}:${tier}:${boat ?? '*'}`;
export const facilityKey = (id: string) => `facility:${id}`;

/** The words each part's wiki recipe name contains, e.g. "Teak hull", "Iron salvaging hook". */
const NOUN: Record<string, string> = {
  hull: 'hull',
  helm: 'helm',
  keel: 'keel',
  mast: 'mast',
  hold: 'cargo hold',
  hook: 'salvaging hook',
  cannon: 'cannon',
  net: 'trawling net',
};

/** Wiki page names for single-tier facilities. */
export const FACILITY_PAGES: Record<string, string> = {
  range: 'Range (facility)',
  keg: 'Keg (facility)',
  keg2: 'Keg (facility)',
  inoc: 'Innoculation station',
  salv: 'Salvaging station (facility)',
  attr: 'Ballistic attractor',
  wind: 'Wind catcher',
  tpf: 'Teleportation focus (facility)',
  work: "Bosun's workbench",
  chum: 'Advanced chum station',
  fath: 'Fathom stone',
  ext: 'Crystal extractor',
  gtp: 'Greater teleportation focus (facility)',
  braz: 'Eternal brazier',
  gale: 'Gale catcher',
  spr: 'Chum spreader',
  pearl: 'Fathom pearl',
};

export interface PartMatch {
  part: string;
  tier: number;
  boat: string | null;
  recipe: WikiRecipe;
}

const words = (s: string) => s.toLowerCase().split(/[^a-z]+/);
const usable = (r: WikiRecipe) => r.sailingLevel != null && r.materials.length > 0;

/**
 * Pairs wiki recipes with our part tiers by name and boat, e.g. "Teak hull" [Skiff] with the
 * skiff's teak hull. A tier that matches no usable recipe, or more than one, is left alone.
 */
export function matchRecipes(recipes: WikiRecipe[]): PartMatch[] {
  const out: PartMatch[] = [];
  const good = recipes.filter(usable);
  for (const [part, def] of Object.entries(PARTS)) {
    const noun = NOUN[part]!;
    def.tiers.forEach((t, tier) => {
      const material = t.name.split(/[ ,]/)[0]!.toLowerCase();
      const hits = good.filter((r) => {
        const name = (r.output ?? r.pageName).toLowerCase();
        return name.includes(noun) && words(name)[0] === material;
      });
      for (const boat of [null, 'raft', 'skiff', 'sloop']) {
        const forBoat = hits.filter((r) => r.boat === boat);
        if (forBoat.length === 1) out.push({ part, tier, boat, recipe: forBoat[0]! });
      }
    });
  }
  return out;
}

export function matchFacilities(recipes: WikiRecipe[]): { id: string; recipe: WikiRecipe }[] {
  const good = recipes.filter(usable);
  return Object.entries(FACILITY_PAGES).flatMap(([id, page]) => {
    const hits = good.filter((r) => r.pageName === page);
    return hits.length === 1 ? [{ id, recipe: hits[0]! }] : [];
  });
}

export function factOverrides(recipes: WikiRecipe[]): FactOverrides {
  const map: FactOverrides = new Map();
  const fact = (r: WikiRecipe, fallbackC: number): Fact => ({
    sailing: r.sailingLevel!,
    construction: r.constructionLevel ?? fallbackC,
    materials: r.materials,
  });
  for (const m of matchRecipes(recipes))
    map.set(
      partKey(m.part, m.tier, m.boat),
      fact(m.recipe, PARTS[m.part]!.tiers[m.tier]!.construction),
    );
  for (const { id, recipe } of matchFacilities(recipes))
    map.set(facilityKey(id), fact(recipe, FACILITIES[id]!.construction));
  return map;
}

/* ---------- turning intermediate items into what you buy ---------- */

const WOOD: Record<string, string> = {
  wooden: 'Plank',
  oak: 'Oak plank',
  teak: 'Teak plank',
  mahogany: 'Mahogany plank',
  camphor: 'Camphor plank',
  ironwood: 'Ironwood plank',
  rosewood: 'Rosewood plank',
};
const METAL: Record<string, string> = {
  bronze: 'Bronze bar',
  iron: 'Iron bar',
  steel: 'Steel bar',
  mithril: 'Mithril bar',
  adamant: 'Adamantite bar',
  rune: 'Runite bar',
  dragon: 'Dragon metal sheet',
};

/**
 * Hull parts are made from 5 planks and keel parts from 5 bars; large parts are 5 normal parts.
 * The shopping list shows what you buy, so these are expanded. Unknown items pass through.
 */
export function expandMaterial(m: Mat): Mat[] {
  const hit = /^(large )?(\w+) (hull|keel) parts$/i.exec(m.item);
  if (!hit) return [m];
  const [, large, mat, kind] = hit;
  const raw = (kind!.toLowerCase() === 'hull' ? WOOD : METAL)[mat!.toLowerCase()];
  if (!raw) return [m];
  return [{ item: raw, quantity: m.quantity * 5 * (large ? 5 : 1) }];
}
