// Faqat ochiq statik fayllar keshlanadi. API javoblari (shaxsiy ma'lumot) hech qachon keshlanmaydi.
const CACHE = 'travelmate-v2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const isStatic = url.origin === location.origin && (url.pathname === '/' || /^\/(assets|vendor)\/|\.html$/.test(url.pathname));
  if (event.request.method !== 'GET' || !isStatic) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true })),
  );
});
