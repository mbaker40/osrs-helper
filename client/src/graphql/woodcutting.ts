import { graphql } from '../gql';

/** Woodcutting's unique tabs (src/hubs/woodcutting). None of the queries depends on the player. */

export const WoodcuttingAxesQuery = graphql(`
  query WoodcuttingAxes {
    woodcuttingHub {
      axes {
        syncedAt
        axes {
          id
          name
          group
          woodcuttingLevel
          attackLevel
          shopPrice
          wikiUrl
          note
          price {
            itemId
            high
          }
        }
      }
    }
  }
`);

export const WoodcuttingForestryQuery = graphql(`
  query WoodcuttingForestry {
    woodcuttingHub {
      forestry {
        syncedAt
        rewards {
          id
          name
          wikiUrl
          barkCost
          logs {
            item
            quantity
          }
          items {
            item
            quantity
          }
          materials {
            item
            quantity
          }
          materialNotes
          skillReqs {
            skill
            level
          }
          members
          price {
            itemId
            high
          }
        }
      }
    }
  }
`);

export const WoodcuttingTreesQuery = graphql(`
  query WoodcuttingTrees {
    woodcuttingHub {
      trees {
        syncedAt
        trees {
          id
          name
          level
          xp
          members
          item
          wikiUrl
          gpPerXp
          price {
            itemId
            low
          }
        }
      }
    }
  }
`);
