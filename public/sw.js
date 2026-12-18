/* Melfy PWA & Web Push service worker */
const STATIC_CACHE = "melfy-static-v4";
const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/favicon.svg",
  "/apple-touch-icon.png",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/pwa-maskable-512x512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== STATIC_CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  const isStaticAsset =
    PRECACHE_URLS.includes(url.pathname) ||
    url.pathname.startsWith("/banks/") ||
    url.pathname.startsWith("/assets/");

  if (isStaticAsset) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkPromise;
      }),
    );
  }
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    try {
      payload = { body: event.data ? event.data.text() : "" };
    } catch {
      payload = {};
    }
  }

  const title =
    typeof payload.title === "string" && payload.title.trim() ? payload.title.trim() : "Melfy";
  const body =
    typeof payload.body === "string" && payload.body.trim()
      ? payload.body.trim()
      : "Tem uma atualização importante nas suas finanças.";
  const rawUrl = typeof payload.url === "string" && payload.url ? payload.url : "/inicio";
  const safeUrl = rawUrl.startsWith("/") ? rawUrl : "/inicio";
  const iconUrl = new URL("/pwa-192x192.png", self.location.origin).href;

  // Always show a visible notification on push — iOS Safari revokes permission after silent pushes.
  const options = {
    body,
    icon: iconUrl,
    badge: iconUrl,
    tag: typeof payload.tag === "string" && payload.tag ? payload.tag : "melfy-reminder",
    data: { url: safeUrl },
  };

  event.waitUntil(
    self.registration
      .showNotification(title, options)
      .catch(() => self.registration.showNotification(title, { body, data: { url: safeUrl } })),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url || "/inicio";
  const target = new URL(
    typeof rawUrl === "string" && rawUrl.startsWith("/") ? rawUrl : "/inicio",
    self.location.origin,
  ).href;

  event.waitUntil(
    (async () => {
      const clientsList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of clientsList) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          try {
            if ("navigate" in client && client.url !== target) {
              await client.navigate(target);
            }
          } catch {
            // On iOS standalone PWA, navigate() can reject in some transition states.
          }
          try {
            return await client.focus();
          } catch {
            // Fall through to openWindow if focus fails.
          }
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const key = event.oldSubscription?.options?.applicationServerKey;
        const nextSub =
          event.newSubscription ||
          (key
            ? await self.registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: key,
              })
            : null);
        if (!nextSub) return;

        const clientsList = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        for (const client of clientsList) {
          client.postMessage({
            type: "melfy-push-subscription-changed",
            oldEndpoint: event.oldSubscription?.endpoint || null,
            subscription: nextSub.toJSON(),
          });
        }
      } catch {
        // Subscription will be re-synced the next time the user opens notification settings.
      }
    })(),
  );
});
