/* ÉquiSavoir — service worker PWA hors-ligne (M-ESV-R8, CC-15 S179).
   Site mono-page statique (index.html auto-portant). Stratégie :
   - navigation (HTML) : network-first + repli cache (en ligne = toujours à jour ; hors-ligne = shell caché) ;
   - autres GET same-origin (manifest, icône) : cache-first ;
   - jamais de cache des requêtes non-GET ni cross-origin (mailto, externes).
   Aucune donnée personnelle mise en cache : seul l'app-shell statique l'est. */
'use strict';
const CACHE = 'equisavoir-shell-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // laisse passer mailto / externes

  if (req.mode === 'navigate') {
    // réseau d'abord, repli sur le shell caché hors-ligne
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // autres ressources same-origin : cache d'abord, puis réseau (et on met en cache)
  e.respondWith(
    caches.match(req).then((cached) =>
      cached ||
      fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached)
    )
  );
});
