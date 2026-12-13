self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      const pending = files.slice();
      await Promise.all(
        Array.from({ length: 2 }, async () => {
          while (pending.length) {
            const url = pending.pop();
            // The static host redirects /index.html to /. Offline navigations
            // need a direct response, so cache the canonical page under the index key.
            const response = await fetch(url === "/index.html" ? "/" : url, {
              cache: "reload",
              priority: "low",
            });
            if (!response.ok) throw Error(url);
            await cache.put(url, response);
          }
        }),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("battleverse-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== location.origin) return;
  const key = url.pathname === "/" ? "/index.html" : url.pathname;
  if (!files.includes(key)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      if (key === "/index.html") {
        try {
          const fresh = await fetch(event.request);
          if (fresh.ok) return fresh;
        } catch {}
      }
      return (await cache.match(key)) || fetch(event.request);
    })(),
  );
});
