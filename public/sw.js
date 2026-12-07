/*
 * Clear Now Now service worker. Keeps the app installable and shows a friendly page when the
 * phone is offline. It never stores client files, quotes or account pages: everything else
 * always comes fresh from the server.
 */
const CACHE = "cnn-shell-v1";
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const OFFLINE = `${BASE}/offline.html`;
const SHELL = [OFFLINE, `${BASE}/icon-192.png`];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  e.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
});
