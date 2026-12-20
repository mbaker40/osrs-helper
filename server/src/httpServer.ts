import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HeaderMap, type ApolloServer, type BaseContext } from '@apollo/server';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { COMMON_HEADERS, CONTENT_SECURITY_POLICY } from './security.js';

/**
 * One HTTP server for GraphQL and, once `pnpm --filter client build` has run, the built client.
 * In development client/dist does not exist and Vite serves the client, proxying /graphql here.
 * In production (Railway) this serves both from one origin, so the client needs no CORS setup.
 */

const GRAPHQL_PATH = '/graphql';
const MAX_BODY_BYTES = 1_000_000;
const CLIENT_DIST = fileURLToPath(new URL('../../client/dist/', import.meta.url));
const ASSETS_DIR = join(CLIENT_DIST, 'assets') + sep;

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function startHttpServer<TContext extends BaseContext>(
  apollo: ApolloServer<TContext>,
  options: { port: number; context: () => Promise<TContext> },
): Promise<{ servesClient: boolean }> {
  const servesClient = existsSync(join(CLIENT_DIST, 'index.html'));

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    for (const [key, value] of Object.entries(COMMON_HEADERS)) res.setHeader(key, value);
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === GRAPHQL_PATH) return handleGraphQL(req, res, url);
    if (servesClient) return serveClient(req, res, url.pathname);
    sendText(res, 404, 'Not found');
  };

  const handleGraphQL = async (
    req: IncomingMessage,
    res: ServerResponse,
    url: URL,
  ): Promise<void> => {
    const raw = await readBody(req);
    let body: unknown;
    if (raw !== undefined && /\bjson\b/i.test(req.headers['content-type'] ?? '')) {
      try {
        body = JSON.parse(raw);
      } catch {
        throw new HttpError(400, 'Invalid JSON body');
      }
    }

    const headers = new HeaderMap();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }
    const abort = new AbortController();
    res.once('close', () => {
      if (!res.writableFinished) abort.abort();
    });

    const response = await apollo.executeHTTPGraphQLRequest({
      httpGraphQLRequest: {
        method: (req.method ?? 'GET').toUpperCase(),
        headers,
        search: url.search,
        body,
        signal: abort.signal,
      },
      context: options.context,
    });

    for (const [key, value] of response.headers) res.setHeader(key, value);
    res.statusCode = response.status ?? 200;
    if (response.body.kind === 'complete') {
      res.end(response.body.string);
      return;
    }
    for await (const chunk of response.body.asyncIterator) res.write(chunk);
    res.end();
  };

  const httpServer = createServer((req, res) => {
    handle(req, res).catch((err: unknown) => {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      if (res.headersSent) res.destroy();
      else sendText(res, status, err instanceof HttpError ? err.message : 'Internal server error');
    });
  });

  apollo.addPlugin(ApolloServerPluginDrainHttpServer({ httpServer }));
  await apollo.start();
  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(options.port, resolve);
  });
  return { servesClient };
}

async function readBody(req: IncomingMessage): Promise<string | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large');
    chunks.push(chunk);
  }
  return size === 0 ? undefined : Buffer.concat(chunks).toString('utf8');
}

function serveClient(req: IncomingMessage, res: ServerResponse, pathname: string): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendText(res, 405, 'Method not allowed');
    return;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(400, 'Bad request');
  }
  const requested = normalize(join(CLIENT_DIST, decoded));
  if (!requested.startsWith(CLIENT_DIST)) throw new HttpError(404, 'Not found');

  // Deep links such as /skills/mining have no extension and get the SPA shell; a missing
  // file with an extension (a stale asset hash) is a real 404.
  const file = isFile(requested)
    ? requested
    : extname(decoded) === ''
      ? join(CLIENT_DIST, 'index.html')
      : null;
  if (!file) throw new HttpError(404, 'Not found');

  res.statusCode = 200;
  res.setHeader('Content-Type', CONTENT_TYPES[extname(file)] ?? 'application/octet-stream');
  if (extname(file) === '.html') res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  // Vite fingerprints everything under assets/; everything else must revalidate.
  res.setHeader(
    'Cache-Control',
    file.startsWith(ASSETS_DIR) ? 'public, max-age=31536000, immutable' : 'no-cache',
  );
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(file)
    .on('error', (err) => {
      console.error(err);
      res.destroy();
    })
    .pipe(res);
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function sendText(res: ServerResponse, status: number, message: string): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(message);
}
