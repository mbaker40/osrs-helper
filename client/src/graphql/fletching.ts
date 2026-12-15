import { graphql } from '../gql';

/** Fletching's unique tabs (src/hubs/fletching). None of the queries depends on the player. */

export const FletchingBowsQuery = graphql(`
  query FletchingBows {
    fletchingHub {
      bows {
        syncedAt
        bows {
          id
          name
          kind
          level
          log
          requirement
          wikiUrl
          steps {
            kind
            xp
            inputs {
              item
              quantity
              price {
                itemId
                high
                low
              }
            }
            output {
              item
              quantity
              price {
                itemId
                high
                low
              }
            }
          }
        }
      }
    }
  }
`);

export const FletchingProjectilesQuery = graphql(`
  query FletchingProjectiles {
    fletchingHub {
      projectiles {
        syncedAt
        dartTipQuest
        projectiles {
          id
          name
          kind
          level
          xpPerSet
          xpPerHour
          rateNote
          note
          requirement
          wikiUrl
          inputs {
            item
            quantity
            price {
              itemId
              high
              low
            }
          }
          output {
            item
            quantity
            price {
              itemId
              high
              low
            }
          }
        }
      }
    }
  }
`);

export const FletchingValeTotemsQuery = graphql(`
  query FletchingValeTotems {
    fletchingHub {
      valeTotems {
        syncedAt
        level
        miniquest
        offeringsPerRoll
        decorationsPerTotem
        tiers {
          id
          name
          log
          level
          buildXp
          decorationXp
          xpPerTotem
          visits
          offerings
          logPrice {
            itemId
            high
          }
          decorations {
            item
            level
          }
        }
        rewards {
          id
          name
          chance
          cost
          quantityLow
          quantityHigh
          unique
          description
          wikiUrl
        }
      }
    }
  }
`);
