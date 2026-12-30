/* The search bar over the page. */
import { html, icon, ib, live } from "../ui.js";
import { ui, draw, pagesOf, pickPage } from "../store.js";
import { hunt, hunted, huntStep, huntEnd, huntOthers, ed } from "../editor.js";
import { phone } from "../phone.js";
import { openSwap } from "./swap.js";

export const openHunt = (q) => {
  if (q === undefined && ed && !ed.state.selection.empty) { const { from, to } = ed.state.selection, t = ed.state.doc.textBetween(from, to, "\n"); if (t.length < 80 && !t.includes("\n")) q = t; }
  ui.hunt = { q: q ?? ui.hunt?.q ?? "" }; ui.pop = ""; draw(); hunt(ui.hunt.q);
  /* the bar is there with the next picture */
  requestAnimationFrame(() => requestAnimationFrame(() => { const i = document.querySelector(".hunt input"); i?.focus({ preventScroll: true }); i?.select(); }));
};
export const shutHunt = () => { ui.hunt = null; huntEnd(!phone()); draw(); };
let rest = { k: "", at: 0, l: [] };
export const huntBar = () => {
  const o = ui.hunt; if (!o) return "";
  const h = hunted(), k = o.q + ui.page + ui.proj; if (rest.k !== k || Date.now() - rest.at > 4000) rest = { k, at: Date.now(), l: huntOthers(pagesOf(ui.proj).filter((p) => p.id !== ui.page), o.q) };
  return html`<div class="hunt" role="search"><div>${icon("magnifying-glass")}<input type="text" enterkeyhint="search" autocomplete="off" aria-label="Search in this section" placeholder="Search in this section" .value=${live(o.q)} @input=${(e) => { o.q = e.target.value; hunt(o.q); }} @keydown=${(e) => { if (e.key === "Enter") { e.preventDefault(); huntStep(e.shiftKey ? -1 : 1); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shutHunt(); } }} />
    <span class="n" role="status">${!o.q ? "" : h.l.length ? `${h.i + 1} of ${h.l.length}` : "Not here"}</span>${ib("caret-up", "The one before", () => huntStep(-1), { hold: true, off: !h.l.length })}${ib("caret-down", "The next one", () => huntStep(1), { hold: true, off: !h.l.length })}${ib("x", "Close the search", shutHunt)}</div>
    <p><button type="button" @click=${() => openSwap(o.q)}>Find and replace</button>${rest.l.length ? html`Also in ${rest.l.map(([p, n]) => html`<button type="button" @click=${() => { pickPage(p.id); draw(); }}>${p.title || "Untitled"} <small>${n}</small></button>`)}` : ""}</p></div>`;
};
