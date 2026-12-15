import { graphql } from '../gql';

/** Runecraft's unique tabs (src/hubs/runecraft). None of the queries depends on the player. */

export const RunecraftRunesQuery = graphql(`
  query RunecraftRunes {
    runecraftHub {
      runes {
        syncedAt
        essences {
          name
          price {
            itemId
            high
          }
        }
        runes {
          id
          name
          variant
          wikiUrl
          level
          xpLow
          xpHigh
          members
          essence
          altars
          multipleLevels
          alsoUses
          note
          price {
            itemId
            low
          }
        }
      }
      pouches {
        pouches {
          id
          name
          level
          replacesPrevious
          capacityByLevel {
            level
            capacity
          }
        }
      }
    }
  }
`);

export const RunecraftPouchesQuery = graphql(`
  query RunecraftPouches {
    runecraftHub {
      pouches {
        syncedAt
        pouches {
          id
          name
          wikiUrl
          level
          levelMax
          capacity
          replacesPrevious
          usesBeforeDecay
          obtainedBy
          note
          capacityByLevel {
            level
            capacity
          }
        }
      }
    }
  }
`);

export const RunecraftRiftQuery = graphql(`
  query RunecraftRift {
    runecraftHub {
      rift {
        syncedAt
        sections {
          name
          note
          unique
        }
        rewards {
          id
          name
          wikiUrl
          section
          unique
          quantityMin
          quantityMax
          noted
          rarity {
            num
            den
          }
          altRarity {
            num
            den
          }
          notes
          exclusiveGroup
          price {
            itemId
            high
          }
        }
      }
    }
  }
`);
