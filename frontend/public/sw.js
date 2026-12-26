const CACHE_NAME = 'balse-orbit-shell-v1';
const BASE = new URL('./', self.location.href);
const SHELL = [new URL('./', self.location.href).href, new URL('./manifest.webmanifest', self.location.href).href, new URL('./favicon.png', self.location.href).href, new URL('./balse-orbit-icon-512.png', self.location.href).href];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('balse-orbit-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) { const copy = response.clone(); void caches.open(CACHE_NAME).then(cache => cache.put(SHELL[0], copy)); }
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match(SHELL[0])) || Response.error()));
    return;
  }
  if (url.pathname.includes('/assets/') || url.pathname.endsWith('/favicon.png') || url.pathname.endsWith('/manifest.webmanifest')) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok && url.pathname.startsWith(BASE.pathname)) { const copy = response.clone(); void caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
      return response;
    })));
  }
});
