/* What this device remembers (S), and the writing space that is open (sp). */
import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";
import { Net } from "./net.js";

export const uid = () => crypto.getRandomValues(new Uint32Array(2)).reduce((s, x) => s + x.toString(36), "");
export const COLORS = ["#c2255c", "#1c7ed6", "#2b8a3e", "#e8590c", "#7048e8", "#0b7285", "#a61e4d", "#5f3dc4", "#846300", "#364fc7", "#087f5b", "#c92a2a"];
export const okColor = (c, or = "#7048e8") => (/^#[0-9a-f]{6}$/i.test(c) ? c : or);

const fresh = {
  pid: uid(), nick: "", color: COLORS[(Math.random() * COLORS.length) | 0], theme: "Lilac", spaces: [], cur: "",
  view: "desk", side: true, sideTab: "cast", outline: true, focus: false, zoom: 1, names: true, who: false, proof: false,
  sound: "Sweet", override: "", chatSound: "Soft pop", chatTell: true, shelf: true, vol: 0.7, mvol: 0.6, mine: [], goal: 300, days: {}, handled: [], themes: [], bg: { kind: "theme", paper: "#fff8e7", photo: "", veil: 0.35 }, read: {}, exp: { fmt: "docx", look: "book" }, seenTips: false,
};
export let S = { ...fresh };
/* Everything in S is kept twice. localStorage is quick to read, but a phone writes it to its memory only now and then, and throws away the rest when the app is swiped away.
   So a second copy goes into IndexedDB right away, and whichever is newer counts at the next start. */
const LS = { get: () => { try { return JSON.parse(localStorage.duology || "null"); } catch { return null; } }, set: (t) => { try { localStorage.duology = t; } catch {} } };
let shelf = null;
const keepDb = new Promise((ok) => { try { const q = indexedDB.open("haven-keep", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onsuccess = () => { shelf = q.result; shelf.onversionchange = () => shelf?.close(); shelf.onclose = () => { shelf = null; }; ok(shelf); }; q.onerror = q.onblocked = () => ok(null); } catch { ok(null); } });
const second = (o) => { const put = (d) => { try { d?.transaction("k", "readwrite", { durability: "strict" }).objectStore("k").put(o, "S"); return !!d; } catch { return false; } }; if (!put(shelf)) keepDb.then(put); };
const fromShelf = keepDb.then((d) => d && new Promise((ok) => { try { const g = d.transaction("k").objectStore("k").get("S"); g.onsuccess = () => ok(g.result); g.onerror = () => ok(null); } catch { ok(null); } }));
{
  const a = LS.get(), b = await Promise.race([fromShelf, new Promise((r) => setTimeout(r, 2500))]);
  let kept = null; try { kept = typeof b === "string" ? JSON.parse(b) : null; } catch {}
  S = { ...fresh, ...(kept && (!a?.nick || (kept.saved || 0) > (a.saved || 0)) ? kept : a) };
}
/* Two windows of the app can be open, the website and the one on the home screen for example. Each writes only what was changed in it, so an old one in the background doesn't undo anything */
const pieces = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== "saved").map(([k, v]) => [k, JSON.stringify(v)]));
let base = pieces(LS.get() || {}), saveT = 0;
const write = () => {
  clearTimeout(saveT); saveT = 0;
  const now = pieces(S), mine = Object.keys(now).filter((k) => now[k] !== base[k] && now[k] !== undefined); if (!mine.length) return;
  const o = { ...S, ...LS.get() }; for (const k of mine) o[k] = S[k]; for (const k in base) if (!(k in now)) delete o[k];
  /* the editing check is something one opens, not a place to start in */
  if (o.sideTab === "check") o.sideTab = "cast";
  o.saved = S.saved = Math.max(Date.now(), (S.saved || 0) + 1); for (const k of mine) base[k] = now[k];
  const t = JSON.stringify(o); LS.set(t); second(t);
};
export const save = () => { if (!saveT) saveT = setTimeout(write, 150); };
/* what is still in a field is taken over too when somebody leaves the app without closing the field first */
const leave = () => { const e = document.activeElement; if (e?.matches?.("input:not([type=checkbox],[type=radio],[type=file])") && e.closest(".app,.dlg")) e.dispatchEvent(new Event("change", { bubbles: true })); write(); };
addEventListener("pagehide", leave); addEventListener("freeze", leave);
document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); else alive(); });
/* the other window changed something, a theme for example */
let other = () => {};
export const onOther = (f) => (other = f);
addEventListener("storage", (e) => { if (e.key !== "duology" || !e.newValue) return; const o = LS.get(), now = pieces(S), n = pieces(o || {}); if (!o) return; let some = false; for (const k in n) if (!["cur", "view", "side", "sideTab"].includes(k) && now[k] === base[k] && n[k] !== now[k]) { S[k] = o[k]; base[k] = n[k]; some = true; } S.saved = Math.max(S.saved || 0, o.saved || 0); if (some) { other(); draw(); } });
write();
/* phones sometimes cut the line to the storage while the app is in the background. Then nothing would be saved any more, without a word */
const alive = () => { const s = sp; if (!s?.idb?.db || !s.idb.synced) return; try { s.idb.db.transaction(["updates"]).abort(); } catch { again(s); } };
const again = (s) => { if (s !== sp) return; try { s.idb.destroy(); } catch {} s.idb = new IndexeddbPersistence("duology:" + s.code, s.doc); s.idb.whenSynced.then(() => hold(s)); };
const hold = (s) => { if (s?.idb?.db) s.idb.db.onclose = () => again(s); };

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* the screen is drawn again after a change, at most once per frame */
let painter = () => {}, due = 0;
export const onDraw = (f) => (painter = f);
export const draw = () => { if (!due) due = requestAnimationFrame(() => { due = 0; painter(); }); };

