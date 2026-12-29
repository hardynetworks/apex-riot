// Minimal service worker: makes the game installable and caches the app shell.
// Game data always comes live from the server; nothing about a race is cached.
const CACHE = 'apex-riot-v1';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html', './manifest.webmanifest', './art/icon-512.png', './art/logo.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // drop caches from older versions
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // network first, fall back to the cache when offline
  e.respondWith(
    fetch(e.request)
      .then(r => {
        if (r.status === 200 && !u.pathname.includes('/api/')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return r;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match(new URL('index.html', self.registration.scope).href))),
  );
});
