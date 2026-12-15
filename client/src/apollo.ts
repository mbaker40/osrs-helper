import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

// In development Vite proxies /graphql to the server on :4000 (see vite.config.ts).
export const client = new ApolloClient({
  link: new HttpLink({ uri: import.meta.env.VITE_GRAPHQL_URL ?? '/graphql' }),
  cache: new InMemoryCache({
    // Plans and prices are keyed by their query's variables, not by ids; keep them nested
    // under the query instead of normalizing.
    typePolicies: {
      Plan: { keyFields: false },
      ItemPrice: { keyFields: false },
    },
  }),
});
