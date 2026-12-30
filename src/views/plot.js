/* The plot board: every section as a card, and which storylines and characters run through them. */
import { undoGone } from "../trash.js";
import { html, icon, btn, ib, seg, field, area, face, pick, menu, sure, empty, repeat, num, plural } from "../ui.js";
import { S, sp, ui, draw, save, go, ask, put, get, list, drop, hue, str, okColor, COLORS, addPage, pagesOf, placePages, pickProject, pickPage, toast } from "../store.js";
import { ids, story, linesOf, linesIn, whoIn, sumOf, planned, flip, newLine, groups, idsOf, nudgeCard, gap, useOutline } from "../plot.js";
import { OUTLINES } from "../content/outlines.js";
import { arcs } from "./arcs.js";
import { whoIsIn, learnNames } from "../editor.js";
import { phone } from "../phone.js";
import { STATES, nextName } from "./write.js";
import { newProject } from "./desk.js";

const tap = () => (phone() ? "Tap" : "Click");
const titleOf = (p) => str(p.title).trim() || "Untitled", lineName = (l) => str(l.name).trim() || "No name";
export const openCard = (id) => { ui.card = id; ui.pop = ""; draw(); };
const write = (p) => { pickProject(p.proj); pickPage(p.id); ui.card = ""; go("write"); };
const remove = (p) => sure(`Delete “${titleOf(p)}”?`, "This deletes the section and everything written in it. You can restore it from Recently deleted for 30 days.", "Delete it", () => { drop("pages", p.id); ui.card = ""; if (ui.page === p.id) ui.page = pagesOf(ui.proj)[0]?.id || ""; undoGone("pages", p.id); });
const addCard = (kind, after) => { if (!get(sp.projects, ui.proj)) return newProject(); const id = addPage(ui.proj, kind === "scene" ? "New scene" : nextName(), kind, after); if (!ui.page) ui.page = id; openCard(id); requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(".card-box input")?.select())); };
const askLine = (then) => ask({ title: "New storyline", line: "Give it a short name, such as “The romance” or “Who killed the duke”.", input: "", ph: "The romance", ok: "Add it", done: (t) => { if (t.trim()) then(newLine(ui.proj, t)); draw(); } });
const tag = (l) => html`<span class="strand" style=${"--c:" + okColor(l.color)}>${lineName(l)}</span>`;

/* ---- moving cards ---- */
const grab = (id) => (e) => {
  if (e.button) return; e.preventDefault(); e.stopPropagation(); const grip = e.currentTarget, box = grip.closest(".plot-board"), scroll = document.querySelector("#main"), gs = groups(ui.proj), mine = gs.find((g) => g.head?.id === id), moving = mine ? idsOf(mine) : [id];
  let x = e.clientX, y = e.clientY, x0 = x, y0 = y, on = false, to = null, tick = 0;
  try { grip.setPointerCapture(e.pointerId); } catch {}
  const clean = () => box.querySelectorAll(".held,.here,.last-here,.col-here,.col-after").forEach((n) => n.classList.remove("held", "here", "last-here", "col-here", "col-after"));
  const show = () => {
    const r0 = scroll.getBoundingClientRect(); if (y < r0.top + 60) scroll.scrollTop -= 12; else if (y > r0.bottom - 60) scroll.scrollTop += 12;
    clean(); box.querySelectorAll("[data-id]").forEach((n) => moving.includes(n.dataset.id) && n.classList.add("held")); to = null;
    /* the column under the finger, or the nearest one */
    const cols = [...box.querySelectorAll(".col")], far = (c) => { const r = c.getBoundingClientRect(); return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); }, col = cols.reduce((a, c) => (far(c) < far(a) ? c : a)), i = +col.dataset.i, r = col.getBoundingClientRect(), next = gs[i + 1] ? idsOf(gs[i + 1])[0] : "";
    if (mine) { if (gs[i] === mine) return; const single = cols.length < 2 || cols[1].getBoundingClientRect().left === cols[0].getBoundingClientRect().left, late = !gs[i].head || (single ? y > r.top + r.height / 2 : x > r.left + r.width / 2); to = late ? next : idsOf(gs[i])[0]; if (to === id) { to = null; return; } col.classList.add(late ? "col-after" : "col-here"); return; }
    const l = [...col.querySelectorAll("[data-scene]")].filter((n) => n.dataset.id !== id), t = l.find((n) => { const b = n.getBoundingClientRect(); return y < b.top + b.height / 2; });
    to = t ? t.dataset.id : next === id ? (gs[i + 1] ? idsOf(gs[i + 1])[1] || "" : "") : next; (t || l.at(-1) || col.querySelector("[data-id]"))?.classList.add(t ? "here" : "last-here");
  };
  const move = (m) => { x = m.clientX; y = m.clientY; if (!on && Math.hypot(x - x0, y - y0) > 5) { on = true; tick = setInterval(show, 30); } };
  const end = (u) => { clearInterval(tick); if (u?.type === "pointerup" && on) { x = u.clientX; y = u.clientY; show(); } removeEventListener("keydown", esc, true); grip.onpointermove = grip.onpointerup = grip.onpointercancel = null; clean(); if (u?.type === "pointerup" && on && to !== null) placePages(moving, to); draw(); };
  const esc = (k) => { if (k.key === "Escape") { k.preventDefault(); k.stopPropagation(); end(); } };
  grip.onpointermove = move; grip.onpointerup = grip.onpointercancel = end; addEventListener("keydown", esc, true);
};
const grip = (p) => html`<button type="button" class="grip" aria-label=${`Move ${titleOf(p)}. Drag it, or use the arrow keys`} title="Drag to move" @pointerdown=${grab(p.id)} @keydown=${(e) => { const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); nudgeCard(ui.proj, p.id, by); requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`.plot-board [data-id="${p.id}"] .grip`)?.focus())); } }}>${icon("dots-six-vertical")}</button>`;

