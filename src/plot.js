/* The plan of a story. A card on the board is the section itself, so the plan and the text can't drift apart.
   What a section needs for it is kept in its record: pov, place, who and lines (ids with spaces between them). What happens in it is a long text that two people can type in at once. */
import { sp, get, put, add, list, pagesOf, addPage, placePages, text, str, COLORS } from "./store.js";

export const ids = (v) => str(v).split(" ").filter(Boolean);
export const story = (proj) => pagesOf(proj).filter((p) => p.kind !== "notes");
export const linesOf = (proj) => list(sp.lines).filter((l) => l.proj === proj);
export const linesIn = (p) => ids(p.lines).map((id) => get(sp.lines, id)).filter((l) => l && l.proj === p.proj);
export const whoIn = (p) => [...new Set([...(get(sp.cast, p.pov) ? [p.pov] : []), ...ids(p.who)])].map((id) => get(sp.cast, id)).filter(Boolean);
export const sumOf = (id) => text(id, "notes").toString().trim();
export const planned = (p) => !!(p.pov || p.place || p.who || p.lines || sumOf(p.id));
export const flip = (id, key, x) => { const l = ids(get(sp.pages, id)?.[key]); put(sp.pages, id, { [key]: (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]).join(" ") }); };
export const newLine = (proj, name) => { const l = linesOf(proj), used = new Set(l.map((x) => x.color)); return add(sp.lines, { proj, name: name.trim().slice(0, 60) || "Storyline", color: COLORS.find((c) => !used.has(c)) || COLORS[l.length % COLORS.length], order: (l.at(-1)?.order ?? 0) + 1000 }); };
/* chapters with the scenes under them. Scenes in front of the first chapter have a group without one */
export const groups = (proj) => { const l = []; for (const p of story(proj)) { if (p.kind !== "scene" || !l.length) l.push({ head: p.kind === "scene" ? null : p, scenes: [] }); if (p.kind === "scene") l.at(-1).scenes.push(p); } return l; };
export const idsOf = (g) => [...(g.head ? [g.head.id] : []), ...g.scenes.map((p) => p.id)];
/* one place earlier or later: a scene among all sections, a chapter with its scenes among the chapters */
export const nudgeCard = (proj, id, by) => {
  const g = groups(proj), i = g.findIndex((x) => x.head?.id === id);
  if (i >= 0) { const j = i + by; if (j < 0 || j >= g.length || !g[j].head) return; return placePages(idsOf(g[i]), by < 0 ? idsOf(g[j])[0] : g[j + 1] ? idsOf(g[j + 1])[0] : ""); }
  const l = story(proj), k = l.findIndex((p) => p.id === id); if (k < 0 || !l[k + by]) return; placePages([id], by < 0 ? l[k - 1].id : l[k + 2]?.id || "");
};
/* the longest stretch between two sections of a storyline, and what comes after its last one: [how many, the section before it, how many at the end, its last section] */
export const gap = (l, has) => { let best = [0, null], last = -1; l.forEach((p, i) => { if (!has(p)) return; if (last >= 0 && i - last - 1 > best[0]) best = [i - last - 1, l[last]]; last = i; }); return [...best, last < 0 ? 0 : l.length - 1 - last, l[last]]; };
/* storylines of one story in another one: the one with the same name, or a new one */
export const linesFor = (lines, into) => ids(lines).map((id) => { const l = get(sp.lines, id); if (!l || l.proj === into) return l && id; const has = linesOf(into).find((x) => str(x.name).toLowerCase() === str(l.name).toLowerCase()); if (has) return has.id; const n = newLine(into, str(l.name)); put(sp.lines, n, { color: l.color }); const t = sumOf(id); if (t) text(n, "notes").insert(0, t); return n; }).filter(Boolean).join(" ");

/* a character's arc: one record for the whole story and one for each section. The id says whose it is and where */
export const arcOf = (char, proj) => get(sp.arcs, `${char}|${proj}`) || {};
export const stepOf = arcOf;
export const setArc = (char, kind, id, o) => put(sp.arcs, `${char}|${id}`, { char, [kind]: id, ...o });
/* An outline goes into a story either as new chapters, or onto the chapters that are already there, at the place where each step usually comes. What a step says stands on the card as a hint and is never taken for something the writers wrote.
   Returns how to take it back */
export const useOutline = (proj, o, fit) => {
  const l = groups(proj).filter((g) => g.head).map((g) => g.head), made = [], was = [];
  sp.doc.transact(() => {
    if (fit && l.length) {
      const say = new Map(); o.steps.forEach(([at, t, d]) => { const p = l[Math.min(l.length - 1, Math.floor(at * l.length))]; say.set(p.id, [...(say.get(p.id) || []), `${t}: ${d}`]); });
      for (const p of l) { was.push([p.id, { hint: str(p.hint) }]); put(sp.pages, p.id, { hint: (say.get(p.id) || []).join("\n") }); }
    } else {
      /* a new project has one empty chapter, which becomes the first step */
      const only = story(proj), first = only.length === 1 && !only[0].words && !planned(only[0]) && !only[0].hint ? only[0] : null;
      o.steps.forEach(([, t, d], i) => { if (!i && first) { was.push([first.id, { title: str(first.title), hint: "" }]); put(sp.pages, first.id, { title: t, hint: d }); } else { const id = addPage(proj, t, "chapter"); put(sp.pages, id, { hint: d }); made.push(id); } });
    }
  });
  /* chapters somebody has started on in the meantime stay */
  return { n: made.length + (fit ? 0 : was.length), undo: () => sp.doc.transact(() => { for (const [id, x] of was) if (sp.pages.has(id)) put(sp.pages, id, x); for (const id of made) { const p = get(sp.pages, id); if (p && !p.words && !planned(p)) sp.pages.delete(id); } }) };
};
