// Pour publier une mise à jour : changer VERSION
const VERSION = 'caisse-v1';
const FICHIERS = ['./', 'index.html', 'offline.html', 'style.css', 'app.js', 'commun/db.js', 'commun/regles.js',
  'donnees.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS))));

self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));

// Cache d'abord (pré-cache), réseau en secours, page hors ligne pour les navigations
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ||
    fetch(e.request).catch(() => (e.request.mode === 'navigate' ? caches.match('offline.html') : Response.error()))));
});

// L'utilisateur choisit le moment de la mise à jour
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
