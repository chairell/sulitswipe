// Offline support: cache the app shell so it works at the counter even with weak signal.
const CACHE = "sulitswipe-v7";
// Promos aren't pre-cached (they're large and change daily); the bank files you load are cached as you use them.
const FILES = ["./", "index.html", "analytics.js", "app.js", "cards.js", "manifest.json", "icon.svg", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k != CACHE).map(k => caches.delete(k))))));
self.addEventListener("fetch", e => e.request.method == "GET" && e.respondWith(   // Google Analytics hits are POSTs: let them through untouched
  fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }))));
