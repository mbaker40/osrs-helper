import { graphql } from '../gql';

/** Defence's unique tabs (src/hubs/defence). Neither query depends on the player. */

export const DefenceArmourQuery = graphql(`
  query DefenceArmour {
    defenceHub {
      armour {
        syncedAt
        pieces {
          id
          name
          wikiUrl
          version
          slot
          classes
          classFromBonuses
          defenceLevel
          levelFromItemPage
          members
          set
          requirements
          stab
          slash
          crush
          ranged
          magic
          prayer
          price {
            itemId
            high
          }
        }
      }
    }
  }
`);

export const DefenceMilestonesQuery = graphql(`
  query DefenceMilestones {
    defenceHub {
      milestones {
        id
        level
        kind
        title
        detail
        members
        url
        tab
      }
    }
  }
`);
