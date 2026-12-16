import { graphql } from '../gql';

/**
 * Everything the What next page ranks, in one request: every skill's tracks and combat methods,
 * money makers with live GP/hr, timed runs, and the quests and diaries that gate them.
 */
export const PlannerQuery = graphql(`
  query Planner {
    planner {
      skills {
        skill {
          ...SkillInfoFields
        }
        guide {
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
        gpPerHour
        live
      }
      runs {
        id
        name
        skill
        xpPer
        wikiUrl
        options {
          id
          name
          level
          minutes
          xp
          wikiUrl
        }
      }
    }
    quests {
      ...QuestInfoFields
    }
    diaries {
      ...DiaryTierFields
    }
  }
`);
