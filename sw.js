const SHELL_CACHE = 'mc-neon-shell-v38';
const MEDIA_CACHE = 'mc-neon-media-v14';
const CDN_CACHE = 'mc-neon-cdn-v1';

const SHELL_EXT = /\.(?:html|js|css|json|glb|webmanifest)$/i;
const MEDIA_EXT = /\.(?:mp3|png|webp|jpg)$/i;
const PINNED_CDN_HOSTS = new Set(['cdn.jsdelivr.net', 'www.gstatic.com']);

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
              (k.startsWith('mc-neon-media-') && k !== MEDIA_CACHE) ||
              (k.startsWith('mc-neon-cdn-') && k !== CDN_CACHE)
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

  // Cache pinned third-party CDN modules (Three.js, simplex-noise, Firebase SDK) for offline launch
  if (url.origin !== self.location.origin) {
    if (PINNED_CDN_HOSTS.has(url.hostname) && (url.pathname.startsWith('/npm/') || url.pathname.startsWith('/firebasejs/'))) {
      event.respondWith(
        caches.open(CDN_CACHE).then(async (cache) => {
          const hit = await cache.match(req);
          if (hit) return hit;
          try {
            const res = await fetch(req);
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          } catch {
            return Response.error();
          }
        })
      );
    }
    return;
  }

  // Persistent media cache: cache-first + silent background refresh
  if (MEDIA_EXT.test(url.pathname)) {
    let netPromise;
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        netPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => null);
        if (hit) {
          event.waitUntil(netPromise);
          return hit;
        }
        return (await netPromise) || Response.error();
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
          return (await cache.match(req, { ignoreSearch: url.pathname === '/' })) || Response.error();
        }
      })
    );
  }
});
