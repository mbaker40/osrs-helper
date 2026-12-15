import { graphql } from '../gql';

/** Magic's unique tabs (src/hubs/magic). Neither query depends on the player. */

export const MagicSpellsQuery = graphql(`
  query MagicSpells {
    magicHub {
      spells {
        syncedAt
        spells {
          id
          name
          spellbook
          type
          level
          slayerLevel
          xp
          members
          runes {
            item
            quantity
            price {
              itemId
              high
            }
          }
          alsoNeeds {
            item
            quantity
          }
          maxHit
          maxHitTop
          maxHitNote
          quests
          conflicts {
            page
            field
            says
          }
          wikiUrl
        }
      }
    }
  }
`);

export const MagicAlchemyQuery = graphql(`
  query MagicAlchemy {
    magicHub {
      alchemy {
        syncedAt
        level
        xp
        castsPerHour
        wikiUrl
        runes {
          item
          quantity
          price {
            itemId
            high
          }
        }
        items {
          itemId
          name
          members
          limit
          highAlch
          buyPrice
          buyTime
          volume
        }
      }
    }
  }
`);