/* ---- the cards ---- */
const shows = (p) => { const f = ui.plotOnly; return !f || ids(p.lines).includes(f) || whoIn(p).some((c) => c.id === f); };
const card = (p) => {
  const s = sumOf(p.id), pov = get(sp.cast, p.pov), who = whoIn(p).filter((c) => c.id !== pov?.id), at = get(sp.world, p.place), l = linesIn(p);
  return html`<article class=${"card" + (p.kind === "scene" ? "" : " head") + (shows(p) ? "" : " dim")} data-id=${p.id} ?data-scene=${p.kind === "scene"}><header>${grip(p)}<button type="button" class="open-card" @click=${() => openCard(p.id)}><strong>${titleOf(p)}</strong><small>${STATES[p.state] || "Idea"}${p.words ? ` · ${plural(p.words, "word")}` : ""}</small></button>
      ${menu("cd" + p.id, "More about " + titleOf(p), [["Edit the card", () => openCard(p.id)], ["Write it", () => write(p)], ["Move earlier", () => nudgeCard(ui.proj, p.id, -1)], ["Move later", () => nudgeCard(ui.proj, p.id, 1)], [p.kind === "scene" ? "Make it a chapter" : "Make it a scene", () => put(sp.pages, p.id, { kind: p.kind === "scene" ? "chapter" : "scene" })], ["Delete", () => remove(p), true]])}</header>
    ${s ? html`<p class="sum">${s}</p>` : str(p.hint) ? html`<p class="sum hint-s">${p.hint}</p>` : ""}
    ${pov || who.length ? html`<p class="there">${pov ? html`<span class="pov">${face(pov.cover, pov.name, "s", hue(pov.id))}<b>${pov.name || "No name"}</b></span>` : ""}${who.slice(0, 5).map((c) => html`<span title=${c.name || "No name"}>${face(c.cover, c.name, "s", hue(c.id))}</span>`)}${who.length > 5 ? html`<small>+${who.length - 5}</small>` : ""}</p>` : ""}
    ${at ? html`<p class="at-place">${icon("globe-hemisphere-west")}${at.name || "No name"}</p>` : ""}${l.length ? html`<p class="strands">${l.map(tag)}</p>` : ""}</article>`;
};
const cards = (gs) => html`<div class="plot-board">${repeat(gs, (g) => g.head?.id || "loose", (g, i) => html`<section class="col" data-i=${i} aria-label=${g.head ? titleOf(g.head) : "Before the first chapter"}>${g.head ? card(g.head) : html`<h3>Before the first chapter</h3>`}${repeat(g.scenes, (p) => p.id, card)}${btn("Scene", () => addCard("scene", idsOf(g).at(-1)), { i: "plus", k: "quiet" })}</section>`)}</div>`;

