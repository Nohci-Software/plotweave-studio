/* Plotweave Studio — service worker for the optional PWA install.
 *
 * Bump CACHE_VERSION whenever the app shell changes so installed clients
 * receive the new files. Navigation is network-first; static assets are
 * served from the cache and refreshed in the background.
 */
'use strict';

const CACHE_VERSION = 'plotweave-v3';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/i18n.js',
  './js/utils.js',
  './js/expr.js',
  './js/sample.js',
  './js/store.js',
  './js/graph.js',
  './js/database.js',
  './js/docs.js',
  './js/playtest.js',
  './js/account.js',
  './js/pwa.js',
  './js/home.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

const OFFLINE = new Response('Offline', {
  status: 503,
  statusText: 'Offline',
  headers: { 'Content-Type': 'text/plain; charset=utf-8' }
});

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(function (cache) { return cache.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE_VERSION ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function store(request, response) {
  if (!response || !response.ok) return response;
  const copy = response.clone();
  caches.open(CACHE_VERSION).then(function (cache) {
    cache.put(request, copy);
  }).catch(function () { /* storage may be unavailable */ });
  return response;
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const freshFirst = request.mode === 'navigate' || /\.(?:js|css|webmanifest)$/i.test(url.pathname);

  if (freshFirst) {
    event.respondWith(
      fetch(request)
        .then(function (response) { return store(request, response); })
        .catch(function () {
          return caches.match(request).then(function (cached) {
            if (cached) return cached;
            return request.mode === 'navigate' ? caches.match('./index.html') : OFFLINE;
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      const network = fetch(request).then(function (response) {
        return store(request, response);
      }).catch(function () { return null; });

      if (cached) {
        event.waitUntil(network);
        return cached;
      }

      return network.then(function (response) {
        return response || OFFLINE;
      });
    })
  );
});
