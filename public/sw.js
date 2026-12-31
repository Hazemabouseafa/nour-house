const name = "nour-shell-v3";
const shell = [
  "/offline.html",
  "/192.png",
  "/512.png",
  "/manifest.webmanifest",
  "/identity.css",
  "/nour-house-light.png",
  "/theme.js",
  "/fonts/plex-arabic-400.woff2",
  "/fonts/alexandria-arabic-wght.woff2",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await cache.addAll(
        shell.map(
          (path) => new Request(path, { cache: "reload", credentials: "omit" }),
        ),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("nour-shell-") && key !== name)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    request.headers.has("range")
  )
    return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () =>
        (await caches.open(name)).match("/offline.html"),
      ),
    );
  } else if (shell.includes(url.pathname) && !url.search) {
    event.respondWith(
      fetch(request).catch(async () =>
        (await caches.open(name)).match(url.pathname),
      ),
    );
  }
});
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("NOUR HOUSE", {
      body: "لديك تحديث جديد في حسابك",
      icon: "/192.png",
      tag: "nour",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/page/notes"));
});
