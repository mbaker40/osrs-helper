import { graphql } from '../gql';

/** Wise Old Man data: max-efficiency rates for every skill, and one player's XP over time. */

export const EfficiencyRatesQuery = graphql(`
  query EfficiencyRates($accountType: AccountType) {
    efficiencyRates(accountType: $accountType) {
      skill
      methods {
        startXp
        startLevel
        rate
        description
      }
    }
  }
`);

export const XpHistoryQuery = graphql(`
  query XpHistory($username: String!, $skill: ID!, $period: HistoryPeriod) {
    xpHistory(username: $username, skill: $skill, period: $period) {
      tracked
      points {
        date
        xp
      }
    }
  }
`);
