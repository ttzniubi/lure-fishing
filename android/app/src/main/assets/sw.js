const BASE = new URL(".", self.location.href);
const PREFIX = "lure-fishing-" + encodeURIComponent(BASE.pathname) + "-";
const CACHE = PREFIX + "40481ecd351b";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(new URL("offline-assets.json", BASE), {
        cache: "no-store",
      });
      if (!response.ok) throw Error("Offline asset manifest unavailable");
      const urls = await response.json();
      const cache = await caches.open(CACHE);
      await cache.addAll(urls.map((path) => new URL(path, BASE).href));
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(PREFIX) && k !== CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(BASE.pathname)
  )
    return;
  if (url.pathname.startsWith(new URL("vision/", BASE).pathname)) {
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const cached=await cache.match(event.request);
      if(cached)return cached;
      const response=await fetch(event.request);
      if(response.ok)await cache.put(event.request,response.clone()).catch(()=>{});
      return response;
    })());
    return;
  }
  if (event.request.mode === "navigate") {
    if (url.pathname.startsWith(new URL("survey/", BASE).pathname)) {
      event.respondWith(
        fetch(event.request).catch(() =>
          caches.match(new URL("survey/index.html", BASE).href),
        ),
      );
      return;
    }
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match(new URL("index.html", BASE).href, { ignoreVary: true }),
      ),
    );
    return;
  }
  event.respondWith(
    caches
      .match(event.request, { ignoreVary: true, ignoreSearch: true })
      .then((cached) => cached || fetch(event.request)),
  );
});
