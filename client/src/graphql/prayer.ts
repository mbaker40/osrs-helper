import { graphql } from '../gql';

/** Prayer's unique tabs (src/hubs/prayer). None of the queries depends on the player. */

export const PrayerBonesQuery = graphql(`
  query PrayerBones {
    prayerHub {
      bones {
        syncedAt
        methods {
          id
          name
          prayerLevel
          magicLevel
          quest
          bonesPerHour
          unnoteFee
          unnoteNpc
          inputs {
            item
            quantity
          }
          batchSize
          batchUnit
          wildernessLevel
          wikiUrl
        }
        remains {
          id
          name
          kind
          level
          baseXp
          wikiUrl
          price {
            high
          }
          methods {
            method
            xp
            costPerBone
          }
        }
      }
    }
  }
`);

export const PrayerPrayersQuery = graphql(`
  query PrayerPrayers {
    prayerHub {
      prayers {
        syncedAt
        baseResistance
        resistancePerBonus
        prayers {
          id
          name
          level
          effect
          drainEffect
          members
          group
          conflictsWith
          wikiUrl
          unlock {
            name
            from
            replaces
            wikiUrl
            price {
              high
            }
          }
        }
      }
    }
  }
`);

export const PrayerEnsouledQuery = graphql(`
  query PrayerEnsouled {
    prayerHub {
      ensouled {
        syncedAt
        headsPerHour
        heads {
          id
          name
          slayerTask
          slayerNote
          spell
          magicLevel
          magicXp
          prayerXp
          costPerHead
          wikiUrl
          price {
            high
          }
          runes {
            item
            quantity
          }
        }
      }
    }
  }
`);
