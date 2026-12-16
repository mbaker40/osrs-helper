import { graphql } from '../gql';

/** Farming's unique tabs (src/hubs/farming). None of the queries depends on the player. */

/** What has to be done before a patch, a teleport or a bonus can be used. */
export const FarmingReqsFragment = graphql(`
  fragment FarmingReqs on FarmingRequirements {
    skills {
      skill
      level
    }
    quests {
      name
      partial
    }
    diaries {
      id
      name
    }
    other
  }
`);

export const FarmingCropFieldsFragment = graphql(`
  fragment FarmingCropFields on FarmingCrop {
    id
    name
    type
    level
    seed
    seedsPerPatch
    sapling
    payment {
      item
      quantity
      price {
        itemId
        high
      }
    }
    protectionNote
    protectedBy
    plantXp
    checkXp
    harvestXp
    harvestCount
    growthStages
    stageMinutes
    produce
    wikiUrl
    seedPrice {
      itemId
      high
    }
    saplingPrice {
      itemId
      high
    }
    producePrice {
      itemId
      low
    }
  }
`);

export const FarmingPatchFieldsFragment = graphql(`
  fragment FarmingPatchFields on FarmingPatch {
    id
    type
    typeName
    location
    count
    gardener
    plantLevel
    requirements {
      ...FarmingReqs
    }
    transport {
      text
      items
      spell
      networks
      requirements {
        ...FarmingReqs
      }
    }
    bonuses {
      text
      diseaseFree
      requirements {
        ...FarmingReqs
      }
    }
    wikiUrl
  }
`);

export const FarmingRunSetupQuery = graphql(`
  query FarmingRunSetup {
    farmingHub {
      runSetup {
        syncedAt
        runs {
          id
          name
          kit
          tools
          gear {
            item
            effect
            wikiUrl
          }
        }
        rules {
          notedPayments
          clearCost
          leprechaunStores
          compost {
            item
            bucket
            usesPerBucket
            price {
              itemId
              high
            }
          }
          outfitBonus
          herbsForXp
          herbsForProfit
          fairyRingStaff
          noStaffDiary
        }
        unlocks {
          name
          requirements {
            ...FarmingReqs
          }
        }
      }
      crops {
        crops {
          ...FarmingCropFields
        }
      }
      patches {
        patches {
          ...FarmingPatchFields
        }
        spells {
          name
          magicLevel
          spellbook
          runes {
            item
            quantity
          }
          quests
          tablet
        }
        carried {
          name
          tradeable
          stackable
          requirements {
            ...FarmingReqs
          }
        }
      }
    }
  }
`);

export const FarmingCropsQuery = graphql(`
  query FarmingCrops {
    farmingHub {
      crops {
        syncedAt
        crops {
          ...FarmingCropFields
        }
      }
    }
  }
`);

export const FarmingPatchesQuery = graphql(`
  query FarmingPatches {
    farmingHub {
      patches {
        syncedAt
        patches {
          ...FarmingPatchFields
        }
      }
    }
  }
`);

export const FarmingRewardsQuery = graphql(`
  query FarmingRewards {
    farmingHub {
      rewards {
        syncedAt
        plants {
          id
          name
          level
          harvestXp
          bonusXp
          xpPerHour
          xpPerHourWithOutfit
        }
        rewards {
          id
          name
          cost
          permanent
          description
          wikiUrl
        }
        sackFruit
        sackPoints
        pointsPerHour
        contracts {
          id
          name
          level
          tasks {
            name
            level
            patchType
            packTier
          }
        }
        seedPacks {
          tier
          low
          medium
          high
          total
        }
      }
    }
  }
`);
