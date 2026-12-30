/* Several projects become one: the text, and everything that belongs to it. Nothing people wrote gets lost on the way. */
import { sp, get, put, list, pagesOf, text, str, S, save } from "./store.js";
import { linesFor, linesOf } from "./plot.js";

const join1 = (from, into) => {
  const was = get(sp.projects, from), name = str(was.title) || "Untitled";
  const last = Math.max(0, ...pagesOf(into).map((p) => p.order ?? 0));
  pagesOf(from).forEach((p, i) => put(sp.pages, p.id, { proj: into, order: last + (i + 1) * 1000 }));
  const addText = (a, b, head) => { const t = text(a, "notes").toString().trim(); if (!t) return; const n = text(b, "notes"); n.insert(n.length, `${n.length ? "\n\n" : ""}${head ? head + "\n" : ""}${t}`); };
  addText("project-" + from, "project-" + into, `From “${name}”`);
  /* how a character is in this story. Two different answers to the same question are both kept, the second one in the notes */
  const LOOK = { alias: "Goes by", role: "Role", age: "Age", look: "Looks", change: "What is different here" };
  for (const l of list(sp.looks).filter((x) => x.proj === from)) {
    const { id, ...r } = l, to = `${l.char}|${into}`, has = get(sp.looks, to);
    if (!has) { put(sp.looks, to, { ...r, proj: into }); addText(id, to, ""); }
    else {
      const o = {}, both = [];
      for (const [k, v] of Object.entries(r)) { if (["char", "proj", "order", "title"].includes(k) || !v) continue; if (!has[k]) o[k] = v; else if (has[k] !== v && LOOK[k]) both.push(`${LOOK[k]}: ${v}`); }
      put(sp.looks, to, o);
      if (both.length) { const n = text(to, "notes"); n.insert(n.length, `${n.length ? "\n\n" : ""}In “${name}”\n${both.join("\n")}`); }
      addText(id, to, both.length ? "" : `In “${name}”`);
    }
    sp.looks.delete(id);
  }
  const known = new Set(list(sp.ties).filter((t) => t.proj === into).map((t) => `${t.a}|${t.b}|${t.type}|${t.label || ""}`));
  for (const t of list(sp.ties).filter((x) => x.proj === from)) { if (known.has(`${t.a}|${t.b}|${t.type}|${t.label || ""}`)) sp.ties.delete(t.id); else put(sp.ties, t.id, { proj: into }); }
  for (const e of list(sp.times).filter((x) => x.proj === from)) put(sp.times, e.id, { proj: into });
  /* two storylines with the same name become one */
  const twin = new Map(linesOf(from).map((l) => [l.id, linesOf(into).find((x) => str(x.name).toLowerCase() === str(l.name).toLowerCase())?.id]));
  for (const [id, same] of twin) if (same) { addText(id, same, ""); sp.lines.delete(id); } else put(sp.lines, id, { proj: into });
  for (const p of pagesOf(into)) if (p.lines) put(sp.pages, p.id, { lines: [...new Set(str(p.lines).split(" ").map((x) => twin.get(x) || x))].join(" ") });
  /* the arc of a character in both stories: what is only in one of them is kept, and two different answers stand one after the other */
  for (const a of list(sp.arcs).filter((x) => x.proj === from)) { const { id, ...r } = a, to = `${r.char}|${into}`, has = get(sp.arcs, to) || {}, o = {}; for (const k of ["from", "turn", "to"]) { const [x, y] = [str(has[k]).trim(), str(r[k]).trim()]; if (y) o[k] = x && x !== y ? `${x} / ${y}` : y; } put(sp.arcs, to, { char: r.char, proj: into, ...o }); sp.arcs.delete(id); }
  for (const w of list(sp.world).filter((x) => x.proj === from)) put(sp.world, w.id, { proj: into });
  for (const m of list(sp.media)) if (m.proj === from || m.owner === from) put(sp.media, m.id, { proj: m.proj === from ? into : m.proj, owner: m.owner === from ? into : m.owner });
  for (const s of list(sp.spots).filter((x) => x.id.startsWith(from + "|"))) { const to = into + s.id.slice(from.length); if (!sp.spots.has(to)) put(sp.spots, to, { x: s.x, y: s.y }); sp.spots.delete(s.id); }
  const t = get(sp.projects, into), o = {};
  for (const k of ["cover", "art", "genre", "about", "author"]) if (!t[k] && was[k]) o[k] = was[k];
  put(sp.projects, into, o);
  for (const g of list(sp.given)) if (g.ref === from) sp.given.delete(g.id);
  sp.projects.delete(from);
};
export const joinProjects = (froms, into, title) => sp.doc.transact(() => {
  for (const f of froms) if (f !== into && sp.projects.has(f)) join1(f, into);
  put(sp.projects, into, { edited: Date.now(), ...(title ? { title } : {}) });
  for (const f of froms) { if (S.opened) delete S.opened[f]; if (S.last) delete S.last[f]; }
  save();
});
/* a section that ended up in the wrong story */
export const sendPage = (id, into) => { const l = pagesOf(into), p = get(sp.pages, id); put(sp.pages, id, { proj: into, ...(p?.lines ? { lines: linesFor(p.lines, into) } : {}), order: Math.max(0, ...l.map((p) => p.order ?? 0)) + 1000 }); };
