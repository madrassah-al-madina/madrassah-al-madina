const CACHE_NAME = 'madina-shell-v54-public-enrollment';
const APP_SHELL = [
  './', './index.html', './inscription.html', './style.css', './app.js', './stories-content.js',
  './features.js', './school.js', './auth.js', './manifest.webmanifest',
  './apple-touch-icon.png?v=20261209-icon-v2',
  './icon.svg?v=20261209-icon-v2',
  './icon.svg?v=20261209-icon-v2',
  './icon-192.png?v=20261201-pwa-install-v2',
  './android-icon-square.svg?v=20261209-icon-v2',
  './madina-logo.svg?v=20261205-logo-v1',\n  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  './installation-guide.svg?v=20261205-samsung-guide-v1'
];
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('push', event => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { body: event.data ? event.data.text() : '' };
  }
  const title = payload.title || 'Madrassah Al Madina';
  const options = {
    body: payload.body || 'Tu as une nouvelle notification.',
    icon: './icon-192.png?v=20261201-pwa-install-v2',
    badge: './icon-192.png?v=20261201-pwa-install-v2',
    data: { url: payload.url || './' },
    tag: payload.tag || 'madina-notification'
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data && event.notification.data.url || './', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const client of list) {
      if (client.url.startsWith(self.location.origin) && 'focus' in client) {
        client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});

const SUPABASE_SCRIPT = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(async cache => {
    // Une ressource manquante ne doit pas empêcher toute l'installation du service worker.
    await Promise.allSettled(APP_SHELL.map(resource => cache.add(resource)));
    try { await cache.add(SUPABASE_SCRIPT); } catch (error) {
      console.warn('[Madrassah] Bibliothèque Supabase non mise en cache :', error);
    }
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('madina-shell-') && key !== CACHE_NAME).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;

  // Textes du Coran et traductions : cache utilisable hors connexion après une première lecture.
  if (url.hostname === 'api.alquran.cloud' && url.pathname.startsWith('/v1/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      const refresh = fetch(request).then(response => {
        if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
        return response;
      }).catch(() => null);
      if (cached) {
        event.waitUntil(refresh.then(() => {}));
        return cached;
      }
      return (await refresh) || Response.error();
    })());
    return;
  }

  // Les récitations audio déjà écoutées restent disponibles hors connexion si le navigateur les a mises en cache.
  if (url.hostname.endsWith('islamic.network') && url.pathname.includes('/quran/audio/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === 'opaque')) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        return Response.error();
      }
    })());
    return;
  }
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/npm/@supabase/supabase-js/')) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response && response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone())).catch(() => {});
      return response;
    })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/rest/') || url.pathname.includes('/auth/') || url.pathname.includes('/functions/')) return;
  // Toujours demander les fichiers de l'application au serveur en premier :
  // cela évite de servir une ancienne version après une longue absence.
  event.respondWith(fetch(request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
    }
    return response;
  }).catch(async () => {
    const exact = await caches.match(request);
    if (exact) return exact;
    const fallback = await caches.match(url.pathname);
    if (fallback) return fallback;
    if (request.mode === 'navigate') return caches.match('./index.html');
    return Response.error();
  }));
});