/* ---- what runs through the story: one column for each storyline or character ---- */
const strands = (l, cols, has, set, head, note) => html`<div class="weave" tabindex="0" role="region" aria-label=${note}><table><thead><tr><th scope="col">Section</th>${cols.map((c) => html`<th scope="col">${head(c)}</th>`)}</tr></thead><tbody>${l.map((p, i) => html`<tr class=${p.kind === "scene" ? "sub" : ""}><th scope="row"><button type="button" @click=${() => openCard(p.id)}>${titleOf(p)}</button></th>${cols.map((c) => { const on = has(p, c), first = l.findIndex((x) => has(x, c)), last = l.findLastIndex((x) => has(x, c)); return html`<td style=${"--c:" + okColor(c.c)} class=${first >= 0 && i >= first && i <= last ? (first === last ? "" : i === first ? "from" : i === last ? "till" : "thru") : ""}><button type="button" aria-pressed=${String(on)} aria-label=${`${c.n} in ${titleOf(p)}`} title=${`${c.n}, ${titleOf(p)}`} class=${on === "pov" ? "pov" : ""} @click=${() => set(p, c, on)}></button></td>`; })}</tr>`)}</tbody></table></div>`;
const tell = (l, c, has) => { const n = l.filter((p) => has(p, c)).length, [g, p, z, q] = gap(l, (x) => has(x, c)); return html`<li><span class="strand" style=${"--c:" + okColor(c.c)}>${c.n}</span><span>${n ? `In ${n} of ${plural(l.length, "section")}.` : "Not in any section yet."}${g > 2 ? ` ${c.f ? "They disappear" : "It disappears"} for ${g} sections after “${titleOf(p)}”.` : ""}${z > 2 ? ` ${c.f ? "They don't" : "It doesn't"} come back after “${titleOf(q)}”.` : ""}</span></li>`; };
const threads = (l) => {
  const cols = linesOf(ui.proj).map((x) => ({ id: x.id, n: lineName(x), c: x.color })), has = (p, c) => ids(p.lines).includes(c.id), more = btn("New storyline", () => askLine((id) => { ui.line = id; }), { i: "plus" });
  if (!cols.length) return empty("No storylines yet", "A storyline is anything that runs through several chapters, such as a romance, a mystery or a family feud. Add one, then mark the sections it appears in.", more, "timeline");
  return html`<p class="hint">${tap()} a circle to add that section to a storyline. ${tap()} a storyline's name to rename it or change its color.</p>${strands(l, cols, has, (p, c) => flip(p.id, "lines", c.id), (c) => html`<button type="button" class="strand" style=${"--c:" + okColor(c.c)} @click=${() => { ui.line = c.id; draw(); }}>${c.n}</button>`, "Storylines by section")}<ul class="tells">${cols.map((c) => tell(l, c, has))}</ul><div class="row">${more}</div>`;
};
const people = (l) => {
  const used = new Set(l.flatMap((p) => whoIn(p).map((c) => c.id))), cols = list(sp.cast).filter((c) => used.has(c.id)).map((c) => ({ id: c.id, n: str(c.name) || "No name", c: hue(c.id), f: c })), has = (p, c) => (p.pov === c.id ? "pov" : ids(p.who).includes(c.id));
  const named = btn("Fill in from the text", () => fromText(l), { i: "magic-wand", tip: "Adds the characters whose names appear in each section" });
  if (!cols.length) return empty("No characters on the cards yet", "Open a card to choose who's in it, or let the app add everyone whose name appears in the text.", list(sp.cast).length ? named : btn("Go to Characters", () => go("cast", { char: "", look: "" }), { i: "users-three" }), "cast");
  return html`<p class="hint">${tap()} a circle to put a character in a section or take them out. A ring around it means the section is told from their point of view.</p>${strands(l, cols, has, (p, c, on) => (on === "pov" ? openCard(p.id) : flip(p.id, "who", c.id)), (c) => html`<button type="button" class="col-face" @click=${() => go("cast", { char: c.id, look: "" })}>${face(c.f.cover, c.n, "s", c.c)}<span>${c.n}</span></button>`, "Characters by section")}<ul class="tells">${cols.map((c) => tell(l, c, has))}</ul><div class="row">${named}</div>`;
};
const inText = (id) => { learnNames(); return [...whoIsIn(id)].filter((x) => sp.cast.has(x)); };
const fromText = (l) => { let n = 0; sp.doc.transact(() => l.forEach((p) => { const has = whoIn(p).map((c) => c.id), more = inText(p.id).filter((x) => !has.includes(x)); if (more.length) { n += more.length; put(sp.pages, p.id, { who: [...ids(p.who), ...more].join(" ") }); } })); toast(n ? "The characters named in the text are on the cards now." : "Everyone named in the text is already on the cards."); };

