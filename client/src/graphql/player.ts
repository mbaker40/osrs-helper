import { graphql } from '../gql';

/** Operations for the Player pages (quests and diaries). Levels come from shell.ts's Hiscores. */

export const QuestsQuery = graphql(`
  query Quests {
    quests {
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
  }
`);

export const DiariesQuery = graphql(`
  query Diaries {
    diaries {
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
  }
`);
