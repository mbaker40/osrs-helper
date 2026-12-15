import { DATA_INFO } from './data/meta.js';
import type { Resolvers } from './__generated__/resolvers-types.js';
import { breakpoints, buildPlan, type PlanInput } from './logic/plan.js';
import { factOverrides } from './logic/wikiFacts.js';
import type { Context } from './context.js';

const toInput = (input: Record<string, unknown>): PlanInput => input as unknown as PlanInput;

async function overrides(ctx: Context) {
  return factOverrides(await ctx.sources.wiki.sailingRecipes());
}

export const resolvers: Resolvers = {
  Query: {
    hiscores: (_p, { username }, ctx) => ctx.sources.hiscores.lookup(username),
    prices: async (_p, { itemNames }, ctx) => {
      const found = await Promise.all(itemNames.map((n) => ctx.sources.prices.byName(n)));
      return found.filter((p): p is NonNullable<typeof p> => !!p);
    },
    plan: async (_p, { input }, ctx) => buildPlan(toInput(input), await overrides(ctx)),
    breakpoints: (_p, { input }) => breakpoints(toInput(input)),
    dataInfo: () => DATA_INFO,
    wikiRecipes: (_p, _a, ctx) => ctx.sources.wiki.sailingRecipes(),
  },
  Material: {
    price: (m, _a, ctx) => ctx.sources.prices.byName(m.item),
  },
  ShoppingLine: {
    price: (l, _a, ctx) => ctx.sources.prices.byName(l.item),
    total: async (l, _a, ctx) => {
      const p = await ctx.sources.prices.byName(l.item);
      return p?.high != null ? p.high * l.quantity : null;
    },
  },
};