export const plot = () => {
  if (!get(sp.projects, ui.proj) && sp.projects.size) pickProject(list(sp.projects)[0].id);
  const p = get(sp.projects, ui.proj); if (!p) return html`<div class="page"><header class="hello"><div><h1>Plot</h1></div></header>${empty("Start with a project", "You can plan a story here, scene by scene, once it has a project.", btn("New project", newProject, { k: "main", i: "plus" }), "book")}</div>`;
  const l = story(ui.proj), gs = groups(ui.proj), v = ["lines", "who", "arcs"].includes(S.plot) ? S.plot : "cards", ls = linesOf(ui.proj), cs = [...new Map(l.flatMap((x) => whoIn(x).map((c) => [c.id, c]))).values()];
  if (ui.plotOnly && ![...ls, ...cs].some((x) => x.id === ui.plotOnly)) ui.plotOnly = "";
  return html`<div class="page plot"><header class="hello"><div><h1>Plot</h1><p>Each card is a section of your story. When you move a card, the writing in it moves too.</p></div><div class="row">${btn("Use an outline", openOutlines, { i: "list-checks" })}${btn("New chapter", () => addCard("chapter"), { k: "main", i: "plus" })}</div></header>
    <div class="row search">${sp.projects.size > 1 ? pick("Project", ui.proj, list(sp.projects).map((x) => [x.id, x.title || "Untitled"]), (x) => { pickProject(x); ui.plotOnly = ""; draw(); }, { quiet: true }) : ""}${seg("View", v, [["cards", "Cards"], ["lines", "Storylines"], ["who", "Characters"], ["arcs", "Arcs"]], (x) => { S.plot = x; save(); draw(); })}${v === "cards" && (ls.length || cs.length) ? html`<label class="f only"><span class="sr">Highlight</span><select @change=${(e) => { ui.plotOnly = e.target.value; draw(); }}><option value="" .selected=${!ui.plotOnly}>Highlight…</option>${ls.length ? html`<optgroup label="Storylines">${ls.map((x) => html`<option value=${x.id} .selected=${x.id === ui.plotOnly}>${lineName(x)}</option>`)}</optgroup>` : ""}${cs.length ? html`<optgroup label="Characters">${cs.map((x) => html`<option value=${x.id} .selected=${x.id === ui.plotOnly}>${x.name || "No name"}</option>`)}</optgroup>` : ""}</select></label>` : ""}</div>
    ${v === "arcs" ? arcs(ui.proj, openCard) : !l.length ? empty("No cards yet", "Add a chapter to get started. You can add its scenes underneath and fill in the details whenever you like. If you're not sure where to begin, start from an outline.", html`<div class="row mid">${btn("New chapter", () => addCard("chapter"), { i: "plus" })}${btn("Use an outline", openOutlines, { i: "list-checks" })}</div>`, "book") : v === "lines" ? threads(l) : v === "who" ? people(l) : cards(gs)}</div>`;
};

