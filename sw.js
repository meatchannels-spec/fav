// Service worker: zorgt dat de app offline werkt.
// Online haalt hij altijd de nieuwste versie op, dus na het uploaden van
// wijzigingen zie je ze meteen (eventueel na 1x herladen).
const CACHE = "fav-v2";
const FILES = ["./", "index.html", "style.css", "app.js", "bank.js", "goals.js", "config.js", "manifest.json", "img/start.jpg", "icons/icon-192.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // API's nooit cachen
  e.respondWith(
    fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
