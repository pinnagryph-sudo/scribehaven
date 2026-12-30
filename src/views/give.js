/* Something from a private desk, copied into a shared space. The copy gets its own section there, and the original stays where it is. */
import { html, icon, btn, ib, pick, plural, when, menu, realityName, face } from "../ui.js";
import { S, sp, ui, info, save, draw, go, add, put, get, list, uid, str, text, hue, pagesOf, addPage, pickProject, openSpace, newSpace, toast } from "../store.js";
import { blobOf, keep, urlOf } from "../media.js";
import { jsonOf, pour, learnNames, whoIsIn } from "../editor.js";
import { ids as idsIn, planned, whoIn } from "../plot.js";
import { KINDS } from "../content/world.js";

const nameOf = (x, or) => str(x?.name) || str(x?.title) || or;
export const isPrivate = () => !info().open;
/* kind: cast, tree, world, photo, story or page. With any: every other space can be chosen, not only shared ones */
export const offer = (kind, id = "", any = false, fam = null) => {
  const g = { kind, id, any, fam: fam?.id || "", no: {}, looks: true, ties: true, notes: true, cast: [], world: [], pages: [], proj: "" };
  if (kind === "cast") g.cast = [get(sp.cast, id)];
  if (kind === "world") g.world = [get(sp.world, id)];
  if (kind === "tree") g.cast = list(sp.cast).filter((c) => (!id || get(sp.looks, `${c.id}|${id}`)) && (!fam || fam.ids.includes(c.id)));
  if (kind === "story" || kind === "page") {
    const p = kind === "page" ? get(sp.pages, id) : null; g.proj = p ? p.proj : id; g.pages = p ? [p] : pagesOf(id);
    learnNames();
    const seen = new Set([...g.pages.flatMap((x) => [...whoIsIn(x.id)]), ...(p ? [] : list(sp.times).filter((t) => t.proj === id).flatMap((t) => str(t.who).split(" "))), ...g.pages.flatMap((x) => [x.place, ...whoIn(x).map((c) => c.id)])]);
    g.cast = list(sp.cast).filter((c) => seen.has(c.id) || (!p && get(sp.looks, `${c.id}|${id}`)));
    g.world = list(sp.world).filter((w) => seen.has(w.id) || (!p && w.proj === id));
  }
  g.t = fam ? `Family tree of ${fam.name}` : kind === "tree" ? (id ? `Family tree of ${realityName(list(sp.looks).find((l) => l.proj === id) || {})}` : "Family tree") : kind === "photo" ? str(get(sp.media, id)?.cap) || "Photo" : kind === "page" ? nameOf(g.pages[0], "Untitled") : nameOf(kind === "story" ? get(sp.projects, id) : g.cast[0] || g.world[0], "No name");
  g.to = targets(g)[0]?.[0] || "+";
  Object.assign(ui, { give: g, pop: "", shot: "" }); draw();
};
const targets = (g) => S.spaces.filter((s) => s.code !== sp.code && (g.any || s.open)).sort((a, b) => b.at - a.at).map((s) => [s.code, g.any ? `${s.name}${s.open ? " (shared)" : " (only you)"}` : s.name]);
const chosen = (g) => {
  const cast = g.cast.filter((c) => !g.no[c.id]), ids = new Set(cast.map((c) => c.id)), world = g.world.filter((w) => !g.no[w.id]), pages = g.pages.filter((p) => g.notes || p.kind !== "notes" || g.kind === "page");
  const main = g.kind === "tree" ? g.id : g.proj, own = (r) => r === main && !!main;
  const all = list(sp.looks).filter((l) => ids.has(l.char)), other = all.filter((l) => !own(l.proj)), looks = all.filter((l) => own(l.proj) || g.looks), reals = new Set(looks.map((l) => l.proj)); if (g.proj) reals.add(g.proj);
  const ties = g.kind === "tree" || (g.kind !== "cast" && g.ties) ? list(sp.ties).filter((t) => ids.has(t.a) && ids.has(t.b) && (!t.proj || reals.has(t.proj))) : [];
  return { cast, ids, world, pages, main, other, looks, reals, ties };
};
const hasPlan = (g) => g.pages.some(planned);
const hasNotes = (g) => (/^(story|page)$/.test(g.kind) && hasPlan(g)) || (g.kind === "story" && (g.pages.some((p) => p.kind === "notes") || text("project-" + g.proj, "notes").length > 0 || hasTimes(g)));
const hasTimes = (g) => g.kind === "story" && list(sp.times).some((t) => t.proj === g.proj);
/* everything is read here first, because opening the other space closes this one */
async function gather(g) {
  const c = chosen(g), docs = c.pages.map((p) => ({ p, doc: JSON.stringify(jsonOf(p.id)) })), said = docs.map((d) => d.doc).join(" "), project = g.proj ? get(sp.projects, g.proj) : null;
  const worlds = new Set(c.world.map((w) => w.id)), covers = new Set([...c.cast, ...c.looks, ...c.world, ...(project ? [project] : [])].map((x) => x.cover).filter(Boolean));
  const media = list(sp.media).filter((m) => m.id === (g.kind === "photo" ? g.id : "") || covers.has(m.id) || said.includes(`"${m.id}"`) || worlds.has(m.owner) || (c.ids.has(m.owner) && (!m.proj || c.reals.has(m.proj))));
  const notes = {}, note = (id) => { const t = text(id, "notes").toString(); if (t) notes[id] = t; };
  [...c.cast, ...c.looks, ...c.world].forEach((x) => note(x.id)); const times = project && g.kind === "story" && g.notes ? list(sp.times).filter((t) => t.proj === project.id) : []; times.forEach((t) => note(t.id)); if (project && g.kind === "story" && g.notes) note("project-" + project.id);
  if (g.notes) c.pages.forEach((p) => note(p.id)); const lines = g.notes && project ? list(sp.lines).filter((l) => l.proj === project.id && (g.kind === "story" || c.pages.some((p) => idsIn(p.lines).includes(l.id)))) : []; lines.forEach((l) => note(l.id)); const mine = new Set(c.pages.map((p) => p.id)), arcs = g.notes && project ? list(sp.arcs).filter((a) => c.ids.has(a.char) && (mine.has(a.page) || (g.kind === "story" && a.proj === project.id))) : [];
  const every = list(sp.cast), spots = [];
  for (const map of ["all", ...c.reals]) for (const x of c.cast) { const s = get(sp.spots, `${map}|${x.id}`), i = every.findIndex((e) => e.id === x.id); if (s || (map === "all" && g.kind === "tree")) spots.push({ map, id: x.id, x: s?.x ?? 40 + (i % 5) * 192, y: s?.y ?? 40 + ((i / 5) | 0) * 198 }); }
  const names = new Map(c.looks.map((l) => [l.proj, realityName(l)])), blobs = new Map();
  for (const m of media) { const b = await blobOf(m.id); if (b) blobs.set(m.id, b); }
  return { ...c, plan: g.notes, docs, times, lines, arcs, project, media, notes, spots, names, blobs };
}
async function send(g, name) {
  if (g.busy) return; g.busy = true; draw();
  const from = info().name, wasOpen = info().open, key = `${g.kind}|${g.id}${g.fam && "|" + g.fam}`;
  try {
    const b = await gather(g), fresh = g.to === "+";
    if (fresh) await newSpace(name.trim() || "Our space", true, "empty"); else await openSpace(g.to);
    const shared = info().open, gid = shared ? uid() : "", id = new Map(), real = new Map(), to = (x) => id.get(x) || "";
    /* whoever came along earlier is not copied twice: the story and the tree use the copy that is already here */
    const had = new Set(), again = (l, map, direct) => { const here = new Map(list(map).filter((x) => x.src).map((x) => [x.src, x.id])); for (const x of l) { const k = !direct && here.get(x.id); if (k) had.add(x.id); id.set(x.id, k || uid()); } };
    again(b.cast, sp.cast, g.kind === "cast"); again(b.world, sp.world, g.kind === "world"); again(b.media, sp.media, g.kind === "cast" || g.kind === "world" || g.kind === "photo"); again(b.pages, sp.pages, true);
    /* a photo nobody has here keeps its name, so it can still arrive */
    for (const m of b.media) if (b.blobs.has(m.id) && !had.has(m.id)) await keep(to(m.id), b.blobs.get(m.id));
    const proj = b.project ? uid() : ""; if (proj) { id.set(b.project.id, proj); real.set(b.project.id, proj); }
    for (const r of b.reals) if (!real.has(r)) real.set(r, "~" + uid());
    const note = (was, now) => { if (b.notes[was]) text(now, "notes").insert(0, b.notes[was]); };
    const low = Math.max(-1e9, ...list(sp.cast).map((x, i) => get(sp.spots, `all|${x.id}`)?.y ?? 40 + ((i / 5) | 0) * 198)), first = Math.min(1e9, ...b.spots.filter((s) => s.map === "all").map((s) => s.y)), shift = low > -1e9 && first < 1e9 ? low + 210 - first : 0;
    sp.doc.transact(() => {
      const now = Date.now(), looksHere = new Set(list(sp.looks).map((l) => `${l.char}|${realityName(l)}`)), tiesHere = new Set(list(sp.ties).filter((t) => !t.proj).map((t) => `${t.a}|${t.b}|${t.type}`));
      if (proj) { const { id: _, order: _o, ...r } = b.project; add(sp.projects, { ...r, title: g.kind === "page" ? g.t : r.title, cover: to(r.cover), from: gid }, proj); note("project-" + b.project.id, "project-" + proj); }
      b.cast.forEach((c, i) => { if (had.has(c.id)) return; const { id: was, ...r } = c; put(sp.cast, to(was), { ...r, cover: to(r.cover), order: now + i, src: was }); note(was, to(was)); });
      for (const l of b.looks) { const { id: was, ...r } = l, k = `${to(l.char)}|${real.get(l.proj)}`; if (had.has(l.char) && real.get(l.proj) !== proj && looksHere.has(`${to(l.char)}|${b.names.get(l.proj)}`)) continue; put(sp.looks, k, { ...r, char: to(l.char), proj: real.get(l.proj), title: real.get(l.proj) === proj ? "" : b.names.get(l.proj), cover: to(r.cover) }); note(was, k); }
      b.world.forEach((w, i) => { if (had.has(w.id)) return; const { id: was, ...r } = w; put(sp.world, to(was), { ...r, cover: to(r.cover), proj: to(r.proj), order: now + i, src: was }); note(was, to(was)); });
      for (const t of b.ties) { if (!t.proj && tiesHere.has(`${to(t.a)}|${to(t.b)}|${t.type}`)) continue; const { id: _, ...r } = t; add(sp.ties, { ...r, a: to(t.a), b: to(t.b), proj: t.proj ? real.get(t.proj) : "" }); }
      for (const s of b.spots) if (g.kind === "tree" && gid && s.map === (g.id || "all")) put(sp.spots, `${gid}|${to(s.id)}`, { x: s.x, y: s.y });
      for (const s of b.spots) if (!had.has(s.id)) put(sp.spots, `${s.map === "all" ? "all" : real.get(s.map)}|${to(s.id)}`, { x: s.x, y: s.y + (s.map === "all" ? shift : 0) });
      for (const m of b.media) { if (had.has(m.id)) continue; const { id: was, ...r } = m; put(sp.media, to(was), { ...r, src: was, owner: to(r.owner) || "board", section: to(r.owner) || r.owner === "board" ? r.section : "Mood board", proj: real.get(r.proj) || "" }); }
      const lastTime = list(sp.times).at(-1)?.order ?? 0; b.times.forEach((t, i) => { const { id: was, ...r } = t, now = uid(); add(sp.times, { ...r, proj, page: to(r.page), who: str(r.who).split(" ").map(to).filter(Boolean).join(" "), order: lastTime + (i + 1) * 1000 }, now); note(was, now); });
      for (const l of b.lines) { const { id: was, ...r } = l, now = uid(); id.set(was, now); add(sp.lines, { ...r, proj }, now); note(was, now); }
      for (const a of b.arcs) { const { id: _, ...r } = a, where = r.page ? to(r.page) : proj; put(sp.arcs, `${to(r.char)}|${where}`, { ...r, char: to(r.char), ...(r.page ? { page: where } : { proj }) }); }
      for (const { p } of b.docs) { const { id: was, pov, place, who, lines, hint, ...r } = p, many = (x) => idsIn(x).map(to).filter(Boolean).join(" "); put(sp.pages, to(was), { ...r, proj, ...(b.plan ? { pov: to(pov), place: to(place), who: many(who), lines: many(lines), hint: str(hint) } : {}) }); note(was, to(was)); }
      if (gid) put(sp.given, gid, { kind: g.kind === "page" ? "story" : g.kind, ref: g.kind === "tree" ? gid : proj || to(g.id), t: g.t, n: S.nick, by: S.pid, at: now, order: now, c: b.cast.length, who: g.kind === "tree" ? b.cast.map((c) => to(c.id)).join(" ") : "" });
    });
    for (const { p, doc } of b.docs) { let d = doc; for (const m of b.media) d = d.replaceAll(`"${m.id}"`, `"${to(m.id)}"`); pour(to(p.id), JSON.parse(d)); }
    S.gave ||= {}; for (const k of [key, ...b.cast.map((c) => "cast|" + c.id), ...b.world.map((w) => "world|" + w.id)]) S.gave[`${sp.code}|${k}`] = Date.now(); save();
    if (proj) pickProject(proj); else if (!ui.proj && list(sp.projects)[0]) pickProject(list(sp.projects)[0].id);
    ui.give = null; if (fresh) ui.invite = true;
    go("desk"); toast(wasOpen ? "The copy is here." : `The copy is here. Yours is still on “${from}”.`);
  } catch (e) { console.warn(e); g.busy = false; toast("That didn't work. Your original is unchanged. Try again."); }
}
export const giveBox = () => {
  const g = ui.give; if (!g) return "";
  const shut = () => { if (!g.busy) { ui.give = null; draw(); } }, c = chosen(g), l = targets(g), extra = g.kind === "tree" || g.kind === "story" || g.kind === "page", set = (o) => { Object.assign(g, o); draw(); }, before = S.gave?.[`${g.to}|${g.kind}|${g.id}${g.fam && "|" + g.fam}`];
  const tick = (on, f, label, what) => html`<label class="tick"><input type="checkbox" .checked=${on} @change=${(e) => f(e.target.checked)} /><span>${label}${what ? html` <small>${what}</small>` : ""}</span></label>`;
  const others = [...new Set(c.other.map(realityName))], pairs = extra && g.kind !== "tree" ? list(sp.ties).filter((t) => c.ids.has(t.a) && c.ids.has(t.b)).length : 0, title = g.any ? `Copy “${g.t}”` : `Share “${g.t}”`;
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><form class="dlg" role="dialog" aria-modal="true" aria-label=${title} @submit=${(e) => { e.preventDefault(); send(g, e.target.elements.v?.value || ""); }}><header><h2>${title}</h2>${ib("x", "Close", shut)}</header>
    <p>${g.any ? "After this, they're two separate copies. If you change one, the other won't change." : "Everyone in the shared space can read and change the copy. Your original is still private, and nothing you change in it later will be shared."}</p>
    ${l.length ? pick(g.any ? "Copy it to" : "Share it in", g.to, [...l, ["+", "A new shared space…"]], (v) => set({ to: v })) : ""}
    ${g.to === "+" ? html`<label class="f"><span>Name of the new shared space</span><input name="v" maxlength="80" placeholder="Our space" autocomplete="off" /></label>` : before ? html`<p class="hint">You shared this here before (${when(before)}). This makes another copy.</p>` : ""}
    ${extra && (g.cast.length || g.world.length || hasNotes(g)) ? html`<fieldset class="along"><legend>${g.kind === "tree" ? "Who is in it" : "What goes with it"}</legend>${[...g.cast, ...g.world].map((x) => tick(!g.no[x.id], (v) => { g.no[x.id] = !v; draw(); }, x.name || "No name", str(x.kind) || str(x.role)))}${pairs ? tick(g.ties, (v) => set({ ties: v }), "Their relationships") : ""}${hasNotes(g) ? tick(g.notes, (v) => set({ notes: v }), g.kind === "page" ? "Its card from the plot board" : hasPlan(g) ? (hasTimes(g) ? "Notes, plot and timeline" : "Notes and plot") : hasTimes(g) ? "Notes and timeline" : "Notes for this project") : ""}</fieldset>` : ""}
    ${others.length ? tick(g.looks, (v) => set({ looks: v }), "Their other versions", others.join(", ")) : ""}
    ${extra && [...c.cast, ...c.world].some((x) => S.gave?.[`${g.to}|${x.kind ? "world" : "cast"}|${x.id}`]) ? html`<p class="hint">Characters and places you already shared there aren't copied again.</p>` : ""}
    ${g.kind === "cast" && list(sp.ties).some((t) => t.a === g.id || t.b === g.id) ? html`<p class="hint">This doesn't include relationships. To share those, share the family tree.</p>` : ""}
    <div class="row end"><button type="button" class="b quiet" @click=${shut}>Cancel</button><button class="b main" ?disabled=${g.busy || (g.kind === "tree" && !c.cast.length)}>${g.busy ? "One moment…" : g.any ? "Copy it" : "Share a copy"}</button></div></form></div>`;
};
/* the people of a shared tree: those it came with, and whoever is added to it later */
export const inTree = (id) => { const who = new Set(str(get(sp.given, id)?.who).split(" ")); return list(sp.cast).filter((c) => who.has(c.id) || c.from === id); };
/* the section in a shared space with everything that came from somebody's private desk */
const there = (x) => (x.kind === "tree" ? inTree(x.ref).length > 0 : !!get({ cast: sp.cast, world: sp.world, photo: sp.media, story: sp.projects }[x.kind], x.ref));
export const isGiven = (p) => !!p.from && sp.given.has(p.from);
export const givenList = (card) => {
  const l = info().open ? list(sp.given).filter(there).reverse() : []; if (!l.length) return "";
  const open = (x) => (x.kind === "cast" ? go("cast", { char: x.ref, look: "" }) : x.kind === "world" ? go("world", { world: x.ref }) : x.kind === "tree" ? go("ties", { tree: x.ref, map: "", tie: null }) : ((ui.shot = x.ref), draw()));
  const row = (x) => { const o = x.kind === "cast" ? get(sp.cast, x.ref) : x.kind === "world" ? get(sp.world, x.ref) : null; return html`<li><button type="button" class="line" @click=${() => open(x)}>${x.kind === "cast" ? face(o.cover, o.name, "", hue(o.id)) : x.kind === "photo" && urlOf(x.ref) ? face(x.ref, "") : html`<span class="face">${icon(x.kind === "tree" ? "tree-structure" : x.kind === "world" ? KINDS[o.kind]?.icon || "castle-turret" : "image")}</span>`}<span><strong>${o ? o.name || "No name" : x.t}</strong><small>${[x.kind === "cast" ? "Character" : x.kind === "world" ? o.kind : x.kind === "tree" ? ((n) => (n === 1 ? "1 person" : `${n} people`))(inTree(x.ref).length) : "Photo", `from ${str(x.n, "someone")}`, when(x.at)].join(" · ")}</small></span></button>${menu("gv" + x.id, "More about " + x.t, [["Take it off this list", () => { sp.given.delete(x.id); }]])}</li>`; };
  const stories = l.filter((x) => x.kind === "story"), rest = l.filter((x) => x.kind !== "story");
  return html`<section class="given"><h2>Shared from private desks</h2><p>These are copies someone shared from a private space. Everyone here can change them.</p>${stories.length ? html`<ul class="shelf">${stories.map((x) => card(get(sp.projects, x.ref), x))}</ul>` : ""}${rest.length ? html`<ul class="rows">${rest.map(row)}</ul>` : ""}</section>`;
};
export const news = (e, tr) => { if (tr.local) return; const l = [...e.changes.keys].filter(([, c]) => c.action === "add").map(([k]) => get(sp.given, k)).filter((x) => x && x.by !== S.pid); if (l.length) toast(l.length === 1 ? `${str(l[0].n, "Someone")} shared “${str(l[0].t)}”. You'll find it on the desk.` : `${l.length} things were shared here. You'll find them on the desk.`); };
