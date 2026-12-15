import { graphql } from '../gql';

/** Operations the app shell and Settings use. Hub data is in hub.ts, Sailing's in sailing.ts. */

export const SkillsQuery = graphql(`
  query Skills {
    skills {
      ...SkillInfoFields
    }
  }

  fragment SkillInfoFields on SkillInfo {
    id
    name
    category
    members
    icon
    hasHub
  }
`);

export const HiscoresQuery = graphql(`
  query Hiscores($username: String!, $accountType: AccountType) {
    hiscores(username: $username, accountType: $accountType) {
      username
      accountType
      fetchedAt
      skills {
        id
        name
        level
        xp
        rank
      }
      activities {
        name
        score
        rank
      }
    }
  }
`);

export const DataInfoQuery = graphql(`
  query DataInfo {
    dataInfo {
      snapshots {
        name
        syncedAt
        rows
      }
      sources {
        label
        url
      }
      notes
    }
  }
`);
