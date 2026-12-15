import { graphql } from '../gql';

/** Fishing's unique tabs (src/hubs/fishing). None of the queries depends on the player. */

export const FishingSpotsQuery = graphql(`
  query FishingSpots {
    fishingHub {
      spots {
        syncedAt
        spots {
          id
          name
          kind
          tools
          catches {
            name
            note
            fish
            reqs {
              skill
              level
            }
          }
          locations {
            name
            members
          }
          boats
          quests
          wikiUrl
        }
      }
    }
  }
`);

export const FishingTemporossQuery = graphql(`
  query FishingTempoross {
    fishingHub {
      tempoross {
        syncedAt
        points {
          activity
          skill
          points
          per
        }
        xpPerAction {
          level
          catching
          loading
          spiritPool
        }
        rates {
          cooking
          level
          xpPerHour {
            regular
            dragon
            infernal
            crystal
          }
          note
        }
        permits {
          firstPoints
          stepPoints
          maxPoints
        }
        rewards {
          id
          name
          quantityMin
          quantityMax
          rarity {
            num
            den
          }
          collectable
          notes
          wikiUrl
          price {
            itemId
            high
          }
        }
      }
    }
  }
`);

export const FishingFishQuery = graphql(`
  query FishingFish {
    fishingHub {
      fish {
        syncedAt
        fish {
          id
          name
          level
          xp
          cookingLevel
          process
          product
          caughtWith
          members
          wikiUrl
          rawPrice {
            itemId
            low
          }
          cookedPrice {
            itemId
            low
          }
        }
      }
    }
  }
`);
