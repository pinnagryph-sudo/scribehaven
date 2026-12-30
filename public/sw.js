/* Keeps the app itself on the device, so it opens without a connection. Stories are kept elsewhere (IndexedDB) and are never touched here. */
const BOX = "duology-app-%VERSION%", FILES = ["%FILES%"];
/* after the first visit the rest of the app is fetched too; one file that fails doesn't stop the others */
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(BOX).then((b) => Promise.all(FILES.map((f) => b.add(f).catch(() => {}))))); });
/* the version before this one stays, for a window that is still open on it */
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith("duology-app")).slice(0, -2).map((k) => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === "GET" && u.origin === location.origin && u.pathname.endsWith("/manifest.webmanifest")) return e.respondWith(dressed(e.request));
  if (e.request.method !== "GET" || u.origin !== location.origin || /\/box(\/|$)|\/version\.json$/.test(u.pathname)) return;
  const fresh = () => fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(BOX).then((b) => b.put(e.request, c)); } return r; });
  e.respondWith(u.pathname.includes("/assets/") ? caches.match(e.request).then((r) => r || fresh()) : fresh().catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./"))));
});
/* what the phone reads when it installs the app. The bars around the app take their color from it, so it gets the one of the theme that is on */
async function dressed(q) {
  const r = await fetch(q, { cache: "no-cache" }).then((x) => (x.ok ? x : Promise.reject())).catch(() => caches.match("./manifest.webmanifest")); if (!r) return Response.error();
  try { const c = await (await (await caches.open("haven-look")).match("./look.json"))?.json(); if (/^#[0-9a-f]{6}$/i.test(c?.frame)) return new Response(JSON.stringify({ ...(await r.clone().json()), theme_color: c.frame, background_color: c.frame }), { headers: { "content-type": "application/manifest+json" } }); } catch {}
  return r;
}
/* the first letter of whoever it is from, in their color, like in the app */
async function letter(who, color) {
  try {
    const c = new OffscreenCanvas(192, 192), x = c.getContext("2d"); x.fillStyle = /^#[0-9a-f]{6}$/i.test(color) ? color : "#7048e8"; x.beginPath(); x.arc(96, 96, 96, 0, 7); x.fill();
    x.fillStyle = "#fff"; x.font = "700 104px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(([...who][0] || "?").toUpperCase(), 96, 103);
    const b = new Uint8Array(await (await c.convertToBlob()).arrayBuffer()); return "data:image/png;base64," + btoa(String.fromCharCode(...b));
  } catch { return "./icon-192.png"; }
}
/* the app may still be open in the background. Then it plays the sound that was chosen, and the notification itself stays quiet */
const played = (l, m) => Promise.race([new Promise((r) => setTimeout(r, 700)), ...l.map((c) => new Promise((ok) => { const p = new MessageChannel(); p.port1.onmessage = () => ok(true); c.postMessage({ ring: { id: m.id, k: m.k, s: m.s } }, [p.port2]); }))]);
/* a nudge or a message while the app is closed. When it's open and in view it rings by itself */
self.addEventListener("push", (e) => e.waitUntil((async () => {
  let m = {}; try { m = e.data.json(); } catch {}
  const open = await clients.matchAll({ type: "window" }); if (open.some((c) => c.visibilityState === "visible")) return;
  const who = String(m.who || "Your partner").slice(0, 30), safe = /^\w+$/.test(m.code || ""), quiet = m.id && open.length > 0 && (await played(open, m)) === true, look = { icon: await letter(who, m.c), badge: "./badge.png" };
  if (m.k === "chat") {
    /* several messages share one notification, and a quick run of them makes one sound */
    const tag = "chat-" + m.code, was = (await self.registration.getNotifications({ tag }))[0]?.data, lines = [...(was?.lines || []), [who, String(m.t || "")]].slice(-6), rang = was?.rang || 0, now = Date.now(), soft = quiet || now - rang < 20000, more = new Set(lines.map((x) => x[0])).size > 1;
    return self.registration.showNotification(more ? String(m.space || "New messages") : who, { ...look, body: lines.map(([n, t]) => (more ? `${n}: ${t}` : t)).join("\n"), tag, renotify: !soft, silent: soft, ...(soft ? {} : { vibrate: [60] }), timestamp: now, data: { go: safe ? m.code + ".chat" : "", lines, rang: soft ? rang : now } });
  }
  await self.registration.showNotification(m.turn ? `${who}: your turn to write` : `${who} nudged you`, { ...look, body: [m.page ? `${m.story}, ${m.part}` : m.space && `In ${m.space}`, m.t && `“${m.t}”`].filter(Boolean).join("\n"), data: { go: m.page && /^\w+$/.test(m.code + m.page) ? `${m.code}.${m.page}` : "" }, tag: "nudge", renotify: true, silent: !!quiet, ...(quiet ? {} : { vibrate: [120, 80, 120] }) });
})()));
self.addEventListener("notificationclick", (e) => {
  const up = e.notification.data?.update, to = e.notification.data?.go; e.notification.close();
  /* every open window gets the new version. If none is open, opening one is enough */
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { if (up) l.forEach((c) => c.postMessage("update")); if (to && l[0]) l[0].postMessage({ go: to }); return l[0] ? l[0].focus() : clients.openWindow(to ? "./#to=" + to : "./"); }));
});
