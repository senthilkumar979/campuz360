import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const SW_PATH = path.resolve(__dirname, '../public/sw.js');
const ORIGIN = 'https://campuz360.test';

function createMockResponse(
  body: string,
  init: { status?: number; type?: ResponseType; headers?: Record<string, string> } = {},
) {
  const status = init.status ?? 200;
  return {
    ok: status >= 200 && status < 300,
    status,
    type: init.type ?? ('basic' as ResponseType),
    headers: new Headers(init.headers),
    body,
    clone: () => createMockResponse(body, init),
  };
}

function loadServiceWorker(fetchImpl: (req: { url: string }) => Promise<unknown>) {
  const store = new Map<string, Map<string, unknown>>();
  const listeners = new Map<string, (event: any) => void>();
  const getBucket = (name: string) => {
    let bucket = store.get(name);
    if (!bucket) store.set(name, (bucket = new Map()));
    return bucket;
  };
  const caches = {
    open: vi.fn(async (name: string) => ({
      addAll: vi.fn(async (urls: string[]) =>
        urls.forEach((u) => getBucket(name).set(`${ORIGIN}${u}`, createMockResponse(`cached:${u}`))),
      ),
      put: vi.fn(async (req: { url: string }, res: unknown) => getBucket(name).set(req.url, res)),
    })),
    keys: vi.fn(async () => [...store.keys()]),
    delete: vi.fn(async (name: string) => store.delete(name)),
    match: vi.fn(async (req: string | { url: string }) => {
      const key = typeof req === 'string' ? `${ORIGIN}${req}` : req.url;
      for (const bucket of store.values()) if (bucket.has(key)) return bucket.get(key);
      return undefined;
    }),
  };
  const selfMock = {
    location: { origin: ORIGIN },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
    addEventListener: (type: string, cb: (event: any) => void) => listeners.set(type, cb),
  };
  const code = fs.readFileSync(SW_PATH, 'utf8');
  new Function('self', 'caches', 'fetch', 'URL', 'Response', code)(
    selfMock,
    caches,
    fetchImpl,
    URL,
    createMockResponse,
  );
  const runLifecycle = async (type: 'install' | 'activate') => {
    let p: Promise<unknown> = Promise.resolve();
    listeners.get(type)?.({ waitUntil: (promise: Promise<unknown>) => (p = promise) });
    await p;
  };
  const dispatchFetch = async (req: { url: string; method?: string; mode?: string }) => {
    let responded: Promise<unknown> | undefined;
    listeners.get('fetch')?.({
      request: { method: req.method ?? 'GET', mode: req.mode ?? 'cors', url: req.url },
      respondWith: (promise: Promise<unknown>) => (responded = promise),
    });
    return responded ? await responded : undefined;
  };
  return { store, runLifecycle, dispatchFetch };
}

describe('public/sw.js', () => {
  it('precaches approved public assets on install and cleans obsolete caches on activate', async () => {
    const sw = loadServiceWorker(async () => createMockResponse('ok'));
    sw.store.set('campuz360-shell-v0', new Map([['stale', createMockResponse('old')]]));

    await sw.runLifecycle('install');
    const v1 = sw.store.get('campuz360-shell-v1');
    expect([...(v1?.keys() ?? [])]).toEqual([
      `${ORIGIN}/offline.html`,
      `${ORIGIN}/icon.svg`,
      `${ORIGIN}/manifest.webmanifest`,
    ]);

    await sw.runLifecycle('activate');
    expect(sw.store.has('campuz360-shell-v0')).toBe(false);
    expect(sw.store.has('campuz360-shell-v1')).toBe(true);
  });

  it('serves online navigations from network without caching HTML, and falls back to offline.html when offline', async () => {
    let online = true;
    const sw = loadServiceWorker(async (req) => {
      if (!online) throw new Error('NetworkError');
      return createMockResponse(`live:${req.url}`, { headers: { 'content-type': 'text/html' } });
    });
    await sw.runLifecycle('install');

    const homeRes: any = await sw.dispatchFetch({ url: `${ORIGIN}/`, mode: 'navigate' });
    const nexusRes: any = await sw.dispatchFetch({ url: `${ORIGIN}/nexus/directory`, mode: 'navigate' });
    expect(homeRes.body).toBe(`live:${ORIGIN}/`);
    expect(nexusRes.body).toBe(`live:${ORIGIN}/nexus/directory`);
    expect(sw.store.get('campuz360-shell-v1')?.has(`${ORIGIN}/`)).toBe(false);
    expect(sw.store.get('campuz360-shell-v1')?.has(`${ORIGIN}/nexus/directory`)).toBe(false);

    online = false;
    const offlineHome: any = await sw.dispatchFetch({ url: `${ORIGIN}/`, mode: 'navigate' });
    const offlineNexus: any = await sw.dispatchFetch({ url: `${ORIGIN}/nexus/directory`, mode: 'navigate' });
    expect(offlineHome.body).toBe('cached:/offline.html');
    expect(offlineNexus.body).toBe('cached:/offline.html');
  });

  it('caches only valid public /_next/static/* assets and rejects Set-Cookie, private, no-store, and excluded routes', async () => {
    const sw = loadServiceWorker(async (req) => {
      if (req.url.includes('cookie')) return createMockResponse('c', { headers: { 'set-cookie': 'sb=1' } });
      if (req.url.includes('private')) return createMockResponse('p', { headers: { 'cache-control': 'private' } });
      if (req.url.includes('nostore')) return createMockResponse('n', { headers: { 'cache-control': 'no-store' } });
      if (req.url.includes('error')) return createMockResponse('e', { status: 500 });
      return createMockResponse('js', { headers: { 'cache-control': 'public, max-age=31536000' } });
    });
    await sw.runLifecycle('install');

    await sw.dispatchFetch({ url: `${ORIGIN}/_next/static/chunks/app.js` });
    await sw.dispatchFetch({ url: `${ORIGIN}/_next/static/chunks/cookie.js` });
    await sw.dispatchFetch({ url: `${ORIGIN}/_next/static/chunks/private.js` });
    await sw.dispatchFetch({ url: `${ORIGIN}/_next/static/chunks/nostore.js` });
    await sw.dispatchFetch({ url: `${ORIGIN}/_next/static/chunks/error.js` });
    await sw.dispatchFetch({ url: `${ORIGIN}/_next/static/chunks/post.js`, method: 'POST' });
    await sw.dispatchFetch({ url: 'https://other.example/_next/static/chunks/x.js' });

    const bucket = sw.store.get('campuz360-shell-v1')!;
    expect(bucket.has(`${ORIGIN}/_next/static/chunks/app.js`)).toBe(true);
    expect(bucket.has(`${ORIGIN}/_next/static/chunks/cookie.js`)).toBe(false);
    expect(bucket.has(`${ORIGIN}/_next/static/chunks/private.js`)).toBe(false);
    expect(bucket.has(`${ORIGIN}/_next/static/chunks/nostore.js`)).toBe(false);
    expect(bucket.has(`${ORIGIN}/_next/static/chunks/error.js`)).toBe(false);
    expect(bucket.has(`${ORIGIN}/_next/static/chunks/post.js`)).toBe(false);

    expect(await sw.dispatchFetch({ url: `${ORIGIN}/nexus/api/session` })).toBeUndefined();
    expect(await sw.dispatchFetch({ url: `${ORIGIN}/api/health` })).toBeUndefined();
    expect(await sw.dispatchFetch({ url: `${ORIGIN}/_next/data/build/index.json` })).toBeUndefined();
  });
});
