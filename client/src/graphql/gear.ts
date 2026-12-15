import { graphql } from '../gql';

/** The Gear tab shared by the Strength, Ranged and Magic hubs (src/hubs/gear). */
export const GearQuery = graphql(`
  query Gear($skill: ID!) {
    gear(skill: $skill) {
      syncedAt
      perTier
      perUnknownTier
      items {
        id
        name
        version
        slot
        members
        stab
        slash
        crush
        ranged
        magic
        strength
        rangedStrength
        magicDamage
        speed
        requirements {
          skills {
            skill
            level
          }
          quests
          other
        }
        itemId
        itemName
        price {
          itemId
          high
        }
        variants
        wikiUrl
      }
    }
  }
`);
