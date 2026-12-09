/*
 * ProjectGame shell worker (D20).
 *
 * The app shell and its static files are cached so an installed game can boot
 * without a network round trip. Navigations are network-first: a new deployment
 * replaces index.html (and therefore its hashed assets) on the next launch.
 * Gameplay state never lives here; the simulation is the only authority.
 */

const VERSION = 'v2';
const CACHE = `projectgame-shell-${VERSION}`;
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/fonts/barlow-400.woff2',
  '/fonts/barlow-500.woff2',
  '/fonts/barlow-600.woff2',
  '/fonts/barlow-700.woff2',
  '/fonts/barlow-800.woff2',
  '/fonts/barlow-condensed-600.woff2',
  '/fonts/barlow-condensed-700.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // A navigation must never be served from a stale shell while the network is
  // reachable. Offline still gets the last known shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(async () => (await caches.match('/index.html')) ?? Response.error()),
    );
    return;
  }

  // Vite assets are content-hashed; fonts and icons are stable. Cache-first,
  // then refresh the copy in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
