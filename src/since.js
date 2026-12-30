/* What the others did since this person was last here. Yjs numbers every change, so it is enough to remember how far the numbers were at the last visit. */
import * as Y from "yjs";
import { S, sp, info, get, list, str, save, pagesOf } from "./store.js";
import { b64, raw } from "./sync.js";
import { isMe, messages } from "./people.js";

const GAP = 30 * 60000;
export const back = () => (sp && info()?.open ? S.back?.[sp.code] : null);
let base = { of: null, m: null };
const far = () => { const b = back(); if (!b) return null; if (base.of !== b.sv) { let m = null; try { m = Y.decodeStateVector(raw(b.sv)); } catch {} base = { of: b.sv, m }; } return base.m; };
/* called all the time while somebody uses the app */
export const visit = (away, leaving) => {
  if (away || !sp || !info()?.open) return;
  const c = sp.code, w = S.was?.[c], now = Date.now(); if (w && now - w.at < (leaving ? 0 : 30000)) return;
  /* a list nobody has looked at yet stays and only gets longer */
  if (w && now - w.at > GAP && (!S.back?.[c] || S.back[c].shown)) { S.back = { ...S.back, [c]: { ...w } }; memo = null; }
  S.was = { ...S.was, [c]: { at: now, sv: b64(Y.encodeStateVector(sp.doc)) } }; save();
};
/* the moment somebody leaves counts, so the store writes it down right after this */
const bye = () => { if (S.was?.[sp?.code]?.at > Date.now() - 6e4) visit(false, true); };
addEventListener("pagehide", bye, true); document.addEventListener("visibilitychange", () => { if (document.hidden) bye(); }, true);
export const enough = () => { const o = { ...S.back }; delete o[sp.code]; S.back = o; memo = null; save(); };
/* the part of a piece that is new and from somebody else: [who, from which letter on] */
export const newer = (it) => {
  const m = far(); if (!m || !it) return null;
  const k = m.get(it.id.client) || 0; if (it.id.clock + it.length <= k) return null;
  const pid = sp.writers.get(String(it.id.client)); return !pid || isMe(pid) ? null : [pid, Math.max(0, k - it.id.clock)];
};
const count = (t) => (t.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []).length;
const wrote = (type, by) => { for (let i = type?._start; i; i = i.right) { if (i.deleted) continue; if (i.content instanceof Y.ContentType) { wrote(i.content.type, by); for (const k of by.keys()) by.set(k, by.get(k) + "\n"); } else if (i.content instanceof Y.ContentString) { const n = newer(i); if (n) by.set(n[0], (by.get(n[0]) || "") + i.content.str.slice(n[1])); else for (const k of by.keys()) by.set(k, by.get(k) + "\u0001"); } } return by; };
const words = (type) => [...wrote(type, new Map())].map(([pid, t]) => [pid, count(t)]).filter(([, n]) => n);
const share = (n) => (sp.doc.share.has(n) ? sp.doc.share.get(n) : null);
/* one record: who made it, or who changed something in it */
const touched = (map, id) => { const it = map._map.get(id), made = it && !it.deleted && newer(it); if (made) return { pid: made[0], made: true }; const v = map.get(id); if (v?._map) for (const [k, x] of v._map) if (!/^(order|words|edited|state)$/.test(k) && !x.deleted) { const n = newer(x); if (n) return { pid: n[0] }; } for (const [pid] of words(share(`f:${id}:notes`))) return { pid }; return null; };

let memo = null, seen = null, dirty = 0, at = 0;
const work = () => {
  const nick = (pid) => str(get(sp.people, pid)?.nick, "Someone").slice(0, 30) || "Someone", l = [], b = back();
  for (const p of list(sp.projects)) for (const g of pagesOf(p.id)) for (const [pid, n] of words(share("page:" + g.id))) l.push({ k: "page", who: nick(pid), n, id: g.id, name: str(g.title, "Untitled") || "Untitled", in: str(p.title), fresh: !!newer(sp.pages._map.get(g.id)) });
  const people = new Map();
  for (const c of list(sp.cast)) { const t = touched(sp.cast, c.id); if (t) people.set(c.id, { k: "cast", who: nick(t.pid), id: c.id, name: str(c.name) || "No name", fresh: t.made }); }
  for (const x of list(sp.looks)) { const t = !people.has(x.char) && get(sp.cast, x.char) && touched(sp.looks, x.id); if (t) people.set(x.char, { k: "cast", who: nick(t.pid), id: x.char, name: str(get(sp.cast, x.char).name) || "No name" }); }
  l.push(...people.values());
  for (const w of list(sp.world)) { const t = touched(sp.world, w.id); if (t) l.push({ k: "world", who: nick(t.pid), id: w.id, name: str(w.name) || "No name", fresh: t.made }); }
  const many = (k, map, ok = () => true) => { const m = new Map(); for (const x of list(map)) { const n = ok(x) && newer(map._map.get(x.id)); if (n) m.set(nick(n[0]), (m.get(nick(n[0])) || 0) + 1); } for (const [who, n] of m) l.push({ k, who, n }); };
  many("photo", sp.media, (x) => x.section !== "Cover"); many("edit", sp.notes, (x) => x.kind === "edit" && get(sp.pages, x.page)); many("note", sp.notes, (x) => x.kind !== "edit" && get(sp.pages, x.to ? get(sp.notes, x.to)?.page : x.page)); many("track", sp.tracks); many("time", sp.times); many("line", sp.lines);
  const m = new Map(); for (const x of messages()) if (x.at > b.at && !isMe(x.by) && x.k !== "nudge") m.set(nick(x.by), (m.get(nick(x.by)) || 0) + 1); for (const [who, n] of m) l.push({ k: "chat", who, n });
  return l;
};
export const since = () => {
  if (!back()) return [];
  if (seen !== sp.doc) { seen = sp.doc; memo = null; sp.doc.on("update", () => { dirty = 1; }); }
  if (!memo || (dirty && Date.now() - at > 2500)) { dirty = 0; at = Date.now(); try { memo = work(); } catch (e) { console.warn(e); memo = []; } }
  return memo;
};
export const shown = () => { const b = back(); if (b && !b.shown) { b.shown = true; save(); } };
