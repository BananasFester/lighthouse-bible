// Service worker for the installed app (GitHub Pages build only, `node build.mjs --pwa`).
// The page and studies: network first, so updates show up right away, with the cached copy offline.
// Bible books and the kids' recorded voice lines: cached the first time they are used, then served from the cache.
// The build fills in the versions, so a new deploy replaces the old caches.
const SHELL = "lh-shell-@@SHELL@@";
const BIBLE = "lh-bible-@@BIBLE@@";
const VOICE = "lh-voice-@@VOICE@@";
const FONTS = "lh-fonts-1";
const PRECACHE = ["./", "studies.json", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  const keep = [SHELL, BIBLE, VOICE, FONTS];
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("lh-") && !keep.includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const cacheFirst = async (cacheName, req) => {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") cache.put(req, res.clone());
  return res;
};

// Network first, but fall back to the cache after a few seconds on a weak connection.
// "no-cache" asks GitHub whether the page changed instead of trusting the browser's copy, which
// GitHub Pages lets browsers keep for ten minutes.
const fresh = req => req.mode === "navigate" ? fetch(req.url, { cache: "no-cache", credentials: "same-origin" }) : fetch(req, { cache: "no-cache" });
const networkFirst = async (req, key) => {
  const cache = await caches.open(SHELL);
  const net = fresh(req).then(res => { if (res.ok) cache.put(key || req, res.clone()); return res; });
  net.catch(() => {});
  const slow = new Promise(r => setTimeout(r, 4000)).then(() => cache.match(key || req));
  try {
    const first = await Promise.race([net, slow]);
    return first || await net;
  } catch (err) {
    const hit = await cache.match(key || req);
    if (hit) return hit;
    throw err;
  }
};

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(cacheFirst(FONTS, req));
    return;
  }
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") { e.respondWith(networkFirst(req, "./")); return; }
  const rel = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (rel === "version.json") return;
  if (rel.startsWith("bible/")) e.respondWith(cacheFirst(BIBLE, req));
  else if (rel.startsWith("voice/")) e.respondWith(cacheFirst(VOICE, req));
  else e.respondWith(networkFirst(req));
});
