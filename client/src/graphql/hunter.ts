import { graphql } from '../gql';

/** Hunter's unique tabs (src/hubs/hunter). None of the queries depends on the player. */

export const HunterRumoursQuery = graphql(`
  query HunterRumours {
    hunterHub {
      rumours {
        syncedAt
        tiers {
          id
          name
          level
          quest
        }
        hunters {
          id
          name
          tier
          wikiUrl
        }
        creatures {
          id
          name
          level
          note
          locations {
            name
            note
          }
          method
          dropRateId
          assignedBy
          wikiUrl
        }
        dropRates {
          id
          method
          oneIn
          pity
          pityWithOutfit
          adjustedOneIn
          adjustedOneInWithOutfit
        }
      }
    }
  }
`);

export const HunterBirdhousesQuery = graphql(`
  query HunterBirdhouses {
    hunterHub {
      birdhouses {
        syncedAt
        housesPerRun
        fillMinutes
        runSeconds
        tiers {
          id
          name
          craftingLevel
          craftingXpPerRun
          hunterLevel
          hunterXpPerRun
          craftingXpPerHour
          hunterXpPerHour
          log
          wikiUrl
          logPrice {
            itemId
            high
          }
          logCostPerRun
        }
      }
    }
  }
`);

export const HunterAreasQuery = graphql(`
  query HunterAreas {
    hunterHub {
      areas {
        syncedAt
        rows {
          id
          guide
          area
          areaUrl
          level
          creature
          creatureUrl
        }
      }
    }
  }
`);
