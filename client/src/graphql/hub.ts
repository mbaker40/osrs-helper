import { graphql } from '../gql';

/**
 * One query for a whole skill hub. `SkillHubFields` selects every field of the schema's SkillHub
 * type, so a hub tab never needs a query of its own for hub data: it receives the result as
 * `hub` (see HubTabProps in src/hubs/types.ts). If the schema's SkillHub grows, add the field
 * here and run `pnpm codegen`.
 */
export const SkillHubQuery = graphql(`
  query SkillHub($skill: ID!) {
    skillHub(skill: $skill) {
      ...SkillHubFields
    }
  }

  fragment SkillHubFields on SkillHub {
    skill {
      ...SkillInfoFields
    }
    variant
    uniqueTabs {
      id
      label
    }
    wikiTrainingUrl
    syncedAt
    sources {
      label
      url
    }
    actions {
      id
      name
      category
      level
      xp
      members
      ticks
      inputs {
        ...ItemQtyFields
      }
      outputs {
        ...ItemQtyFields
      }
      tools
      facilities
      otherSkills {
        skill
        level
        xp
      }
      netCost
      gpPerXp
      wikiUrl
    }
    guide {
      writtenAt
      fast {
        ...GuideStepFields
      }
      afk {
        ...GuideStepFields
      }
      profit {
        ...GuideStepFields
      }
      tick {
        ...GuideStepFields
      }
    }
    combatMethods {
      id
      name
      style
      trains
      fromLevel
      requirements
      xpPerHourLow
      xpPerHourHigh
      gpPerHour
      attention
      notes
      estimated
      sourceUrl
    }
    quests {
      ...QuestInfoFields
    }
    diaries {
      ...DiaryTierFields
    }
    moneyMakers {
      name
      wikiUrl
      category
      intensity
      members
      skillReqs {
        skill
        level
      }
      inputs {
        ...ItemQtyFields
      }
      outputs {
        ...ItemQtyFields
      }
      gpPerHour
      live
    }
  }

  fragment ItemPriceFields on ItemPrice {
    itemId
    name
    high
    low
    highTime
    lowTime
  }

  fragment ItemQtyFields on ItemQty {
    item
    itemId
    quantity
    price {
      ...ItemPriceFields
    }
  }

  fragment GuideStepFields on GuideStep {
    fromLevel
    toLevel
    method
    requirements
    xpPerHourLow
    xpPerHourHigh
    gpPerHour
    notes
    estimated
    sourceUrl
  }

  fragment QuestInfoFields on QuestInfo {
    name
    wikiUrl
    difficulty
    length
    members
    questPoints
    skillReqs {
      skill
      level
      boostable
      ironmanOnly
    }
    questReqs
    xpRewards {
      skill
      xp
    }
  }

  fragment DiaryTierFields on DiaryTier {
    id
    area
    tier
    wikiUrl
    skillReqs {
      skill
      level
    }
    questReqs
  }
`);
