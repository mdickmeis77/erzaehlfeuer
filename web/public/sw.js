// Service Worker von Erzählfeuer: zeigt Push-Benachrichtigungen und öffnet beim Antippen die passende Seite.
// Bewusst ohne Offline-Zwischenspeicher – Erzählfeuer braucht ohnehin eine Verbindung.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Erzählfeuer", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Erzählfeuer";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      // Gleiche Kennung ersetzt eine ältere Benachrichtigung derselben Szene, statt sie zu stapeln
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      data: { url: data.url || "/" },
      lang: "de",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) {
        if (w.url === url && "focus" in w) return w.focus();
      }
      const first = windows.find((w) => "navigate" in w);
      if (first) {
        await first.navigate(url);
        return first.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});
