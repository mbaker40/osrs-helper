import { graphql } from '../gql';

/** Thieving's unique tabs (src/hubs/thieving). None of the queries depends on the player. */

export const ThievingPickpocketingQuery = graphql(`
  query ThievingPickpocketing {
    thievingHub {
      pickpocketing {
        syncedAt
        targets {
          id
          name
          level
          xp
          damageMin
          damageMax
          stunSeconds
          neverFails
          neverFailsLevel
          curves {
            bonus
            low
            high
          }
          coins
          loot {
            name
            itemId
            quantityMin
            quantityMax
            noted
            rarity
            altRarity
            oneIn
            version
            price {
              itemId
              low
            }
          }
          locations
          requirements
          wilderness
          note
          wikiUrl
        }
        help {
          id
          name
          successPercent
          avoidStunPercent
          doubleLoot
          needs
          wikiUrl
        }
      }
    }
  }
`);

export const ThievingStallsQuery = graphql(`
  query ThievingStalls {
    thievingHub {
      stalls {
        syncedAt
        rows {
          id
          kind
          name
          level
          xp
          respawnSeconds
          respawnNote
          xpPerHour
          locations
          requirements
          wilderness
          loot {
            name
            itemId
            quantityMin
            quantityMax
            noted
            rarity
            altRarity
            oneIn
            version
            price {
              itemId
              low
            }
          }
          wikiUrl
        }
      }
    }
  }
`);

export const ThievingPlunderQuery = graphql(`
  query ThievingPlunder {
    thievingHub {
      pyramidPlunder {
        syncedAt
        minutesPerRun
        spearTrapXp
        chestsFromRoom
        lastRoomSeconds
        rates {
          level
          xpPerHour
        }
        rooms {
          room
          level
          urns
          urnXp
          chestXp
          doorXp
          sarcophagusStrengthXp
          sceptreOneIn
        }
        sceptreRuns {
          levelFrom
          levelTo
          everything
          skipEarlySarcophagi
          chestsOnly
        }
        artefacts {
          id
          name
          roomFrom
          roomTo
          templetonPrice
          wikiUrl
          price {
            itemId
            low
          }
        }
        unique {
          id
          name
          wikiUrl
          price {
            itemId
            low
          }
        }
      }
    }
  }
`);
