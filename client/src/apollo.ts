import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

// In development Vite proxies /graphql to the server on :4000 (see vite.config.ts).
export const client = new ApolloClient({
  link: new HttpLink({ uri: import.meta.env.VITE_GRAPHQL_URL ?? '/graphql' }),
  cache: new InMemoryCache({
    typePolicies: {
      // A hub is identified by its skill, so every query for the same hub shares one entry.
      SkillHub: { keyFields: ['skill', ['id']] },
      // These have an `id` that is only unique inside their parent (an action id can repeat
      // across hubs, a Hiscores skill id repeats across players), so they stay embedded.
      SkillAction: { keyFields: false },
      CombatMethod: { keyFields: false },
      HubTab: { keyFields: false },
      Skill: { keyFields: false },
      // A Sailing plan depends on its whole input. Two queries select different parts of
      // `sailingPlan(input)` (plan and shopping); merging keeps one from wiping the other's
      // fields. Its children carry ids ("skiff") whose contents differ per input, so they are
      // kept inside the plan instead of being normalised across plans.
      SailingPlan: { keyFields: false, merge: true },
      Boat: { keyFields: false },
      Crewmate: { keyFields: false },
      ShoppingUpgrade: { keyFields: false },
    },
  }),
});