export const ui = { view: S.view, page: "", proj: "", char: "", charEdit: "", look: "", world: "", dlg: null, pop: "", drawer: false, more: false, note: "", peek: null, find: "", tie: null, shot: "", exp: null, load: null, join: null, give: null, tree: "", fam: "", kin: "", lay: "" };
let noteT = 0;
/* act: [what the button says, what it does] */
export const toast = (t, act) => { ui.note = t; ui.act = act || null; clearTimeout(noteT); noteT = setTimeout(() => { ui.note = ""; ui.act = null; draw(); }, act ? 10000 : 5000); draw(); };
export const go = (view, more = {}) => { if (view !== "write" && S.sideTab === "check") S.sideTab = ui.checkWas || "cast"; Object.assign(ui, { view, pop: "", drawer: false, more: false, find: "" }, more); S.view = view; save(); draw(); document.querySelector("#main")?.scrollTo(0, 0); };
export const ask = (dlg) => { ui.dlg = dlg; ui.pop = ""; draw(); };

export let sp = null;
const hooks = { open() {}, close() {} };
export const onSpace = (h) => Object.assign(hooks, h);
export const info = () => S.spaces.find((x) => x.code === sp?.code);

/* some previews don't let a page save anything. The app still opens there, and only remembers until it is closed */
/* true once it is clear that this window forgets everything when it is closed */
export const canSave = new Promise((ok) => { try { const r = indexedDB.open("duology-check", 1); r.onsuccess = () => { r.result.close(); ok(true); }; r.onerror = r.onblocked = () => ok(false); setTimeout(() => ok(false), 4000); } catch { ok(false); } });
export const loses = { now: false };
canSave.then((ok) => { if (!ok) { loses.now = true; draw(); } });
const kept = new Map();
export const loadDoc = async (code) => {
  const doc = new Y.Doc();
  if (!(await canSave)) { const k = "s" + code, f = () => kept.set(k, Y.encodeStateAsUpdate(doc)); if (kept.has(k)) Y.applyUpdate(doc, kept.get(k)); return { doc, idb: { destroy: f } }; }
  const idb = new IndexeddbPersistence("duology:" + code, doc);
  await idb.whenSynced;
  return { doc, idb };
};
export async function openSpace(code) {
  const { doc, idb } = await loadDoc(code);
  hooks.close();
  sp?.idb.destroy();
  sp?.doc.destroy();
  const m = (n) => doc.getMap(n);
  sp = { code, doc, idb, meta: m("meta"), projects: m("projects"), pages: m("pages"), cast: m("cast"), looks: m("looks"), world: m("world"), media: m("media"), ties: m("ties"), families: m("families"), spots: m("spots"), tracks: m("tracks"), now: m("now"), snaps: m("snaps"), links: m("links"), given: m("given"), notes: m("remarks"), times: m("times"), lines: m("lines"), arcs: m("arcs"), gone: m("gone"), reacts: m("reacts"), people: m("people"), writers: m("writers"), chat: doc.getArray("chat") };
  hold(sp);
  sp.writers.set(String(doc.clientID), S.pid);
  S.cur = code;
  const i = info();
  if (i) i.at = Date.now();
  Object.assign(ui, { page: "", proj: "", char: "", world: "", look: "", tie: null, peek: null, map: "", tree: "", fam: "", kin: "", lay: "", msg: "", reply: "" });
  const p = list(sp.projects)[0];
  if (p) pickProject(p.id);
  let soon = 0;
  doc.on("afterTransaction", (tr) => {
    if (!tr.changed.size) return;
    const text = [...tr.changed.keys()].every((t) => t instanceof Y.XmlText || t instanceof Y.XmlElement || t instanceof Y.XmlFragment);
    if (!text) draw();
    else if (!soon) soon = setTimeout(() => { soon = 0; draw(); }, 500);
  });
  sp.meta.observe(() => { const i = info(), n = sp.meta.get("name"); if (i && n && i.name !== n) { i.name = n; save(); } });
  save();
  hooks.open();
  draw();
}
export async function newSpace(name, open = false, kind = "blank") {
  const code = Net.newCode();
  S.spaces.push({ code, name, open, at: Date.now() });
  await openSpace(code);
  sp.meta.set("name", name);
  if (kind === "blank") { const p = add(sp.projects, { title: "Untitled project", genre: "", about: "" }); pickProject(p); ui.page = addPage(p, "Chapter one"); }
  return code;
}
export async function joinSpace(code) {
  if (!S.spaces.some((x) => x.code === code)) S.spaces.push({ code, name: "Shared space", open: true, at: Date.now() });
  else S.spaces.find((x) => x.code === code).open = true;
  await openSpace(code);
}

