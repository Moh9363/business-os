// Service worker minimal (PWA).
// Objectif : mise en cache de base + page d'accueil joignable hors-ligne.
// La file d'attente hors-ligne du POS (IndexedDB, synchronisation des ventes
// cash) reste à implémenter — voir README.md. Ne pas mettre en cache les
// routes /dashboard, /pos ou /api : elles doivent toujours passer par le réseau.

const CACHE_NAME = "business-os-v1";
const CORE_ASSETS = ["/", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;
  if (url.pathname.startsWith("/dashboard") || url.pathname.startsWith("/pos") || url.pathname.startsWith("/api")) {
    return;
  }
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then((cached) => cached ?? caches.match("/"))),
  );
});
