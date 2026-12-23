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

export const BotWatchQuery = graphql(`
  query BotWatch(
    $kind: BotWatchKind
    $lookback: TrendLookback
    $minDecline: Float
    $minDailyVolume: Int
    $confirmedOnly: Boolean
  ) {
    botWatch(
      kind: $kind
      lookback: $lookback
      minDecline: $minDecline
      minDailyVolume: $minDailyVolume
      confirmedOnly: $confirmedOnly
    ) {
      kind
      lookback
      recentFrom
      baselineFrom
      evidenceWrittenAt
      syncedAt
      rows {
        itemId
        name
        members
        price
        baselinePrice
        change
        dailyVolume
        volumeChange
        alchFloor
        floorGap
        shopFloor
        shopFloorShop
        shopFloorHard
        shopFloorGap
        signals
        sourceCount
        sources {
          kind
          id
          name
          wikiUrl
          level
          skill
          rarity
          quantity
          slayerLevel
          botted
        }
      }
      evidence {
        ...BotEvidenceFields
      }
      sources {
        label
        url
      }
    }
  }
`);

export const BotEvidenceFragment = graphql(`
  fragment BotEvidenceFields on BotEvidence {
    title
    skill
    sources {
      kind
      id
      name
    }
    itemNames
    evidence
    sourceUrl
    sourceDate
    estimated
    historical
    fallingItems
  }
`);

export const BotWatchSourceQuery = graphql(`
  query BotWatchSource($kind: SourceKind!, $id: String!, $lookback: TrendLookback) {
    botWatchSource(kind: $kind, id: $id, lookback: $lookback) {
      kind
      id
      name
      wikiUrl
      level
      skill
      slayerLevel
      members
      lookback
      recentFrom
      baselineFrom
      syncedAt
      items {
        itemId
        name
        members
        limit
        rarity
        quantity
        chance
        level
        perAction
        gpPerAction
        price
        baselinePrice
        change
        dailyVolume
        volumeChange
        alchFloor
        floorGap
        shopFloor
        shopFloorShop
        shopFloorHard
        shopFloorGap
        signals
        sourceCount
        botted
      }
      evidence {
        ...BotEvidenceFields
      }
      sources {
        label
        url
      }
    }
  }
`);

export const BotWatchHistoryQuery = graphql(`
  query BotWatchHistory($itemIds: [Int!]!) {
    botWatchHistory(itemIds: $itemIds) {
      itemId
      percentile
      low
      high
      volumeRatio
      trend
      signals
    }
  }
`);

export const BotWatchSearchQuery = graphql(`
  query BotWatchSearch($query: String!) {
    botWatchSearch(query: $query, limit: 20) {
      kind
      id
      name
      level
      skill
    }
  }
`);

export const ItemGuideHistoryQuery = graphql(`
  query ItemGuideHistory($id: Int!) {
    itemGuideHistory(id: $id) {
      timestamp
      price
      volume
    }
  }
`);

export const BotMarketHistoryQuery = graphql(`
  query BotMarketHistory {
    botMarketHistory {
      writtenAt
      banWaves {
        date
        title
        sourceUrl
        estimated
      }
      caseStudies {
        title
        date
        items
        activity
        whatHappened
        sourceUrl
        sourceKind
        estimated
      }
      patterns
    }
  }
`);

export const PriceJumpsQuery = graphql(`
  query PriceJumps(
    $window: JumpWindow
    $direction: JumpDirection
    $minChange: Float
    $minDailyVolume: Int
    $minPrice: Float
  ) {
    priceJumps(
      window: $window
      direction: $direction
      minChange: $minChange
      minDailyVolume: $minDailyVolume
      minPrice: $minPrice
    ) {
      window
      direction
      buckets
      bucketSeconds
      recentStart
      baselineFrom
      baselineTo
      total
      newsAvailable
      sourcesSyncedAt
      rows {
        itemId
        name
        members
        limit
        price
        baselinePrice
        change
        current
        latestHigh
        latestLow
        spread
        dailyVolume
        baselineDailyVolume
        volumeRatio
        startedAt
        startedBefore
        peakPrice
        peakAt
        kept
        state
        cause
        signals
        sparkline
        sources {
          kind
          id
          name
          rarity
          botted
        }
        sourceCount
        sourceMove {
          source {
            kind
            id
            name
          }
          movers {
            itemId
            name
            change
          }
          moved
          traded
        }
        events {
          ...JumpEventFields
        }
      }
      events {
        ...JumpEventFields
      }
      sources {
        label
        url
      }
    }
  }

  fragment JumpEventFields on JumpEvent {
    kind
    date
    title
    url
    category
    estimated
  }
`);

export const WatchlistQuery = graphql(`
  query Watchlist($view: WatchView, $minDailyVolume: Int, $minPrice: Float) {
    watchlist(view: $view, minDailyVolume: $minDailyVolume, minPrice: $minPrice) {
      view
      minDailyVolume
      minPrice
      total
      marketLevel
      historySyncedAt
      historyItems
      seasonDays
      weekFrom
      weekTo
      sources {
        label
        url
      }
      rows {
        itemId
        name
        members
        limit
        price
        weekChange
        dayChange
        dailyVolume
        normalDailyVolume
        volumeVsNormal
        rangePosition
        relativePosition
        rangeLow
        rangeHigh
        latestHigh
        latestLow
        spread
        score
        rating
        reasons
        related {
          itemId
          name
          change
        }
        season {
          start
          meanExcess
          agreeing
          years
          perYear {
            year
            excess
          }
        }
        sparkline
        baselinePrice
        botted
      }
    }
  }
`);

export const ItemRatingsQuery = graphql(`
  query ItemRatings($itemIds: [Int!]!) {
    itemRatings(itemIds: $itemIds) {
      itemId
      rating
      unrated
      score
      reasons
      hasRange
      weekChange
      dayChange
      volumeVsNormal
      relativePosition
      related {
        itemId
        name
        change
      }
      season {
        start
        meanExcess
        agreeing
        years
      }
      seasonDays
    }
  }
`);
