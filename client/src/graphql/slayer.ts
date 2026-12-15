import { graphql } from '../gql';

/** Slayer's unique tabs (src/hubs/slayer). None of the queries depends on the player. */

export const SlayerMastersQuery = graphql(`
  query SlayerMasters {
    slayerHub {
      masters {
        syncedAt
        masters {
          id
          name
          location
          combatLevel
          slayerLevel
          questReqs {
            anyOf
            partial
          }
          ignoresCombatLevel
          blockCost
          blockSlots
          wikiUrl
          tasks {
            id
            name
            weight
            raisedWeight
            raisedBy
            amountLow
            amountHigh
            extendedLow
            extendedHigh
            slayerLevel
            combatLevel
            levelReqs {
              skill
              level
            }
            questReqs {
              anyOf
              partial
            }
            unlockedBy
            extendedBy
            removedBy
            locations
            wikiUrl
          }
        }
      }
      rewards {
        rewards {
          id
          name
          points
        }
      }
    }
  }
`);

export const SlayerRewardsQuery = graphql(`
  query SlayerRewards {
    slayerHub {
      rewards {
        syncedAt
        rewards {
          id
          section
          name
          points
          pointsHigh
          toggle
          effect
          tasks {
            taskId
            taskName
            effect
            masters
          }
        }
      }
      masters {
        masters {
          id
          name
        }
      }
    }
  }
`);

export const SlayerPointsQuery = graphql(`
  query SlayerPoints {
    slayerHub {
      points {
        syncedAt
        tasksWithoutPoints
        milestones {
          every
          multiplier
        }
        masters {
          id
          name
          points
          modifierMax
          diaryPoints
          diary {
            id
            name
          }
          streak
        }
      }
      rewards {
        rewards {
          id
          section
          points
        }
      }
    }
  }
`);
