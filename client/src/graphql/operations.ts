import { graphql } from '../gql';

export const HiscoresQuery = graphql(`
  query Hiscores($username: String!) {
    hiscores(username: $username) {
      username
      fetchedAt
      skills {
        name
        level
        xp
        rank
      }
    }
  }
`);

export const BreakpointsQuery = graphql(`
  query Breakpoints($input: PlanInput!) {
    breakpoints(input: $input) {
      level
      changes
    }
  }
`);

export const DataInfoQuery = graphql(`
  query DataInfo {
    dataInfo {
      lastChecked
      sources
      notes
    }
  }
`);

export const PlanQuery = graphql(`
  query Plan($input: PlanInput!) {
    plan(input: $input) {
      level
      boatSlots
      portTaskSlots
      unlocksNow
      active {
        ...MethodFields
      }
      semiAfk {
        ...MethodFields
      }
      fullAfk {
        ...MethodFields
      }
      extras {
        ...MethodFields
      }
      nextActions {
        id
        kind
        title
        detail
        checkId
        steps
        wikiUrl
      }
      boats {
        id
        name
        type
        role
        cost
        parts {
          key
          label
          count
          info
          checkIds
          upgradeAvailable
          facility
          source
          built {
            ...TierFields
          }
          best {
            ...TierFields
          }
          next {
            ...TierFields
          }
          constructionBlocked {
            ...TierFields
          }
        }
      }
      crew {
        slots
        note
        assignments {
          activity
          crew
        }
        recruits {
          id
          name
          level
          stats
          location
          requirements
          available
          missing
          recruited
        }
      }
      waters {
        name
        where
        protection
        level
        unlockable
        boatsProtected
      }
      loadouts {
        activity
        items
      }
      quests {
        level
        name
        xp
        notes
        status
      }
      checklist {
        title
        items {
          id
          label
          detail
          done
        }
      }
      xpGoal {
        currentXp
        currentLevel
        goalLevel
        goalXp
        remaining
        activeTitle
        activeHours
        semiAfkTitle
        semiAfkHours
        xpIsEstimate
      }
    }
  }

  fragment MethodFields on Method {
    kind
    title
    rate
    detail
    blockedBy
    fallback
    estimated
  }

  fragment TierFields on Tier {
    index
    name
    sailing
    construction
    notes
    materials {
      item
      quantity
      price {
        high
      }
    }
  }
`);

export const ShoppingQuery = graphql(`
  query Shopping($input: PlanInput!) {
    plan(input: $input) {
      shopping {
        fromLevel
        toLevel
        upgrades {
          id
          label
          sailing
        }
        lines {
          item
          quantity
          forUpgrades
          total
          price {
            itemId
            high
            highTime
          }
        }
      }
    }
  }
`);
