/* Leaves changes for whoever isn't here, and collects what they left. Works only where the app's address has a mailbox; without one the app is as before. */
import * as Y from "yjs";
import { S, save, sp, info, list, get, put, draw, toast } from "./store.js";
import { keysOf, lock, unlock, lockFor, b64, raw, join } from "./seal.js";
import { blobOf, isPic, arrived, missing, hungry } from "./media.js";
import { link } from "./sync.js";

export const app = !!window.haven?.app;
/* the app lived at another address before. Whoever still has that one remembered gets the new one */
const moved = (u) => (/^https:\/\/scribehub\.netlify\.app/.test(u || "") ? __SITE__ : u || "");
/* the installed Windows app has no address of its own, so it uses the one from the invitation or the settings */
export const site = () => (app || !/^http/.test(location.protocol) ? moved(S.site) || __SITE__ : location.origin + location.pathname.replace(/[^/]*$/, ""));
export const setSite = (v) => { let u = ""; try { const x = new URL(/^https?:/.test(v) ? v : "https://" + v); if (x.protocol === "https:" || x.hostname === "localhost") u = x.origin + x.pathname.replace(/[^/]*$/, ""); } catch {} S.site = moved(u); save(); mail.on = false; look(); return u; };
export const mail = { on: false, key: "", state: "", at: 0, tried: 0 };
/* where the mailbox runs, such as "https://scribehaven-mailbox.somebody.workers.dev/". Empty: looked for next to the app itself */
const BOX = window.HAVEN_BOX || "";
const PART = 1e6, MAXPIC = 12e6;
const call = async (path, o) => { const r = await fetch(`${BOX || site()}box/${path}`, { ...o, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw Object.assign(Error("mailbox " + r.status), { code: r.status }); return r; };
let looking = null;
export const look = () => (looking ||= (async () => { try { if (BOX || site()) { const r = await (await call("")).json(); mail.on = r.box === 1; mail.key = r.key; } } catch { mail.on = false; } looking = null; if (mail.on) { wake(); round(); ringMe(); } else if (S.tune || S.bell) { /* left over from the way through ntfy.sh, which never worked */ delete S.tune; S.ring = false; S.bell = ""; save(); shareBell(); } draw(); return mail.on; })());

/* per space: how far we've read (n), what the mailbox already has (sv), and whether we have something new (due) */
const mark = (code) => ((S.box ||= {})[code] ||= { n: 0, sv: "", due: true, rows: 0 });
const vec = (s) => (s ? Y.decodeStateVector(raw(s)) : new Map());
const grow = (m, u) => { const v = vec(m.sv); for (const [c, k] of Y.decodeStateVector(Y.encodeStateVectorFromUpdate(u))) if (k > (v.get(c) || 0)) v.set(c, k); m.sv = b64(Y.encodeStateVector(v)); };
const covers = (m, doc) => { const v = vec(m.sv); for (const [c, k] of Y.decodeStateVector(Y.encodeStateVector(doc))) if (k > (v.get(c) || 0)) return false; return true; };
const cut = (u) => { const l = []; for (let i = 0; i < u.length || !i; i += PART) l.push(b64(u.subarray(i, i + PART))); return l; };

async function collect(s, k) {
  const m = mark(s.code), half = new Map(); let at = m.n;
  for (let guard = 0; guard < 80; guard++) {
    const r = await (await call(`${k.room}?after=${at}`)).json();
    if (sp !== s) return;
    if (!r.l.length) { if (r.last < m.n) Object.assign(m, { n: 0, sv: "", due: true, rows: 0 }); break; } /* the mailbox was emptied, so it gets everything again */
    for (const x of r.l) {
      const l = half.get(x.g) || []; l[x.i] = x; half.set(x.g, l);
      if (Object.keys(l).length < x.parts) continue;
      half.delete(x.g);
      try { const u = await unlock(k.key, join(...l.map((y) => raw(y.v)))); if (sp !== s) return; Y.applyUpdate(s.doc, u, "box"); grow(m, u); } catch (e) { console.warn("Something in the mailbox couldn't be read", e); }
    }
    at = r.last; m.rows += r.l.length;
    /* something that is still being put in is read again next time */
    const open = [...half.values()].map((l) => Object.values(l)[0]).filter((x) => x.at > Date.now() - 36e5).map((x) => x.n);
    m.n = Math.max(m.n, Math.min(at, ...open.map((n) => n - 1))); m.stuck = open.length > 0; save();
    if (!r.more) break;
  }
}
async function leave(s, k) {
  const m = mark(s.code);
  if (!m.due) return;
  if (m.due === "theirs" && covers(m, s.doc)) { m.due = false; return save(); }
  m.due = false;
  const all = !m.stuck && m.rows > 60, u = Y.encodeStateAsUpdate(s.doc, all || !m.sv ? undefined : raw(m.sv)), g = crypto.randomUUID(), was = m.n;
  try { const l = cut(await lock(k.key, u)); for (let i = 0; i < l.length; i++) await call(`${k.room}?g=${g}&i=${i}&of=${l.length}${all && was ? `&upto=${was}` : ""}`, { method: "POST", body: l[i], keepalive: l[i].length < 6e4 }); }
  catch (e) { m.due = true; throw e; }
  grow(m, u); if (all) m.rows = 0; save();
}
/* photos wait there too. Sound files are too big for it and only go directly */
let photosAt = 0;
async function photos(s, k) {
  const l = list(s.media).filter((m) => isPic(m) && m.size < MAXPIC), want = missing();
  if (!want.length && Date.now() - photosAt < 6e4 && photos.n === l.length + s.code) return;
  photosAt = Date.now(); photos.n = l.length + s.code;
  const there = new Map((await (await call(`${k.room}/files`)).json()).l.map((x) => [x[0], x]));
  for (const id of want) { const f = there.get(id), m = get(s.media, id); if (!f || !m || sp !== s) continue; const p = []; for (let i = 0; i < f[1]; i++) p.push(raw(await (await call(`${k.room}/files/${id}?i=${i}`)).text())); await arrived(id, m, await unlock(k.key, join(...p))); }
  for (const m of l) { if (there.has(m.id) || sp !== s) continue; const b = await blobOf(m.id); if (!b) continue; const p = cut(await lock(k.key, new Uint8Array(await b.arrayBuffer()))); for (let i = 0; i < p.length; i++) await call(`${k.room}/files/${m.id}?i=${i}&of=${p.length}`, { method: "PUT", body: p[i] }); }
  for (const [id, , old] of there.values()) if (old && !get(s.media, id) && sp === s) await call(`${k.room}/files/${id}`, { method: "DELETE" });
}

let busy = null, again = false;
export function round() {
  if (!mail.on || !sp || !info()?.open) return Promise.resolve();
  if (busy) { again = true; return busy; }
  const s = sp; mail.tried = Date.now();
  return (busy = (async () => {
    try { const k = await keysOf(s.code); await collect(s, k); if (sp === s) await leave(s, k); if (sp === s) await photos(s, k); mail.state = ""; mail.at = Date.now(); }
    catch (e) { mail.state = e.code === 507 ? "full" : "wait"; }
    busy = null; draw();
    if (again) { again = false; return round(); }
  })());
}
let soon = 0, first = 0;
const later = (ms) => { if (!mail.on) return; first ||= Date.now(); clearTimeout(soon); soon = setTimeout(() => { first = 0; round(); }, Math.max(0, Math.min(ms, first + 25000 - Date.now()))); };
hungry.ask = () => later(250);
export const watch = () => {
  const m = mark(sp.code);
  sp.doc.on("update", (u, from) => { if (from === "box") return; if (from === "net") { m.due ||= "theirs"; } else { m.due = true; later(6000); } save(); });
  round();
};
let beat = 0;
const wake = () => { clearInterval(beat); beat = setInterval(() => { if (Date.now() - mail.tried > (link.n ? 120000 : document.hidden && !app ? 300000 : 25000)) round(); }, 5000); };
document.addEventListener("visibilitychange", () => { if (!mail.on) { if (!document.hidden) look(); return; } if (document.hidden) { const m = sp && S.box?.[sp.code]; if (m?.due === true && !busy && info()?.open) { const s = sp; keysOf(s.code).then((k) => leave(s, k)).catch(() => {}); } } else round(); });
addEventListener("online", () => (mail.on ? round() : look()));

/* Nudges. While the app is open, also in the background, it shows them itself. For a closed app somebody in between has to send them, because a web page may not: that is the mailbox, where there is one.
   Free services such as ntfy.sh turn web pages of others away. */
const web = import.meta.env.MODE !== "single" && /^http/.test(location.protocol);
export const canRing = () => mail.on && !app && web && "PushManager" in window && "serviceWorker" in navigator && "Notification" in window;
export const rings = () => canRing() && !!S.ring && Notification.permission === "granted";
/* without a mailbox: whether this device may show nudges while the app is in the background */
export const mayTell = () => (mail.on || app || !web || !("Notification" in window) ? "" : Notification.permission);
export const askTell = async () => { const r = await Notification.requestPermission(); toast(r === "granted" ? "Done. Nudges show up here while the app is open in the background." : "Notifications are blocked here. You can allow them in the settings of your browser."); draw(); };
/* shows a notification. Phones only allow it by way of the part that runs in the background */
export const notify = async (title, o, click) => {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (!window.haven && web) { const r = await navigator.serviceWorker?.getRegistration?.(); if (r?.active) return r.showNotification(title, { icon: "./icon-192.png", ...o }); }
  const n = new Notification(title, o); n.onclick = () => { n.close(); click(); };
};
/* "" when it worked, else why not */
export async function ringMe(asked) {
  if (!canRing() || !(asked || S.ring)) return "no";
  if ((asked ? await Notification.requestPermission() : Notification.permission) !== "granted") return "blocked";
  try {
    const r = await navigator.serviceWorker.ready; let s = await r.pushManager.getSubscription();
    if (s && b64(new Uint8Array(s.options.applicationServerKey)) !== b64(raw(mail.key))) { await s.unsubscribe(); s = null; }
    s ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(mail.key) });
    const j = s.toJSON(); S.bell = JSON.stringify({ e: j.endpoint, p: j.keys.p256dh, a: j.keys.auth }); S.ring = true; save(); shareBell(); return "";
  } catch (e) { console.info("Notifications couldn't be set up:", e.message); return "failed"; }
}
export async function stopRing() {
  S.ring = false; S.bell = ""; save(); shareBell();
  try { await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe(); } catch {}
}
/* asks for it, and says how it went */
export const wantRing = async () => { const w = await ringMe(true); toast({ "": "Done. Nudges now reach this device when the app is closed.", blocked: "Notifications are blocked here. You can allow them in the settings of your browser.", no: "This browser can't do that." }[w] || "This browser couldn't sign up for notifications. Try again, or use Chrome."); draw(); };
export const shareBell = () => { const p = sp && info()?.open && get(sp.people, S.pid); if (p && (p.bell || "") !== (S.bell || "")) put(sp.people, S.pid, { bell: S.bell || "" }); };
export async function ringThem(p, o) {
  const s = sp;
  try {
    const b = JSON.parse(p.bell); if (!b.e) return false; await round();
    if (!mail.on) return false;
    const r = await (await call("push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ to: b.e, body: await lockFor(b, JSON.stringify(o)) }) })).json();
    if (r.status === 404 || r.status === 410) { if (sp === s) put(s.people, p.id, { bell: "" }); return false; }
    return r.status < 300;
  } catch { return false; }
}
