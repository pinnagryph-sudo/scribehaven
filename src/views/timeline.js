/* What happens when: the events of a story in the order they happen, whatever chapter tells them. A date is free text, because a world can have its own calendar. */
import { undoGone } from "../trash.js";
import { html, btn, ib, field, area, face, pick, menu, sure, empty, repeat } from "../ui.js";
import { sp, ui, draw, go, add, put, get, list, drop, hue, str, pagesOf, pickProject, pickPage, toast } from "../store.js";

let open = "";
export const castOf = (t) => str(t.who).split(" ").filter(Boolean).map((id) => get(sp.cast, id)).filter(Boolean);
/* the events of a project, and those that belong to every project */
export const eventsOf = (proj) => list(sp.times).filter((t) => !proj || !t.proj || t.proj === proj);
const here = () => { const v = ui.when; return v === undefined ? (sp.projects.has(ui.proj) ? ui.proj : "") : sp.projects.has(v) ? v : ""; };
const nameOf = (t) => str(t.title).trim() || "No name";
/* right after another one, or first with "" */
const after = (id, prev) => { const l = list(sp.times).filter((x) => x.id !== id), i = prev ? l.findIndex((x) => x.id === prev) : -1, a = l[i]?.order, b = l[i + 1]?.order; return a === undefined ? (b ?? Date.now()) - 1000 : b === undefined ? a + 1000 : (a + b) / 2; };
const newEvent = (prev, more = {}) => { const all = list(sp.times); ui.moment = add(sp.times, { title: "", when: "", proj: here(), page: "", who: "", ...more, order: prev === undefined ? (all.at(-1)?.order ?? 0) + 1000 : after("", prev) }); open = ui.moment; draw(); };
const move = (id, by) => { const l = eventsOf(here()), i = l.findIndex((x) => x.id === id), j = i + by; if (j < 0 || j >= l.length) return; put(sp.times, id, { order: after(id, by > 0 ? l[j].id : l[j - 1]?.id || beforeOf(l[j].id)) }); };
const beforeOf = (id) => { const l = list(sp.times); return l[l.findIndex((x) => x.id === id) - 1]?.id || ""; };
/* one event for each chapter that has none yet, as a start */
const missing = (proj) => { const has = new Set(list(sp.times).map((t) => t.page)); return proj ? pagesOf(proj).filter((p) => p.kind !== "notes" && !has.has(p.id)) : []; };
const fromChapters = (proj) => { const l = missing(proj); let o = list(sp.times).at(-1)?.order ?? 0; sp.doc.transact(() => l.forEach((p) => add(sp.times, { title: str(p.title) || "Untitled", when: "", proj, page: p.id, who: "", order: (o += 1000) }))); toast(l.length === 1 ? "One chapter added." : `${l.length} chapters added. Move them to where they happen.`); };
const toPage = (id) => { const p = get(sp.pages, id); if (p) { pickProject(p.proj); pickPage(p.id); go("write"); } };
export const openEvent = (id) => { ui.moment = id; go("timeline"); };

