import { graphql } from '../gql';

/** Firemaking's unique tabs (src/hubs/firemaking). None of the queries depends on the player. */

export const FiremakingWintertodtQuery = graphql(`
  query FiremakingWintertodt {
    firemakingHub {
      wintertodt {
        syncedAt
        level
        thresholds {
          points
          rolls
        }
        actions {
          id
          name
          skill
          multiplier
          points
        }
        uniques {
          id
          name
          oneIn
          sharedRoll
          wikiUrl
        }
      }
    }
  }
`);

export const FiremakingShadesQuery = graphql(`
  query FiremakingShades {
    firemakingHub {
      shades {
        syncedAt
        quest
        coinChance
        logs {
          id
          name
          level
          xp
          xpWithDiary
          oilDoses
          log
          wikiUrl
          price {
            itemId
            high
          }
          materialsCost
        }
        remains {
          id
          name
          shade
          combatLevel
          keyNeeded
          coinsLow
          coinsHigh
          keys {
            metal
            colours
            chance
          }
          wikiUrl
          price {
            itemId
            high
          }
        }
        cremations {
          logId
          remainsId
          prayerXp
          prayerXpWithDiary
        }
      }
    }
  }
`);

export const FiremakingLogsQuery = graphql(`
  query FiremakingLogs {
    firemakingHub {
      logs {
        syncedAt
        campfireLogsPerHourLow
        campfireLogsPerHourHigh
        logs {
          id
          name
          level
          xp
          campfireXpPerHourLow
          campfireXpPerHourHigh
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
