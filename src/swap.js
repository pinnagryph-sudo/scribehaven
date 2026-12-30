/* Finding and replacing in every section at once. It works on the saved text itself, so sections don't have to be open, and bold or colored words stay as they are. */
import * as Y from "yjs";
import { sp, put, get } from "./store.js";
import { jsonOf, plain, count, version, fold } from "./editor.js";

const MARK = "swap", MOST = 400;
const texts = (n, l = []) => { for (const c of n.toArray()) c instanceof Y.XmlText ? l.push(c) : c instanceof Y.XmlElement && texts(c, l); return l; };
const flat = (t) => { let s = ""; const f = []; for (const d of t.toDelta()) { const x = typeof d.insert === "string" ? d.insert : "\ufffc"; f.push([s.length, d.attributes || {}]); s += x; } return { s, at: (i) => f.findLast(([a]) => a <= i)?.[1] || {} }; };
const LETTER = /[\p{L}\p{N}_]/u;
/* Mira becomes Nora, MIRA becomes NORA. Only when capitals aren't looked at */
const like = (was, q, to, exact) => (exact || !to ? to : was.length > 1 && was === was.toUpperCase() && was !== was.toLowerCase() && q !== q.toUpperCase() ? to.toUpperCase() : was[0] !== was[0].toLowerCase() && q[0] === q[0].toLowerCase() ? to[0].toUpperCase() + to.slice(1) : to);
/* every place: which section, which piece of text, where, and the words around it */
export const seek = (pages, o) => {
  const q = o.exact ? fold(o.q, true) : fold(o.q), l = []; let more = false; if (!q.trim()) return { l, more };
  for (const p of pages) for (const [n, t] of texts(sp.doc.getXmlFragment("page:" + p.id)).entries()) {
    const { s } = flat(t), f = o.exact ? fold(s, true) : fold(s);
    for (let i = f.indexOf(q); i >= 0; i = f.indexOf(q, i + q.length)) {
      const z = i + q.length; if (o.whole && ((LETTER.test(q[0]) && LETTER.test(s[i - 1] || "")) || (LETTER.test(q.at(-1)) && LETTER.test(s[z] || "")))) continue;
      if (l.length === MOST) return { l, more: true };
      const was = s.slice(i, z); l.push({ k: `${p.id}|${n}|${i}`, page: p.id, n, i, was, to: like(was, o.q, o.to, o.exact), a: s.slice(Math.max(0, i - 45), i), z: s.slice(z, z + 45), cut: i > 45, long: s.length > z + 45 });
    }
  }
  return { l, more };
};
let undo = null;
const tidy = (ids) => { for (const id of ids) { const g = get(sp.pages, id); if (!g) continue; put(sp.pages, id, { words: count(plain(jsonOf(id))) }); if (sp.projects.has(g.proj)) put(sp.projects, g.proj, { edited: Date.now() }); } };
/* l: the places as they were shown. False when the text has changed since */
export const swap = (pages, o, l) => {
  const now = new Map(seek(pages, o).l.map((x) => [x.k, x])); if (l.some((x) => now.get(x.k)?.was !== x.was || now.get(x.k).a !== x.a || now.get(x.k).z !== x.z)) return false;
  const ids = [...new Set(l.map((x) => x.page))], frags = ids.map((id) => sp.doc.getXmlFragment("page:" + id));
  ids.forEach((id) => version(id, "Before replacing"));
  undo?.destroy(); undo = new Y.UndoManager(frags, { trackedOrigins: new Set([MARK]), captureTimeout: 0 });
  sp.doc.transact(() => ids.forEach((id, k) => {
    const all = texts(frags[k]);
    /* from the back, so the places in front stay right. The new word goes in after the first letter of the old one: comments and cursors keep their place that way */
    for (const x of l.filter((y) => y.page === id).sort((a, b) => b.n - a.n || b.i - a.i)) { const t = all[x.n], at = flat(t).at(x.i); if (x.to) t.insert(x.i + 1, x.to, at); if (x.was.length > 1) t.delete(x.i + 1 + x.to.length, x.was.length - 1); t.delete(x.i, 1); }
  }), MARK);
  tidy(ids); return ids.length;
};
export const unswap = (ids) => { const y = !!undo?.undo(); undo?.destroy(); undo = null; tidy(ids); return y; };