/* Everything in a space is a small record in a shared map. When two people change different fields, both changes stay. */
export const list = (map) => {
  const l = [];
  map?.forEach((v, id) => { if (v instanceof Y.Map) l.push({ ...v.toJSON(), id }); });
  return l.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : 1));
};
export const get = (map, id) => { const v = map?.get(id); return v instanceof Y.Map ? { ...v.toJSON(), id } : null; };
export const put = (map, id, o) => sp.doc.transact(() => {
  let v = map.get(id);
  if (!(v instanceof Y.Map)) map.set(id, (v = new Y.Map()));
  for (const [k, x] of Object.entries(o)) if (v.get(k) !== x) v.set(k, x);
});
export const add = (map, o, id = uid()) => { put(map, id, { order: Date.now(), ...o }); return id; };
/* everyone without a photo gets a color of their own, as long as there are enough of them */
let hues = { of: null, n: -1, m: new Map() };
export const hue = (id) => {
  if (hues.of !== sp.cast || hues.n !== sp.cast.size || !hues.m.has(id)) {
    const m = new Map(), used = new Set();
    for (const c of list(sp.cast)) { let k = [...c.id].reduce((s, x) => (s * 31 + x.charCodeAt(0)) >>> 0, 7) % COLORS.length; if (used.size === COLORS.length) used.clear(); while (used.has(k)) k = (k + 1) % COLORS.length; used.add(k); m.set(c.id, COLORS[k]); }
    hues = { of: sp.cast, n: sp.cast.size, m };
  }
  return hues.m.get(id) || COLORS[0];
};
/* long texts that two people may type in at once */
export const text = (id, key) => sp.doc.getText(`f:${id}:${key}`);
export const str = (x, or = "") => (typeof x === "string" ? x : or);