const row = (t, i, l) => {
  const p = get(sp.pages, t.page), c = castOf(t), note = sp.doc.getText(`f:${t.id}:notes`).toString().trim();
  return html`<li><span class="at">${str(t.when)}</span><div class="ev"><button type="button" class="line" @click=${() => { ui.moment = t.id; draw(); }}><span><strong>${nameOf(t)}</strong>${note ? html`<small>${note.length > 170 ? note.slice(0, 168).trimEnd() + "…" : note}</small>` : ""}</span></button>
    ${c.length || p ? html`<div class="row">${c.map((x) => html`<button type="button" class="whom" @click=${() => go("cast", { char: x.id, look: "" })}>${face(x.cover, x.name, "s", hue(x.id))}${x.name || "No name"}</button>`)}${p ? btn(str(p.title) === str(t.title) ? "Open it" : p.title || "Untitled", () => toPage(p.id), { i: "pencil-line", k: "quiet small", tip: "Open this section" }) : ""}</div>` : ""}</div>
    ${menu("tm" + t.id, "More about " + nameOf(t), [["Edit", () => { ui.moment = t.id; }], i > 0 && ["Move earlier", () => move(t.id, -1)], i < l.length - 1 && ["Move later", () => move(t.id, 1)], ["Add one after this", () => newEvent(t.id)], ["Delete", () => remove(t), true]])}</li>`;
};
const remove = (t) => sure(`Delete “${nameOf(t)}”?`, "This doesn't change your text. You can restore the event from Recently deleted for 30 days.", "Delete it", () => { drop("times", t.id); ui.moment = ""; undoGone("times", t.id); });
export const timeline = () => {
  const proj = here(), all = eventsOf(proj), who = get(sp.cast, ui.whom)?.id || "", l = all.filter((t) => !who || str(t.who).split(" ").includes(who)), some = [...new Set(all.flatMap((t) => castOf(t).map((c) => c.id)))], left = missing(proj).length;
  const add1 = btn("New event", () => newEvent(), { k: "main", i: "plus" }), chapters = left ? btn(!all.length ? "Start with your chapters" : left === 1 ? "Add the missing chapter" : `Add ${left} missing chapters`, () => fromChapters(proj), { i: "book-open" }) : "";
  return html`<div class="page"><header class="hello"><div><h1>Timeline</h1><p>Put what happens in your story in the order it happens, even if you tell it in a different order.</p></div>${all.length ? html`<div class="row">${chapters}${add1}</div>` : ""}</header>
    ${sp.projects.size > 1 || some.length ? html`<div class="row search">${sp.projects.size > 1 ? pick("Project", proj, [["", "Every project"], ...list(sp.projects).map((p) => [p.id, p.title || "Untitled"])], (v) => { ui.when = v; draw(); }, { quiet: true }) : ""}${some.length ? pick("Character", who, [["", "Everyone"], ...some.map((id) => [id, get(sp.cast, id).name || "No name"])], (v) => { ui.whom = v; draw(); }, { quiet: true }) : ""}</div>` : ""}
    ${all.length ? html`<ol class="times">${repeat(l, (t) => t.id, (t) => row(t, all.indexOf(t), all))}</ol>${l.length ? "" : html`<p>They aren't in any events yet.</p>`}`
      : empty("No events yet", "Add a birth, a war or the first kiss. Give it a date in your own calendar if you like.", html`<div class="row mid">${add1}${chapters}</div>`, "timeline")}</div>`;
};
/* one event, to fill in. It can also be closed with Escape or the back button, so an empty one is cleared away here */
const tidy = (id) => { const t = get(sp.times, id); if (t && !str(t.title).trim() && !str(t.when).trim() && !get(sp.pages, t.page) && !castOf(t).length && !sp.doc.getText(`f:${id}:notes`).toString().trim()) sp.times.delete(id); };
export const momentBox = () => {
  if (open && open !== ui.moment) { const was = open; queueMicrotask(() => tidy(was)); } open = ui.moment || "";
  const t = get(sp.times, ui.moment); if (!t) return "";
  const shut = () => { ui.moment = ""; draw(); };
  const l = list(sp.times), i = l.findIndex((x) => x.id === t.id), prev = l[i - 1]?.id || "", ids = str(t.who).split(" ").filter(Boolean), cast = list(sp.cast), pages = (t.proj ? pagesOf(t.proj) : list(sp.projects).flatMap((p) => pagesOf(p.id))).filter((p) => p.kind !== "notes");
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg" role="dialog" aria-modal="true" aria-label="Event"><header><h2>Event</h2>${ib("x", "Close", shut)}</header>
    ${field(sp.times, t.id, "title", "What happens", { ph: "The bells of Ashmere stop", max: 160 })}
    <div class="grid">${field(sp.times, t.id, "when", "When", { ph: "Year 312, spring", max: 60 })}${l.length > 1 ? pick("Comes after", prev, [["", "Nothing, it's the first"], ...l.filter((x) => x.id !== t.id).map((x) => [x.id, nameOf(x)])], (v) => put(sp.times, t.id, { order: after(t.id, v) })) : ""}</div>
    <div class="grid">${sp.projects.size > 1 ? pick("Project", t.proj || "", [["", "Every project"], ...list(sp.projects).map((p) => [p.id, p.title || "Untitled"])], (v) => put(sp.times, t.id, { proj: v, ...(v && get(sp.pages, t.page)?.proj !== v ? { page: "" } : {}) })) : ""}${pick("Told in", get(sp.pages, t.page) ? t.page : "", [["", "No section yet"], ...pages.map((p) => [p.id, p.title || "Untitled"])], (v) => put(sp.times, t.id, { page: v }))}</div>
    ${cast.length ? html`<div class="f"><span>Who is there</span><div class="chips">${cast.map((c) => html`<button type="button" class=${ids.includes(c.id) ? "on" : ""} aria-pressed=${String(ids.includes(c.id))} @click=${() => put(sp.times, t.id, { who: (ids.includes(c.id) ? ids.filter((x) => x !== c.id) : [...ids, c.id]).join(" ") })}>${c.name || "No name"}</button>`)}</div></div>` : ""}
    ${area(t.id, "notes", "Notes", "What changes because of it")}
    <div class="row end">${btn("Delete", () => remove(t), { k: "quiet bad", i: "trash" })}<span class="gap"></span>${btn("Done", shut, { k: "main" })}</div></div></div>`;
};
/* on a character's page */
export const momentsOf = (id) => { const l = list(sp.times).filter((t) => str(t.who).split(" ").includes(id)); return l.length ? html`<h3>On the timeline</h3><ul class="rows">${l.map((t) => html`<li><button type="button" class="line" @click=${() => openEvent(t.id)}><span><strong>${nameOf(t)}</strong><small>${str(t.when)}</small></span></button></li>`)}</ul>` : ""; };
/* beside the text */
export const sideTimes = () => { const l = eventsOf(ui.proj); return l.length ? html`<details class="side-times"><summary>Timeline (${l.length})</summary><ol>${l.map((t) => html`<li class=${t.page && t.page === ui.page ? "on" : ""}><button type="button" @click=${() => openEvent(t.id)}><small>${str(t.when)}</small>${nameOf(t)}</button></li>`)}</ol></details>` : ""; };
