const SHELL_CACHE = 'mc-neon-shell-v10';
const MEDIA_CACHE = 'mc-neon-media-v3';

const SHELL_EXT = /\.(?:html|js|css|webmanifest)$/i;
const MEDIA_EXT = /\.(?:glb|mp3|png|webp|jpg)$/i;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL_CACHE));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(
            (k) =>
              (k.startsWith('mc-neon-shell-') && k !== SHELL_CACHE) ||
              (k.startsWith('mc-neon-media-') && k !== MEDIA_CACHE)
          )
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Persistent media cache: cache-first + silent background refresh
  if (MEDIA_EXT.test(url.pathname)) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        const netPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => null);
        return hit || (await netPromise) || Response.error();
      })
    );
    return;
  }

  // App shell cache: network-first so updates land immediately
  if (url.pathname === '/' || SHELL_EXT.test(url.pathname)) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req);
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        } catch {
          return (await cache.match(req)) || Response.error();
        }
      })
    );
  }
});
