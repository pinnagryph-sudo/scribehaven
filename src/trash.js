/* What was deleted stays in the space for 30 days, together with everything that went along with it, and can be put back by anyone who writes there.
   The text of a section and the long notes are never touched by deleting. They only go when something is deleted for good. */
import { sp, ui, list, get, put, add, pickProject, str, toast, draw } from "./store.js";

export const DAYS = 30;
const KINDS = { projects: "Project", pages: "Section", cast: "Character", world: "World entry", times: "Event", media: "Photo", lines: "Storyline" };
export const kindOf = (g) => KINDS[g.what] || "";
export const trash = () => list(sp.gone).sort((a, b) => b.at - a.at);
export const daysLeft = (g) => Math.max(1, Math.ceil((g.at + DAYS * 864e5 - Date.now()) / 864e5));
const map = (m) => (["projects", "pages", "cast", "looks", "world", "media", "ties", "snaps", "notes", "times", "lines", "arcs"].includes(m) ? sp[m] : null);

/* Puts something back. Returns where it went if that isn't where it was */
export const putBack = (key) => {
  const g = get(sp.gone, key); if (!g || !map(g.what)) return null;
  let to = "";
  sp.doc.transact(() => {
    const recs = structuredClone(g.recs || []), main = recs.find(([m, id]) => m === g.what && id === g.ref), mine = new Set(recs.map(([m, id]) => `${m}|${id}`));
    if (g.what === "pages" && main && !sp.projects.has(main[2].proj)) {
      const p = get(sp.projects, ui.proj)?.id || list(sp.projects)[0]?.id || add(sp.projects, { title: "Untitled project", genre: "", about: "" });
      main[2] = { ...main[2], proj: p }; to = str(get(sp.projects, p).title) || "Untitled";
    }
    const live = (m, id) => !id || sp[m].has(id) || mine.has(`${m}|${id}`), bin = trash().filter((x) => x.id !== key);
    for (const [m, id, o] of recs) {
      const t = map(m); if (!t || t.has(id)) continue;
      /* a relationship needs both people. If the other one is deleted too, it waits and comes back with them */
      if (id !== g.ref) {
        const inBin = (k, x) => bin.find((b) => b.what === k && b.ref === x), who = m === "ties" ? [o.a, o.b] : m === "looks" || m === "arcs" ? [o.char] : [], gone = who.filter((x) => !live("cast", x)), tale = /^(ties|looks|times|lines)$/.test(m) && o.proj && !live("projects", o.proj) ? o.proj : "";
        const other = gone.map((x) => inBin("cast", x)).find(Boolean) || (tale && inBin("projects", tale));
        if (other) { put(sp.gone, other.id, { recs: [...(get(sp.gone, other.id).recs || []), [m, id, o]] }); continue; }
        if (gone.length) continue;
      }
      if (m === "times" && o.proj && !live("projects", o.proj)) o.proj = "";
      put(t, id, o);
    }
    for (const [m, id, k, v] of g.was || []) { const x = get(map(m), id); if (x && !x[k]) put(map(m), id, { [k]: v }); }
    sp.gone.delete(key);
  });
  if (g.what === "projects") pickProject(g.ref); else if (g.what === "pages" && (!ui.proj || !ui.page)) pickProject(get(sp.pages, g.ref)?.proj || ui.proj);
  return { name: g.name, to };
};
const wipe = (id, page) => { const t = sp.doc.share; if (page && t.has("page:" + id)) { const f = sp.doc.getXmlFragment("page:" + id); f.delete(0, f.length); } for (const n of [...t.keys()]) if (n.startsWith(`f:${id}:`) || n.startsWith(`f:project-${id}:`)) { const x = sp.doc.getText(n); x.delete(0, x.length); } };
export const forever = (key) => sp.doc.transact(() => {
  const g = get(sp.gone, key); if (!g) return;
  for (const [m, id] of g.recs || []) if (/^(projects|pages|cast|looks|world|times|lines)$/.test(m) && !sp[m].has(id)) wipe(id, m === "pages");
  sp.gone.delete(key);
});
/* once whenever a space is opened */
export const sweep = () => { for (const g of trash()) if (g.at < Date.now() - DAYS * 864e5) forever(g.id); };
/* right after deleting, the message has a button for it */
export const undoGone = (what, id) => { const g = get(sp.gone, `${what}|${id}`); if (!g) return; toast(`Deleted: ${g.name}`, ["Put it back", () => { const r = putBack(g.id); if (r) toast(r.to ? `It's back, in “${r.to}”.` : "It's back."); draw(); }]); };
