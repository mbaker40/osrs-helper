import { graphql } from '../gql';

/**
 * Sailing's unique tabs (src/hubs/sailing). Each tab selects its own part of
 * `sailingPlan(input)`; the cache merges them under the same input.
 */

export const SailingBoatsQuery = graphql(`
  query SailingBoats($input: SailingPlanInput!) {
    sailingPlan(input: $input) {
      level
      boatSlots
      boats {
        id
        name
        type
        role
        cost
        parts {
          key
          label
          count
          info
          checkIds
          upgradeAvailable
          facility
          built {
            ...SailingTierFields
          }
          best {
            ...SailingTierFields
          }
          next {
            ...SailingTierFields
          }
          constructionBlocked {
            ...SailingTierFields
          }
        }
      }
    }
  }

  fragment SailingTierFields on Tier {
    index
    name
    sailing
    construction
    notes
    materials {
      item
      quantity
      price {
        itemId
        high
      }
    }
  }
`);

export const SailingCrewQuery = graphql(`
  query SailingCrew($input: SailingPlanInput!) {
    sailingPlan(input: $input) {
      level
      crew {
        slots
        note
        assignments {
          activity
          crew
        }
        recruits {
          id
          name
          level
          stats
          location
          requirements
          available
          missing
          recruited
        }
      }
    }
  }
`);

export const SailingShoppingQuery = graphql(`
  query SailingShopping($input: SailingPlanInput!) {
    sailingPlan(input: $input) {
      shopping {
        fromLevel
        toLevel
        upgrades {
          id
          label
          sailing
        }
        lines {
          item
          quantity
          forUpgrades
          total
          price {
            itemId
            high
            highTime
          }
        }
      }
    }
  }
`);
