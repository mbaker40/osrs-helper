import { graphql } from '../gql';

/** Agility's unique tabs (src/hubs/agility). None of the queries depends on the player. */

export const AgilityCoursesQuery = graphql(`
  query AgilityCourses {
    agilityHub {
      courses {
        syncedAt
        courses {
          id
          name
          level
          category
          xpPerHourLow
          xpPerHourHigh
          rewards
          rewardNote
          note
          marks {
            variant
            low
            high
            approximate
            constant
            note
          }
          wikiUrl
        }
      }
    }
  }
`);

export const AgilityShortcutsQuery = graphql(`
  query AgilityShortcuts {
    agilityHub {
      shortcuts {
        syncedAt
        shortcuts {
          id
          name
          location
          note
          requirements {
            label
            reqs {
              skill
              level
            }
          }
          xp
          xpOnFailure
          xpText
          wikiUrl
        }
      }
    }
  }
`);

export const AgilitySepulchreQuery = graphql(`
  query AgilitySepulchre {
    agilityHub {
      sepulchre {
        syncedAt
        rewards {
          id
          name
          cost
          description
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
