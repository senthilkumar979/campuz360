// Campuz360 Shell service worker — bump CACHE_VERSION to invalidate stale static assets.
const CACHE_VERSION = 'v1';
const CACHE_NAME = `campuz360-shell-${CACHE_VERSION}`;

const PRECACHE_URLS = ['/offline.html', '/icon.svg', '/manifest.webmanifest'];
const EXCLUDED_PREFIXES = [
  '/nexus',
  '/flow',
  '/connect',
  '/sphere',
  '/residence',
  '/pulse',
  '/api',
  '/auth',
  '/_next/data',
];

function isExcludedPath(pathname) {
  return EXCLUDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isApprovedStaticAsset(pathname) {
  return PRECACHE_URLS.includes(pathname) || pathname.startsWith('/_next/static/');
}

function isCacheableResponse(response) {
  if (!response || !response.ok || response.type !== 'basic') return false;
  if (response.headers.has('set-cookie')) return false;
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  return !cacheControl.includes('no-store') && !cacheControl.includes('private');
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for all navigations; never cache HTML, fall back to offline.html when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const fallback = await caches.match('/offline.html');
        return fallback || new Response('Offline', { status: 503, statusText: 'Offline' });
      }),
    );
    return;
  }

  if (isExcludedPath(url.pathname) || !isApprovedStaticAsset(url.pathname)) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (isCacheableResponse(response)) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