/* ---- starting from an outline ---- */
const openOutlines = () => { if (!get(sp.projects, ui.proj)) return newProject(); ui.outlines = "acts"; ui.pop = ""; draw(); };
const started = () => { const l = story(ui.proj); return l.length > 1 || l.some((p) => p.words || planned(p)); };
export const outlineBox = () => {
  const o = OUTLINES.find((x) => x.id === ui.outlines); if (!o || !get(sp.projects, ui.proj)) return "";
  const shut = () => { ui.outlines = ""; draw(); }, some = started(), n = groups(ui.proj).filter((g) => g.head).length, use = (fit) => { const r = useOutline(ui.proj, o, fit); shut(); S.plot = "cards"; save(); go("plot"); if (!get(sp.pages, ui.page)) ui.page = pagesOf(ui.proj)[0]?.id || ""; toast(fit ? "The hints are on your cards now." : `Your outline is ready, with ${plural(r.n, "chapter")}.`, ["Undo", () => { r.undo(); toast("The outline is gone again."); }]); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide outlines" role="dialog" aria-modal="true" aria-label="Use an outline"><header><h2>Use an outline</h2>${ib("x", "Close", shut)}</header>
    <div class="chips" role="group" aria-label="Outlines">${OUTLINES.map((x) => chip(x === o, x.name, () => { ui.outlines = x.id; draw(); }))}</div><p>${o.about}</p>
    <ol class="beats">${o.steps.map(([, t, d]) => html`<li><strong>${t}</strong><span>${d}</span></li>`)}</ol>
    ${some ? html`<p class="hint">You already have sections in this project. You can put these steps on ${n > 1 ? `your ${n} chapters` : "your chapters"} as hints, or add them as new chapters at the end. Either way, your writing doesn't change.</p>` : html`<p class="hint">Each step becomes a chapter with a hint on its card. You can rename, move or delete any of them.</p>`}
    <div class="row end">${btn("Cancel", shut, { k: "quiet" })}${some && n ? btn("Add as new chapters", () => use(false)) : ""}${btn(some && n ? "Put hints on my chapters" : "Use this outline", () => use(some && n > 0), { k: "main" })}</div></div></div>`;
};
/* ---- one card, to fill in ---- */
const chip = (on, label, f, c) => html`<button type="button" class=${on ? "on" : ""} style=${c ? "--c:" + okColor(c) : ""} aria-pressed=${String(on)} @click=${f}>${label}</button>`;
export const cardBox = () => {
  const p = get(sp.pages, ui.card); if (!p) return "";
  const shut = () => { ui.card = ""; draw(); }, cast = list(sp.cast), places = list(sp.world).filter((w) => !w.proj || w.proj === p.proj || w.id === p.place), who = ids(p.who), ls = linesOf(p.proj), named = cast.length ? inText(p.id).filter((x) => !who.includes(x) && x !== p.pov).map((x) => get(sp.cast, x)) : [];
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg card-box" role="dialog" aria-modal="true" aria-label="Card"><header><h2>${p.kind === "scene" ? "Scene" : p.kind === "notes" ? "Notes" : "Chapter"}</h2>${ib("x", "Close", shut)}</header>
    ${field(sp.pages, p.id, "title", "Title", { max: 160 })}
    ${str(p.hint) ? html`<div class="hint-box"><p>${p.hint}</p>${ib("x", "Remove this hint", () => put(sp.pages, p.id, { hint: "" }))}</div>` : ""}
    ${area(p.id, "notes", "What happens", "Who wants what, what gets in the way, and how it ends")}
    <div class="grid">${cast.length ? pick("Point of view", get(sp.cast, p.pov) ? p.pov : "", [["", "Not chosen"], ...cast.map((c) => [c.id, c.name || "No name"])], (v) => put(sp.pages, p.id, { pov: v })) : ""}${places.length ? pick("Where it happens", get(sp.world, p.place) ? p.place : "", [["", "Not chosen"], ...places.map((w) => [w.id, `${w.name || "No name"}${w.kind && w.kind !== "Place" ? ` (${w.kind})` : ""}`])], (v) => put(sp.pages, p.id, { place: v })) : ""}${pick("How far along it is", STATES[p.state] ? p.state : "idea", Object.entries(STATES), (v) => put(sp.pages, p.id, { state: v }))}</div>
    ${cast.length ? cast.length === 1 && cast[0].id === p.pov ? "" : html`<div class="f"><span>Who else is there</span><div class="chips">${cast.filter((c) => c.id !== p.pov).map((c) => chip(who.includes(c.id), c.name || "No name", () => flip(p.id, "who", c.id)))}</div>${named.length ? html`<p class="hint">${named.map((c) => c.name).join(", ")} ${named.length === 1 ? "is" : "are"} also named in the text. <button type="button" class="link" @click=${() => put(sp.pages, p.id, { who: [...who, ...named.map((c) => c.id)].join(" ") })}>Add ${named.length === 1 ? "them" : "all of them"}</button></p>` : ""}</div>` : html`<p class="hint">Once you've added characters and places, you can choose who's in this section and where it happens.</p>`}
    <div class="f"><span>Storylines</span><div class="chips lines">${ls.map((l) => chip(ids(p.lines).includes(l.id), lineName(l), () => flip(p.id, "lines", l.id), l.color))}<button type="button" class="new" @click=${() => { ui.proj === p.proj || pickProject(p.proj); askLine((id) => flip(p.id, "lines", id)); }}>${icon("plus")}New storyline</button></div></div>
    <div class="row end">${btn("Delete", () => remove(p), { k: "quiet bad", i: "trash" })}<span class="gap"></span>${ui.view === "write" && ui.page === p.id ? "" : btn("Write it", () => write(p), { i: "pencil-line" })}${btn("Done", shut, { k: "main" })}</div></div></div>`;
};
export const lineBox = () => {
  const l = get(sp.lines, ui.line); if (!l) return ""; const shut = () => { ui.line = ""; draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg" role="dialog" aria-modal="true" aria-label="Storyline"><header><h2>Storyline</h2>${ib("x", "Close", shut)}</header>${field(sp.lines, l.id, "name", "Name", { max: 60 })}
    <div class="f"><span>Color</span><div class="swatches">${COLORS.map((c) => html`<button type="button" style=${"background:" + c} aria-label=${"Color " + c} aria-pressed=${String(c === l.color)} @click=${() => put(sp.lines, l.id, { color: c })}></button>`)}</div></div>
    ${area(l.id, "notes", "Notes", "How it starts, what changes, how it ends")}
    <div class="row end">${btn("Delete", () => sure(`Delete “${lineName(l)}”?`, "This doesn't delete any sections. You can restore the storyline from Recently deleted for 30 days.", "Delete it", () => { drop("lines", l.id); ui.line = ""; undoGone("lines", l.id); }), { k: "quiet bad", i: "trash" })}<span class="gap"></span>${btn("Done", shut, { k: "main" })}</div></div></div>`;
};
/* beside the text: what was planned for this section */
export const sidePlan = () => { const p = ui.view === "write" && get(sp.pages, ui.page); if (!p || p.kind === "notes") return ""; const l = linesIn(p), who = whoIn(p); return html`<section class="side-plan">${str(p.hint) && !sumOf(p.id) ? html`<p class="hint">${p.hint}</p>` : ""}${area(p.id, "notes", `Plan for “${titleOf(p)}”`, "What happens in this section")}${l.length || who.length ? html`<p class="strands">${who.map((c) => html`<span class="who">${c.name || "No name"}</span>`)}${l.map(tag)}</p>` : ""}${btn(planned(p) ? "Open the card" : "Fill in the card", () => openCard(p.id), { i: "kanban", k: "quiet" })}</section>`; };
/* on a character's page */
export const cardsOf = (id) => { const l = list(sp.pages).filter((p) => p.kind !== "notes" && sp.projects.has(p.proj) && (p.pov === id || ids(p.who).includes(id))); return l.length ? html`<div class="row"><h3>On the plot board</h3><span class="gap"></span>${btn("Plan their arc", () => { ui.arc = id; if (!l.some((p) => p.proj === ui.proj)) pickProject(l[0].proj); S.plot = "arcs"; save(); go("plot"); }, { k: "quiet", i: "path" })}</div><ul class="rows">${l.map((p) => html`<li><button type="button" class="line" @click=${() => openCard(p.id)}><span><strong>${titleOf(p)}</strong><small>${[sp.projects.size > 1 && str(get(sp.projects, p.proj).title), p.pov === id && "Told from their point of view"].filter(Boolean).join(" · ")}</small></span></button></li>`)}</ul>` : ""; };
