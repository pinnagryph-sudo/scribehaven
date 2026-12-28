/* The glossary, taken over from Scriptorium. */
import { html, live, pick, repeat } from "../ui.js";
import { ui, draw, go } from "../store.js";

let D = null, busy = null;
export const ready = () => !!D || (busy ||= import("../content/glossary-data.json").then((m) => { D = m.default; draw(); }).catch((x) => { console.warn(x); busy = null; }), false);
/* for the search of the whole app */
export const terms = (q) => (D ? D.words.filter((w) => w.t.toLowerCase().includes(q) || w.aka?.some((a) => a.toLowerCase().includes(q))).sort((a, b) => b.t.toLowerCase().startsWith(q) - a.t.toLowerCase().startsWith(q)) : (ready(), []));
export const openTerm = (t) => { go("glossary", { cat: "" }); ui.find = t; };

export const glossary = () => {
  if (!ready()) return html`<div class="page"><h1>Glossary</h1><p>One moment…</p></div>`;
  const q = (ui.find || "").trim().toLowerCase(), has = (w) => w.t.toLowerCase().includes(q) || w.aka?.some((a) => a.toLowerCase().includes(q)), score = (w) => (w.t.toLowerCase() === q ? 0 : w.t.toLowerCase().startsWith(q) ? 1 : has(w) ? 2 : 3);
  const l = D.words.filter((w) => (!ui.cat || w.c === ui.cat) && (!q || has(w) || (q.length > 2 && w.d.toLowerCase().includes(q)))).sort((a, b) => (q && score(a) - score(b)) || a.t.localeCompare(b.t));
  return html`<div class="page"><header class="hello"><div><h1>Glossary</h1><p>Look up tropes, creatures, magic, court titles and publishing terms.</p></div></header><div class="row search"><input type="search" aria-label="Search the glossary" placeholder="Search terms and definitions" .value=${live(ui.find || "")} @input=${(e) => { ui.find = e.target.value; draw(); }} />${pick("Subject", ui.cat || "", [["", "Every subject"], ...D.cats.map((c) => [c.id, c.name])], (v) => { ui.cat = v; draw(); }, { quiet: true })}</div>
    <p class="hint" role="status">${l.length === 1 ? "1 term" : `${l.length} terms`}</p>
    <dl class="terms">${repeat(l, (w) => w.t, (w) => html`<div><dt>${w.t}${w.aka?.length ? html` <small>also ${w.aka.join(", ")}</small>` : ""}</dt><dd><p>${w.d}</p>${w.ex ? html`<p class="hint">${w.ex}</p>` : ""}${w.see?.length ? html`<p class="see">See ${w.see.map((s) => html`<button type="button" class="b quiet" @click=${() => openTerm(s)}>${s}</button>`)}</p>` : ""}</dd></div>`)}</dl></div>`;
};
