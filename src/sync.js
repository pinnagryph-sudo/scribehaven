/* Keeps a space the same for everyone who has it open, and shows who is here. */
import * as Y from "yjs";
import { Awareness, encodeAwarenessUpdate, applyAwarenessUpdate, removeAwarenessStates } from "y-protocols/awareness";
import { Net } from "./net.js";
import { S, sp, info, ui, draw, okColor, str } from "./store.js";
import { give, askAgain } from "./media.js";

export let aware = null;
export const link = { state: "off", why: "", n: 0 };
export const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
export const raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const seats = new Map(); /* connection -> the writers that came through it */
const clocks = new Map(); /* connection -> how far their clock is from ours */
const watchers = new Set();
export const onAware = (f) => watchers.add(f);

export const people = () => {
  const l = new Map();
  aware?.getStates().forEach((s, id) => {
    if (id === aware.clientID || !s.me?.pid) return;
    l.set(s.me.pid, { id, pid: String(s.me.pid), nick: str(s.me.nick, "Someone").slice(0, 30) || "Someone", color: okColor(s.me.color), page: s.me.page, view: s.me.view, chat: s.me.chat, away: !!s.me.away, words: s.me.words | 0, tag: s.me.tag, listen: s.listen });
  });
  return [...l.values()];
};
export const offset = (tag, or = 0) => clocks.get(tag)?.off ?? or;
export const tell = (o = {}) => aware?.setLocalStateField("me", { ...aware.getLocalState()?.me, pid: S.pid, nick: S.nick || "Someone", color: S.color, build: __BUILD__.at, tag: Net.tag, page: ui.view === "write" ? ui.page : "", view: ui.view, ...o });

const greet = (to) => { Net.say({ sv: b64(Y.encodeStateVector(sp.doc)), t: Date.now() }, to); };
/* only asks what time it is there. The quickest answers tell best how far two clocks are apart */
const ping = (to) => Net.say({ pt: Date.now() }, to);
let beat = 0, doc = null;
export function connect() {
  Net.leave();
  clearInterval(beat);
  link.state = "off"; link.n = 0; link.why = "";
  if (!info()?.open) return draw();
  link.state = "wait";
  Net.join(sp.code);
  beat = setInterval(() => { if (link.n) { greet(); ping(); askAgain(); } }, 12000);
  draw();
}
export function start() {
  doc = sp.doc;
  aware = new Awareness(doc);
  tell({ chat: 0, words: 0 });
  doc.on("update", (u, from) => { if (from !== "net") Net.say({ u: b64(u) }); });
  aware.on("update", ({ added, updated, removed }, from) => {
    const ids = [...added, ...updated, ...removed];
    if (from !== "net") Net.say({ aw: b64(encodeAwarenessUpdate(aware, ids)) });
  });
  aware.on("change", () => { watchers.forEach((f) => f()); draw(); });
  connect();
}
export function stop() { Net.leave(); clearInterval(beat); aware?.destroy(); aware = null; seats.clear(); }

Net.on.who = () => S.pid;
Net.on.state = (s, why) => { link.state = s === "on" ? "on" : "wait"; link.why = why || ""; draw(); };
Net.on.peers = (l) => {
  for (const [p, ids] of seats) if (!l.includes(p)) { seats.delete(p); clocks.delete(p); if (aware) removeAwarenessStates(aware, [...ids], "net"); }
  for (const p of l) if (!seats.has(p)) { seats.set(p, new Set()); greet(p); [200, 700, 1500, 3000].forEach((ms) => setTimeout(() => seats.has(p) && ping(p), ms)); if (aware) Net.say({ aw: b64(encodeAwarenessUpdate(aware, [aware.clientID])) }, p); }
  link.n = l.length;
  askAgain();
  draw();
};
Net.on.msg = (from, d) => {
  if (!sp || !aware) return;
  try {
    if (typeof d.u === "string") Y.applyUpdate(sp.doc, raw(d.u), "net");
    if (typeof d.sv === "string") {
      const theirs = raw(d.sv), u = Y.encodeStateAsUpdate(sp.doc, theirs);
      if (u.length > 2) Net.say({ u: b64(u) }, from);
      Net.say({ t0: d.t, t1: Date.now() }, from);
    }
    if (d.pt) Net.say({ t0: d.pt, t1: Date.now() }, from);
    if (d.t0) {
      const n = Date.now(), trip = n - d.t0, c = clocks.get(from);
      if (c) c.trip *= 1.03;
      if (!c || trip <= c.trip) clocks.set(from, { trip, off: d.t1 + trip / 2 - n });
    }
    if (typeof d.aw === "string") {
      const u = raw(d.aw), was = new Set(aware.getStates().keys());
      applyAwarenessUpdate(aware, u, "net");
      aware.getStates().forEach((s, id) => { if (s.me?.tag === from || (!was.has(id) && !s.me)) seats.get(from)?.add(id); });
    }
    if (typeof d.need === "string") give(d.need, from);
  } catch (e) { console.warn("A message couldn't be read", e); }
};