export const pagesOf = (proj) => list(sp.pages).filter((p) => p.proj === proj);
export const addPage = (proj, title, kind = "chapter", after) => {
  const l = pagesOf(proj), i = after ? l.findIndex((p) => p.id === after) : l.length - 1;
  const a = l[i]?.order ?? 0, b = l[i + 1]?.order;
  return add(sp.pages, { proj, title, kind, state: "idea", words: 0, order: b === undefined ? a + 1000 : (a + b) / 2 });
};
export const movePage = (id, by) => {
  const p = get(sp.pages, id), l = pagesOf(p.proj), i = l.findIndex((x) => x.id === id), j = i + by;
  if (j < 0 || j >= l.length) return;
  const o = l.filter((x) => x.id !== id), a = o[j - 1]?.order, b = o[j]?.order;
  put(sp.pages, id, { order: a === undefined ? b - 1000 : b === undefined ? a + 1000 : (a + b) / 2 });
};
/* puts sections in front of another one, or at the end */
export const placePages = (ids, before) => sp.doc.transact(() => {
  const l = pagesOf(get(sp.pages, ids[0]).proj), go = ids.map((id) => l.find((p) => p.id === id)).filter(Boolean), rest = l.filter((p) => !ids.includes(p.id)), i = before ? rest.findIndex((p) => p.id === before) : rest.length; if (i < 0) return;
  const a = rest[i - 1]?.order ?? (rest[i]?.order ?? 0) - 1000 * (go.length + 1), b = rest[i]?.order ?? a + 1000 * (go.length + 1), step = (b - a) / (go.length + 1);
  if (step > 1e-3) return go.forEach((p, k) => put(sp.pages, p.id, { order: a + step * (k + 1) }));
  /* no room between the two any more */
  [...rest.slice(0, i), ...go, ...rest.slice(i)].forEach((p, k) => put(sp.pages, p.id, { order: (k + 1) * 1000 }));
});
export const pickProject = (id) => { ui.proj = id; ui.page = pagesOf(id).find((p) => p.id === S.last?.[id])?.id || pagesOf(id)[0]?.id || ""; };
export const pickPage = (id) => { ui.page = id; (S.opened ||= {})[ui.proj] = Date.now(); (S.last ||= {})[ui.proj] = id; save(); };
/* a short list of all projects in all spaces, so they can be found without opening each space */
export const index = () => { if (sp) (S.index ||= {})[sp.code] = list(sp.projects).map((p) => ({ id: p.id, title: str(p.title), genre: str(p.genre), cover: str(p.cover), titled: p.titled === true, author: str(p.author), art: p.art === undefined ? undefined : str(p.art), goal: +p.goal || 0, made: p.order || 0, edited: p.edited || p.order || 0, words: words(p.id), n: pagesOf(p.id).length, done: pagesOf(p.id).filter((g) => g.state === "done").length })); };
export const words = (proj) => pagesOf(proj).filter((p) => p.kind !== "notes").reduce((n, p) => n + (p.words | 0), 0);

/* Deleting moves things to the trash (trash.js): the records as they were, and what others said about them */
export const drop = (what, id) => sp.doc.transact(() => {
  const me = get(sp[what], id); if (!me) return; const recs = [], was = [];
  const out = (name, x) => { const { id: k, ...o } = x; recs.push([name, k, o]); sp[name].delete(k); }, gone = (name, f) => list(sp[name]).filter(f).forEach((x) => out(name, x)), clear = (name, x, k) => { was.push([name, x.id, k, x[k]]); put(sp[name], x.id, { [k]: "" }); };
  const page = (p, whole) => {
    /* of a whole project only the versions saved by hand and the newest one are kept, or it would get very big */
    const s = list(sp.snaps).filter((x) => x.page === p.id).sort((a, b) => b.at - a.at), top = s.find((x) => x.auto); s.forEach((x) => (whole || !x.auto || x === top ? out("snaps", x) : sp.snaps.delete(x.id)));
    const l = list(sp.notes).filter((x) => x.page === p.id).map((x) => x.id); gone("notes", (x) => l.includes(x.id) || l.includes(x.to));
    list(sp.times).filter((x) => x.page === p.id).forEach((x) => clear("times", x, "page")); gone("arcs", (x) => x.page === p.id); out("pages", p);
  };
  const n = what === "projects" ? pagesOf(id).length : 0;
  if (what === "projects") { pagesOf(id).forEach((p) => page(p)); gone("looks", (x) => x.proj === id); gone("times", (x) => x.proj === id); gone("lines", (x) => x.proj === id); gone("arcs", (x) => x.proj === id); list(sp.world).filter((x) => x.proj === id).forEach((x) => clear("world", x, "proj")); }
  if (what === "cast") { gone("looks", (x) => x.char === id); gone("ties", (x) => x.a === id || x.b === id); gone("arcs", (x) => x.char === id); }
  if (what === "cast" || what === "world" || what === "projects") gone("media", (x) => x.owner === id);
  if (what === "pages") page(me, true); else out(what, me);
  put(sp.gone, `${what}|${id}`, { what, ref: id, name: str(me.title || me.name || me.cap) || (what === "media" ? "Photo" : "Untitled"), by: str(S.nick), at: Date.now(), n, recs, was });
});
export const later = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
