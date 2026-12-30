/* The plan of a story. A card on the board is the section itself, so the plan and the text can't drift apart.
   What a section needs for it is kept in its record: pov, place, who and lines (ids with spaces between them). What happens in it is a long text that two people can type in at once. */
import { sp, get, put, add, list, pagesOf, placePages, text, str, COLORS } from "./store.js";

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
