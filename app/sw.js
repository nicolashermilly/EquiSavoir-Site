/* ÉquiSavoir — Service Worker (PWA offline app-shell) — carte M-ESV-R8 (CC-7#50716, S179).
   L'app est un fichier HTML autonome (CSS/JS/images en ligne) : mettre le shell en cache suffit
   pour un fonctionnement hors connexion complet. Aucune donnee utilisateur en cache. */
const VERSION = 'equisavoir-v1-2026-12-02';
const SHELL = [
  './equisavoir-public.html',
  './manifest.webmanifest',
  './equisavoir-192.png',
  './equisavoir-512.png',
  './equisavoir-maskable-512.png',
  './equisavoir-icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      // addAll est atomique : si une ressource optionnelle manque, on n'echoue pas l'install.
      .then((cache) => Promise.allSettled(SHELL.map((u) => cache.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // ne gere que le meme origine

  // Une navigation (ouverture / rechargement) sert toujours le shell, meme hors connexion.
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./equisavoir-public.html').then(
        (cached) => cached || fetch(req).catch(() => caches.match('./equisavoir-public.html'))
      )
    );
    return;
  }

  // Sinon : cache d'abord, repli reseau (et on met en cache les reponses valides same-origin).
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
