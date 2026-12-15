import { graphql } from '../gql';

/** Crafting's unique tabs (src/hubs/crafting). None of the queries depends on the player. */

export const CraftingJewelleryQuery = graphql(`
  query CraftingJewellery {
    craftingHub {
      jewellery {
        syncedAt
        items {
          id
          name
          metal
          gem
          type
          level
          xp
          materialCost
          inputs {
            item
            quantity
          }
          price {
            itemId
            low
          }
          enchant {
            spell
            magicLevel
            runeCost
            item
            note
            price {
              itemId
              low
            }
            wikiUrl
          }
          wikiUrl
        }
      }
    }
  }
`);

export const CraftingHidesQuery = graphql(`
  query CraftingHides {
    craftingHub {
      hides {
        syncedAt
        tannerGroups {
          id
          name
          tanners {
            name
            location
            requirement
            wikiUrl
          }
        }
        spell {
          name
          magicLevel
          hidesPerCast
          requirement
          runeCost
          wikiUrl
        }
        leathers {
          id
          name
          price {
            itemId
            high
          }
          hides {
            hide
            price {
              itemId
              high
            }
            fees {
              groupId
              coinsLow
              coinsHigh
            }
            spell
            wikiUrl
          }
          wikiUrl
        }
        items {
          id
          name
          category
          level
          xp
          leatherId
          leatherQuantity
          otherInputs {
            item
            quantity
          }
          otherCost
          price {
            itemId
            low
          }
          wikiUrl
        }
      }
    }
  }
`);

export const CraftingGemsQuery = graphql(`
  query CraftingGems {
    craftingHub {
      gems {
        syncedAt
        gems {
          id
          name
          price {
            itemId
            low
          }
          uncutPrice {
            itemId
            high
          }
          level
          xp
          crush {
            xp
            low
            high
          }
          boltTips {
            item
            quantity
            fletchingLevel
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
