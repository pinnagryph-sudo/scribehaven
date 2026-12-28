/* Keeps the app itself on the device, so it opens without a connection. Stories are kept elsewhere (IndexedDB) and are never touched here. */
const BOX = "duology-app-%VERSION%", FILES = ["%FILES%"];
/* after the first visit the rest of the app is fetched too; one file that fails doesn't stop the others */
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(BOX).then((b) => Promise.all(FILES.map((f) => b.add(f).catch(() => {}))))); });
/* the version before this one stays, for a window that is still open on it */
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith("duology-app")).slice(0, -2).map((k) => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || /\/box(\/|$)|\/version\.json$/.test(u.pathname)) return;
  const fresh = () => fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(BOX).then((b) => b.put(e.request, c)); } return r; });
  e.respondWith(u.pathname.includes("/assets/") ? caches.match(e.request).then((r) => r || fresh()) : fresh().catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./"))));
});
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/* a nudge while the app is closed. When it's open and in view it rings by itself */
self.addEventListener("push", (e) => e.waitUntil((async () => {
  let m = {}; try { m = e.data.json(); } catch {}
  /* one that came by way of ntfy.sh is locked */
  if (m.event) { try { const u = un64(m.message.message), k = await crypto.subtle.importKey("raw", un64(await (await (await caches.open("haven-bell")).match("./bell-key")).text()), "AES-GCM", false, ["decrypt"]); m = JSON.parse(await new Response(new Blob([await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12) }, k, u.subarray(12))]).stream().pipeThrough(new DecompressionStream("gzip"))).text()); } catch { m = {}; } }
  if ((await clients.matchAll({ type: "window" })).some((c) => c.visibilityState === "visible")) return;
  await self.registration.showNotification(m.turn ? "Your turn to write" : `${m.who || "Your partner"} nudged you`, { body: [m.page ? `${m.story}, ${m.part}` : m.space && `In ${m.space}`, m.t && `“${m.t}”`].filter(Boolean).join("\n"), data: { go: m.page && /^\w+$/.test(m.code + m.page) ? `${m.code}.${m.page}` : "" }, icon: "./icon-192.png", tag: "nudge", renotify: true, vibrate: [120, 80, 120] });
})()));
self.addEventListener("notificationclick", (e) => {
  const up = e.notification.data?.update, to = e.notification.data?.go; e.notification.close();
  /* every open window gets the new version. If none is open, opening one is enough */
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { if (up) l.forEach((c) => c.postMessage("update")); if (to && l[0]) l[0].postMessage({ go: to }); return l[0] ? l[0].focus() : clients.openWindow(to ? "./#to=" + to : "./"); }));
});
