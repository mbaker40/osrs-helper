import { readFileSync } from 'node:fs';
import { ApolloServer } from '@apollo/server';
import { describe, expect, it } from 'vitest';
import { createSources, type Context } from '../src/context.js';
import { resolvers } from '../src/resolvers.js';
import { hardenedApolloOptions, MAX_UPSTREAM_LOOKUPS } from '../src/security.js';
import { TtlCache } from '../src/sources/cache.js';
import { emptyLoaders, mockFetch } from './helpers.js';

const typeDefs = readFileSync(new URL('../src/schema.graphql', import.meta.url), 'utf8');

const hiscoresBody = {
  skills: [{ id: 0, name: 'Overall', rank: 1, level: 2376, xp: 4_600_000_000 }],
  activities: [],
};

async function run(query: string, production = true) {
  const m = mockFetch((url) => (url.host === 'secure.runescape.com' ? hiscoresBody : undefined));
  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    ...hardenedApolloOptions(production),
  });
  const res = await server.executeOperation(
    { query },
    { contextValue: { sources: createSources(m.fetch), snapshots: emptyLoaders() } },
  );
  if (res.body.kind !== 'single') throw new Error('expected a single result');
  return { ...res.body.singleResult, calls: m.calls };
}

const lookups = (n: number) =>
  `{ ${Array.from({ length: n }, (_, i) => `p${i}: hiscores(username: "Player ${i}") { username }`).join(' ')} }`;

describe('hardened Apollo options', () => {
  it('allows up to the lookup limit in one operation', async () => {
    const r = await run(lookups(MAX_UPSTREAM_LOOKUPS));
    expect(r.errors).toBeUndefined();
    expect(r.calls).toHaveLength(MAX_UPSTREAM_LOOKUPS);
  });

  it('rejects aliased lookups past the limit before any upstream call', async () => {
    const r = await run(lookups(MAX_UPSTREAM_LOOKUPS + 1));
    expect(r.errors?.[0]?.message).toMatch(/at most 4 player or item lookups/);
    expect(r.calls).toHaveLength(0);
  });

  it('counts lookups inside fragments', async () => {
    const r = await run(
      `{ ...F } fragment F on Query { ${lookups(MAX_UPSTREAM_LOOKUPS + 1).slice(1, -1)} }`,
    );
    expect(r.errors?.[0]?.message).toMatch(/lookups/);
    expect(r.calls).toHaveLength(0);
  });

  it('never sends stack traces', async () => {
    const r = await run('{ nope }', false);
    expect(r.errors?.[0]?.extensions?.stacktrace).toBeUndefined();
  });

  it('turns introspection off in production only', async () => {
    expect((await run('{ __schema { queryType { name } } }', true)).errors).toBeDefined();
    expect((await run('{ __schema { queryType { name } } }', false)).errors).toBeUndefined();
  });

  it('masks unexpected errors but keeps deliberate ones', async () => {
    const server = new ApolloServer({
      typeDefs: 'type Query { boom: String }',
      resolvers: {
        Query: {
          boom: () => {
            throw new Error("ENOENT: no such file or directory, open '/home/someone/secret.json'");
          },
        },
      },
      ...hardenedApolloOptions(true),
    });
    const original = console.error;
    console.error = () => {};
    try {
      const res = await server.executeOperation({ query: '{ boom }' });
      if (res.body.kind !== 'single') throw new Error('expected a single result');
      expect(res.body.singleResult.errors?.[0]).toMatchObject({
        message: 'Internal server error',
        extensions: { code: 'INTERNAL_SERVER_ERROR' },
      });
      expect(JSON.stringify(res.body.singleResult.errors)).not.toContain('/home/someone');
    } finally {
      console.error = original;
    }

    const r = await run('{ hiscores(username: "not a valid name!") { username } }');
    expect(r.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
    expect(r.errors?.[0]?.message).toMatch(/1–12 letters/);
  });
});

describe('TtlCache maxEntries', () => {
  it('drops the oldest key once full', async () => {
    const cache = new TtlCache<number>(60_000, Date.now, 2);
    let loads = 0;
    const load = async () => ++loads;
    await cache.get('a', load);
    await cache.get('b', load);
    await cache.get('c', load);
    await cache.get('a', load); // evicted, loads again
    await cache.get('c', load); // still cached
    expect(loads).toBe(4);
  });
});
