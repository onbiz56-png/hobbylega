// Network-only service worker. The previous worker could keep an outdated
// installed-PWA shell alive after deployments; static assets should always
// follow the currently served index.html instead.
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith('hobbyleague-'))
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});
