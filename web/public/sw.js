// Kiel by Night · Service Worker v1 (seit 1.68.0)
// Nur Push-Benachrichtigungen und Klick darauf. Kein Zwischenspeicher: Die Seite kommt immer frisch vom Server,
// damit ein Update (Versionsnummer in den Importen) sofort ankommt. Der fetch-Handler ist leer (kein respondWith, der Browser lädt wie immer):
// Chrome auf Android bietet die Installation nur an, wenn der Service Worker einen fetch-Handler hat.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("fetch", () => {});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  const title = String(d.title || "Kiel by Night").slice(0, 80);
  e.waitUntil(self.registration.showNotification(title, {
    body: String(d.body || "").slice(0, 200),
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    tag: d.tag || undefined,
    data: { url: typeof d.url === "string" && d.url.startsWith("#") ? d.url : "#start" },
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const hash = (e.notification.data && e.notification.data.url) || "#start";
  e.waitUntil((async () => {
    const base = new URL("./", self.registration.scope).href;
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = all.find(c => c.url.startsWith(base));
    if (open) { await open.focus(); if ("navigate" in open) { try { await open.navigate(base + hash); } catch (_) { open.postMessage({ type: "goto", hash }); } } else open.postMessage({ type: "goto", hash }); return; }
    await self.clients.openWindow(base + hash);
  })());
});
