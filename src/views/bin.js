/* Recently deleted. */
import { html, icon, btn, ib, plural, when, sure } from "../ui.js";
import { sp, ui, draw, toast, str } from "../store.js";
import { trash, putBack, forever, daysLeft, kindOf, DAYS } from "../trash.js";

export const openBin = () => { ui.bin = true; ui.pop = ""; draw(); };
const ICONS = { projects: "book-open", pages: "files", cast: "users-three", world: "globe-hemisphere-west", media: "images", times: "path" };
export const binBox = () => {
  if (!ui.bin || !sp) return "";
  const l = trash(), shut = () => { ui.bin = false; draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide" role="dialog" aria-modal="true" aria-label="Recently deleted"><header><h2>Recently deleted</h2>${ib("x", "Close", shut)}</header>
    <p>${l.length ? `Things you delete in this space stay here for ${DAYS} days. Everyone who writes here can put them back.` : `Nothing here. Things you delete in this space can be put back for ${DAYS} days.`}</p>
    ${l.length ? html`<ul class="rows bin">${l.map((g) => html`<li>${icon(ICONS[g.what])}<div><strong>${str(g.name)}</strong><small>${[kindOf(g) + (g.n ? `, ${plural(g.n, "section")}` : ""), `deleted ${when(g.at)}${g.by ? ` by ${str(g.by)}` : ""}`, `${plural(daysLeft(g), "day")} left`].join(" · ")}</small></div>${btn("Put it back", () => { const r = putBack(g.id); if (r) toast(r.to ? `“${r.name}” is back, in “${r.to}”.` : `“${r.name}” is back.`); draw(); })}${ib("trash", `Delete ${str(g.name)} for good`, () => sure(`Delete “${str(g.name)}” for good?`, "Nobody in this space can put it back after this.", "Delete for good", () => { forever(g.id); }))}</li>`)}</ul>` : ""}</div></div>`;
};
