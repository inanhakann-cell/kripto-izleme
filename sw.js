const version = "kripto-desk-5";
const base = [
  "./",
  "index.html",
  "orbit.js",
  "orbit.css",
  "flight.js",
  "flight.css",
  "desk.js",
  "cockpit.js",
  "cockpit.css",
  "lab.json",
  "manifest.json",
  "denetim.json",
  "icon.png",
  "icon512.png",
  "apple.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(base))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("kripto-desk-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    url.origin !== location.origin ||
    !base.some(
      (k) => new URL(k, self.registration.scope).pathname === url.pathname,
    )
  )
    return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version);
      try {
        const res = await fetch(e.request, { cache: "no-cache" });
        if (res.ok) await cache.put(url.pathname, res.clone());
        return res;
      } catch {
        return (await cache.match(url.pathname)) || Response.error();
      }
    })(),
  );
});
