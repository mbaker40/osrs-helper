/**
 * Cap for caches keyed by something a visitor picks (a player name, an item id), so a stream of
 * distinct keys cannot grow memory without bound.
 */
export const MAX_KEYED_ENTRIES = 2_000;

/** Small in-memory TTL cache that also shares in-flight requests, so ten resolvers asking for
 * prices at once trigger one network call. */
export class TtlCache<T> {
  private entries = new Map<string, { value: T; expires: number }>();
  private inflight = new Map<string, Promise<T>>();

  /**
   * @param maxEntries Keep at most this many values, dropping the oldest first. For caches
   *   keyed by time (one entry per hour or day), which would otherwise grow forever.
   */
  constructor(
    private ttlMs: number,
    private now: () => number = Date.now,
    private maxEntries = Infinity,
  ) {}

  async get(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && hit.expires > this.now()) return hit.value;
    const pending = this.inflight.get(key);
    if (pending) return pending;
    const p = load()
      .then((value) => {
        this.entries.delete(key);
        this.entries.set(key, { value, expires: this.now() + this.ttlMs });
        while (this.entries.size > this.maxEntries) {
          const oldest = this.entries.keys().next().value;
          if (oldest === undefined) break;
          this.entries.delete(oldest);
        }
        return value;
      })
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
  }

  clear() {
    this.entries.clear();
  }
}
