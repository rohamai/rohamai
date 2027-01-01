const CACHE = "roham-ai-v21";
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon-64.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-512-maskable.png",
  "./apple-touch-icon.png",
  "./assets/fonts/Estedad-FD-wght.woff2",
  "./assets/fonts/Estedad-wght.woff2",
  "./assets/fonts/Mikhak-FD-wght.woff2",
  "./assets/fonts/Mikhak-wght.woff2",
  "./assets/explore/perfume-volcanic.webp",
  "./assets/explore/serum-travertine.webp",
  "./assets/explore/watch-rim.webp",
  "./assets/explore/headphones-podium.webp",
  "./assets/explore/sneaker-splash.webp",
  "./assets/explore/sunglasses-sand.webp",
  "./assets/explore/iced-coffee.webp",
  "./assets/explore/chocolate-bar.webp",
  "./assets/explore/glass-bottle-neon.webp",
  "./assets/explore/gold-ring.webp",
  "./assets/explore/luxury-flacon.webp",
  "./assets/explore/watch-travertine.webp",
  "./assets/blog/prompt.webp",
  "./assets/blog/question.webp",
  "./assets/blog/image.webp",
  "./assets/blog/check.webp",
  "./assets/blog/quota.webp",
  "./assets/blog/page.webp",
  "./assets/mascot-companion.webp",
  "./assets/prompts/caption.webp",
  "./assets/prompts/reels.webp",
  "./assets/prompts/dm.webp",
  "./assets/prompts/calendar.webp",
  "./assets/prompts/sale.webp"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE))
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
  );
});
