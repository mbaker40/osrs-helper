import { graphql } from '../gql';

/** Strength's Max hit tab (src/hubs/strength). Does not depend on the player. */
export const StrengthMaxHitQuery = graphql(`
  query StrengthMaxHit {
    strengthHub {
      maxHit {
        syncedAt
        data {
          damageCap
          voidPercent
          boosts {
            id
            name
            flat
            percent
            area
            alsoFrom
          }
          battleaxe {
            flat
            drainPercent
            sharePercent
            drainSkills
          }
          prayers {
            id
            name
            level
            percent
            minimumBoost
          }
          styles {
            id
            name
            bonus
          }
          effects {
            id
            name
            kind
            numerator
            denominator
            hits
          }
          variableEffects
        }
      }
    }
  }
`);
