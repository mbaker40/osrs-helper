import { graphql } from '../gql';

/** Operations for the Grand Exchange pages. */

export const ItemSearchQuery = graphql(`
  query ItemSearch($query: String!, $limit: Int) {
    itemSearch(query: $query, limit: $limit) {
      id
      name
      members
      latest {
        high
        low
      }
    }
  }
`);

export const ItemQuery = graphql(`
  query Item($id: Int!) {
    item(id: $id) {
      id
      name
      examine
      members
      limit
      highAlch
      latest {
        high
        low
        highTime
        lowTime
      }
      fiveMinute {
        ...PriceAverageFields
      }
      oneHour {
        ...PriceAverageFields
      }
    }
  }

  fragment PriceAverageFields on PriceAverage {
    avgHigh
    avgLow
    highVolume
    lowVolume
  }
`);

export const ItemSeriesQuery = graphql(`
  query ItemSeries($id: Int!, $lookback: Lookback) {
    itemSeries(id: $id, lookback: $lookback) {
      timestamp
      avgHigh
      avgLow
      highVolume
      lowVolume
    }
  }
`);
