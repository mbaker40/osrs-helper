export type Fetch = typeof fetch;

export const USER_AGENT =
  process.env.OSRS_HELPER_USER_AGENT ?? 'osrs-helper (github.com/mbaker40/osrs-helper)';

export class UpstreamError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

export interface GetOptions {
  timeoutMs?: number;
  /** Extra request headers, e.g. an API key. The User-Agent is always sent. */
  headers?: Record<string, string>;
}

/**
 * GET a URL as JSON with the descriptive User-Agent the OSRS Wiki asks for. The body is
 * returned as `unknown`: every source validates the shape it needs.
 */
export async function getJson(
  fetchImpl: Fetch,
  url: string,
  { timeoutMs = 10_000, headers = {} }: GetOptions = {},
): Promise<unknown> {
  const res = await fetchImpl(url, {
    // No Accept header: the OSRS Hiscores answer 502 when one asks for application/json.
    headers: { ...headers, 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new UpstreamError(`${new URL(url).host} answered ${res.status}`, res.status);
  const body: unknown = await res.json();
  return body;
}

/* ---------- small readers for untyped upstream JSON ---------- */

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const asRecord = (v: unknown): Record<string, unknown> => (isRecord(v) ? v : {});

export const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** A finite number, or null. Strings are not coerced. */
export const numOrNull = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);
