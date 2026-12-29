// Service Worker — Bata, Takbo!
// Network first for the shell. Cache versioned assets on demand.

// Bump on every code-changing deploy so clients evict stale caches.
const CACHE_NAME = 'bata-takbo-v19';

// Cache chapter content on demand, without competing with the first play.
const STATIC_ASSETS = [
  // App Shell & Manifests
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
  '/icons.svg',
  '/icons/icon-32.png',
  '/assets/ui/main-title.png',
];

// Install — pre-cache core resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[Service Worker] Pre-caching core game assets...');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate — wipe older caches securely
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => {
        return Promise.all(
          keys.map((key) => {
            if (key.startsWith('bata-takbo-') && key !== CACHE_NAME) {
              console.log('[Service Worker] Deleting obsolete cache:', key);
              return caches.delete(key);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Bypass Vite development/HMR hot-reloads and WebSockets
  if (
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@id/') ||
    url.pathname.includes('hot-update') ||
    url.search.includes('vite') ||
    event.request.headers.get('Upgrade') === 'websocket'
  ) return;

  // Bypass API and local backend routes — always fetch live
  if (['/auth', '/api', '/leaderboard', '/admin', '/health'].some(p => url.pathname.startsWith(p))) return;

  // Bypass Vite dev module URLs entirely — these have STABLE filenames but
  // changing content, so any caching strategy eventually serves stale or
  // broken JS (module MIME errors after rebuilds). Dev always hits network.
  if (url.pathname.startsWith('/src/') || url.pathname.startsWith('/node_modules/')) return;

  // Media files (audio/video) range request support
  if (event.request.headers.has('range')) return;
  const isMedia = url.pathname.endsWith('.mp3') || url.pathname.endsWith('.mp4');
  if (isMedia) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(event.request).then(cached => {
          if (cached) return cached;
          return fetch(event.request).then(response => {
            if (response.status === 200) {
              cache.put(event.request, response.clone());
            }
            return response;
          }).catch(() => caches.match(event.request));
        })
      )
    );
    return;
  }

  // HTML pages — network first (always get latest app shell)
  if (url.pathname === '/' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Versioned cache. Reuse downloaded chapters until the next cache bump.
  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(event.request).then(cached => {
        if (cached) return cached;

        // On cache miss, perform standard network request
        return fetch(event.request).then(response => {
          if (response && response.status === 200) {
            cache.put(event.request, response.clone());
          }
          return response;
        });
      })
    )
  );
});
