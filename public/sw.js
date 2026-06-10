/*
 * DSP Driver — minimal service worker (Sprint A).
 *
 * Scope: registered with { scope: '/driver/' } so it only governs the driver
 * PWA, never the dispatcher web app. Strategy is network-first for the app
 * shell (always prefer fresh code/data), with a cache fallback so an installed
 * driver still gets the shell when briefly offline. API calls are never cached
 * — stale operational data would be dangerous. No offline writes (out of scope).
 */
const CACHE = 'dsp-driver-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api')) return; // never cache API responses

  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(request).then((m) => m || caches.match('/driver/home'))),
  );
});
