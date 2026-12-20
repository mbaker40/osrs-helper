import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import { GraphQLError, type GraphQLFormattedError, type ValidationRule } from 'graphql';

/**
 * Query fields that make one upstream request per distinct argument (a player name or an item
 * id). Aliases let one operation ask for any number of them, so the count is capped per
 * operation. The client asks for at most one of each.
 */
export const PER_KEY_UPSTREAM_FIELDS = new Set([
  'hiscores',
  'xpHistory',
  'itemSeries',
  'itemGuideHistory',
]);

export const MAX_UPSTREAM_LOOKUPS = 4;

/**
 * Rejects a document that selects the fields above more than `max` times in total. Every field
 * node in the document is counted, fragments included, which is an upper bound: no field returns
 * `Query`, so a fragment on it can only be spread at the root.
 */
export function upstreamLookupLimit(max = MAX_UPSTREAM_LOOKUPS): ValidationRule {
  return (context) => {
    let count = 0;
    let reported = false;
    return {
      Field(node) {
        if (!PER_KEY_UPSTREAM_FIELDS.has(node.name.value)) return;
        count += 1;
        if (count > max && !reported) {
          reported = true;
          context.reportError(
            new GraphQLError(
              `An operation may ask for at most ${max} player or item lookups (hiscores, xpHistory, itemSeries, itemGuideHistory).`,
              { nodes: [node] },
            ),
          );
        }
      },
    };
  };
}

/**
 * Unexpected errors keep their detail in the server log only: their messages can carry file
 * paths or upstream URLs. Errors the resolvers raise on purpose (with a code) pass through.
 */
export function formatError(
  formatted: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  if (formatted.extensions?.code !== 'INTERNAL_SERVER_ERROR') return formatted;
  console.error(error);
  return {
    message: 'Internal server error',
    ...(formatted.locations ? { locations: formatted.locations } : {}),
    ...(formatted.path ? { path: formatted.path } : {}),
    extensions: { code: 'INTERNAL_SERVER_ERROR' },
  };
}

/** Headers sent on every response. */
export const COMMON_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000',
};

/**
 * The built client loads every script, font and icon from its own origin. Mantine and charts
 * set inline styles, so styles allow 'unsafe-inline'; scripts do not.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * Apollo options for the public server. Stack traces never leave the server. In production the
 * schema explorer (Sandbox landing page) and introspection are off; the client is generated from
 * schema.graphql and needs neither.
 */
export function hardenedApolloOptions(production: boolean) {
  return {
    includeStacktraceInErrorResponses: false,
    introspection: !production,
    formatError,
    validationRules: [upstreamLookupLimit()],
    plugins: production ? [ApolloServerPluginLandingPageDisabled()] : [],
  };
}
