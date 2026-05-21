/* FinanceTracker Service Worker */
const CACHE_NAME = 'ft-cache-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
];

/* Install: cache static shell */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

/* Activate: remove old caches */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

/* Fetch: network-first for API, cache-first for assets */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  /* API calls — network only (we queue failures in app) */
  if (url.pathname.startsWith('/api')) {
    event.respondWith(fetch(event.request));
    return;
  }

  /* Static assets — cache first, fall back to network */
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response.ok && event.request.method === 'GET') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});

/* Background Sync */
self.addEventListener('sync', (event) => {
  if (event.tag === 'ft-sync-queue') {
    event.waitUntil(processSyncQueue());
  }
});

async function processSyncQueue() {
  const clients = await self.clients.matchAll({ type: 'window' });
  for (const client of clients) {
    client.postMessage({ type: 'SW_SYNC_REQUESTED' });
  }
}

/* Push Notifications */
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'FinanceTracker', {
      body: data.body ?? '',
      icon: '/favicon.ico',
      badge: '/favicon.ico',
    })
  );
});
