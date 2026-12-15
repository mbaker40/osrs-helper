import { graphql } from '../gql';

/** Smithing's unique tabs (src/hubs/smithing). None of the queries depends on the player. */

export const SmithingBlastFurnaceQuery = graphql(`
  query SmithingBlastFurnace {
    smithingHub {
      blastFurnace {
        syncedAt
        fees {
          cofferPerHour
          foremanFee
          foremanFeeCharos
          foremanMinutes
          foremanFreeLevel
        }
        bars {
          id
          name
          level
          xp
          inputs {
            item
            quantity
          }
          wikiUrl
          materialCost
          value
        }
        rates {
          id
          name
          level
          xpPerBar
          needs
          coalBagHelps
          coalBagRequired
          products {
            barId
            perHour {
              low
              high
            }
            perHourCoalBag {
              low
              high
            }
          }
          xpPerHour {
            low
            high
          }
          xpPerHourCoalBag {
            low
            high
          }
        }
      }
    }
  }
`);

export const SmithingFoundryQuery = graphql(`
  query SmithingFoundry {
    smithingHub {
      foundry {
        syncedAt
        moulds {
          id
          name
          type
          level
          cost
          broad
          narrow
          heavy
          light
          spiked
          flat
        }
        rewards {
          id
          name
          cost
          note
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

export const SmithingSmithablesQuery = graphql(`
  query SmithingSmithables {
    smithingHub {
      smithables {
        syncedAt
        metals {
          id
          name
          bar
          items {
            id
            name
            level
            bars
            xp
            quantity
            facility
            note
            wikiUrl
            materialCost
            value
          }
        }
      }
    }
  }
`);
