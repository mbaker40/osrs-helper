import { graphql } from '../gql';

/** Hitpoints' unique tabs (src/hubs/hitpoints). Neither query depends on the player. */

export const HitpointsPlannerQuery = graphql(`
  query HitpointsPlanner {
    hitpointsHub {
      planner {
        syncedAt
        hitpointsXpPerDamage
        slayerXpPerHitpoint
        styles {
          id
          name
          group
          xpPerDamage {
            skill
            xp
          }
          hitpointsXp
          baseSpellXp
          wikiUrl
        }
      }
    }
  }
`);

export const HitpointsHealingQuery = graphql(`
  query HitpointsHealing {
    hitpointsHub {
      healing {
        syncedAt
        regenRates {
          rapid
          bracelet
          dream
          perMinute
        }
        overhealDecayPerMinute
        rows {
          id
          name
          kind
          amount
          byLevel {
            flat
            percent
          }
          detail
          skillReqs {
            skill
            level
          }
          quest
          items {
            item
            itemId
            quantity
          }
          cost
          wikiUrl
        }
      }
    }
  }
`);
