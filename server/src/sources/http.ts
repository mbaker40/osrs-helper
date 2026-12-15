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

/** GET a URL as JSON with the descriptive User-Agent the OSRS Wiki asks for. */
export async function getJson<T>(fetchImpl: Fetch, url: string, timeoutMs = 10_000): Promise<T> {
  const res = await fetchImpl(url, {
    // No Accept header: the OSRS Hiscores answer 502 when one asks for application/json.
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new UpstreamError(`${new URL(url).host} answered ${res.status}`, res.status);
  return (await res.json()) as T;
}
