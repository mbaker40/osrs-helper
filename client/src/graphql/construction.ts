import { graphql } from '../gql';

/** Construction's unique tabs (src/hubs/construction). None of the queries depends on the player. */

export const ConstructionHomesQuery = graphql(`
  query ConstructionHomes {
    constructionHub {
      mahoganyHomes {
        syncedAt
        tiers {
          id
          name
          level
          points
          plank
          avgPlanks
          avgBars
          avgXp
          avgXpWithOutfit
          xpPerHourLow
          xpPerHourHigh
          sackXpPerHourLow
          sackXpPerHourHigh
          costPerContract
        }
        rewards {
          id
          name
          cost
          description
          wikiUrl
        }
      }
    }
  }
`);

export const ConstructionMilestonesQuery = graphql(`
  query ConstructionMilestones {
    constructionHub {
      milestones {
        syncedAt
        sections {
          id
          name
          givesLabel
          rows {
            id
            name
            level
            boostedLevel
            boostNote
            otherReqs {
              skill
              level
            }
            room
            xp
            gives
            materials
            wikiUrl
          }
        }
      }
    }
  }
`);

export const ConstructionPlanksQuery = graphql(`
  query ConstructionPlanks {
    constructionHub {
      planks {
        syncedAt
        planks {
          id
          name
          log
          sawmillFee
          plankMakeFee
          wikiUrl
          price {
            itemId
            high
            low
          }
          logPrice {
            itemId
            high
          }
        }
        plankMake {
          magicLevel
          quest
          runes {
            item
            quantity
            price {
              itemId
              high
            }
          }
        }
        tripsPerPayment
        servants {
          id
          name
          level
          wage
          food
          sawmill
          capacity
          tripSeconds
          wikiUrl
        }
      }
    }
  }
`);
