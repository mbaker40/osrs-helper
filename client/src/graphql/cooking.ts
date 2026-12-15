import { graphql } from '../gql';

/** Cooking's unique tabs (src/hubs/cooking). Neither query depends on the player. */

export const CookingBurnLevelsQuery = graphql(`
  query CookingBurnLevels {
    cookingHub {
      burnLevels {
        syncedAt
        foods {
          id
          name
          cookingLevel
          burn {
            method
            status
            level
          }
          note
          wikiUrl
        }
      }
    }
  }
`);

export const CookingFoodQuery = graphql(`
  query CookingFood {
    cookingHub {
      food {
        syncedAt
        foods {
          id
          name
          group
          healsLow
          healsHigh
          healsText
          healsScale
          cookingLevel
          skillReqs {
            skill
            level
          }
          requirementText
          wikiUrl
          price {
            itemId
            high
          }
          gpPerHitpointLow
          gpPerHitpointHigh
        }
      }
    }
  }
`);
