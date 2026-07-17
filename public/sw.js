// Minimal service worker: enables "Add to Home Screen" and serves the app
// shell from cache so it opens instantly / works offline for cached pages.
// Financial data (API calls) is always fetched fresh from the network.
const CACHE = "budget-v1";
const SHELL = ["/", "/transactions", "/manifest.json", "/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Never cache API/auth responses — always hit the network.
  if (url.pathname.startsWith("/api/")) return;

  // Cache-first for same-origin GETs, falling back to network.
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request)
            .then((res) => {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
              return res;
            })
            .catch(() => cached)
      )
    );
  }
});
