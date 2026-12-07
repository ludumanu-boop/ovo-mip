/* OVO-MIP: uso sin conexión. Los archivos propios se piden primero a internet (así se actualiza sola) y, si no hay conexión, se usa la copia guardada. */
const CACHE = "ovo-mip-v11";
const CORE = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];
const HOSTS = ["cdn.tailwindcss.com", "cdnjs.cloudflare.com", "cdn.jsdelivr.net", "unpkg.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const save = (req, res) => { if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // propios: internet primero (máx. 4 s), si falla la copia guardada
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fromCache = () => caches.match(req, { ignoreSearch: true }).then(h => h || (req.mode === "navigate" ? caches.match("./index.html") : null));
      const t = setTimeout(() => fromCache().then(h => { if (h && !done) { done = true; resolve(h); } }), 4000);
      fetch(req, { cache: "no-cache" }).then(res => { clearTimeout(t); if (!done) { done = true; resolve(save(req, res)); } else save(req, res); })
        .catch(() => { clearTimeout(t); fromCache().then(h => { if (!done) { done = true; resolve(h || Response.error()); } }); });
    }));
    return;
  }
  if (!HOSTS.includes(url.hostname)) return;
  // librerías externas: copia guardada primero
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => save(req, res))));
});
