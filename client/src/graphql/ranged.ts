import { graphql } from '../gql';

/** Ranged's Ammunition tab (src/hubs/ranged). It does not depend on the player. */
export const RangedAmmunitionQuery = graphql(`
  query RangedAmmunition {
    rangedHub {
      ammunition {
        syncedAt
        ammunition {
          id
          name
          kind
          level
          skillReqs {
            skill
            level
          }
          rangedStrength
          rangedAttack
          maxHit
          thrown
          weapons
          recoverable
          note
          wikiUrl
          price {
            itemId
            high
          }
          gpPerStrength
        }
        weapons {
          name
          type
          level
          wikiUrl
        }
        enchantedBolts {
          id
          effect
          description
          magicLevel
          chancePvm
          chancePvp
          chancePvmDiary
          chancePvpDiary
          bypassesAccuracy
          bolts {
            name
            rangedStrength
            wikiUrl
            price {
              itemId
              high
            }
          }
        }
        recovery {
          name
          level
          recoveryRate
          uses
          wikiUrl
        }
      }
    }
  }
`);
