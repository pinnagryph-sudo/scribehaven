/* Recently deleted. */
import { html, icon, btn, ib, plural, when, sure } from "../ui.js";
import { sp, ui, draw, toast, str } from "../store.js";
import { trash, putBack, forever, daysLeft, kindOf, DAYS } from "../trash.js";

export const openBin = () => { ui.bin = true; ui.pop = ""; draw(); };
const ICONS = { projects: "book-open", pages: "files", cast: "users-three", world: "globe-hemisphere-west", media: "images", times: "path", lines: "kanban" };
export const binBox = () => {
  if (!ui.bin || !sp) return "";
  const l = trash(), shut = () => { ui.bin = false; draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide" role="dialog" aria-modal="true" aria-label="Recently deleted"><header><h2>Recently deleted</h2>${ib("x", "Close", shut)}</header>
    <p>${l.length ? `When something in this space is deleted, anyone who writes here can restore it for ${DAYS} days.` : `Nothing has been deleted recently. When you delete something in this space, you can restore it here for ${DAYS} days.`}</p>
    ${l.length ? html`<ul class="rows bin">${l.map((g) => html`<li>${icon(ICONS[g.what])}<div><strong>${str(g.name)}</strong><small>${[kindOf(g) + (g.n ? `, ${plural(g.n, "section")}` : ""), `deleted ${when(g.at)}${g.by ? ` by ${str(g.by)}` : ""}`, `${plural(daysLeft(g), "day")} left`].join(" · ")}</small></div>${btn("Put it back", () => { const r = putBack(g.id); if (r) toast(r.to ? `“${r.name}” is back, in “${r.to}”.` : `“${r.name}” is back.`); draw(); })}${ib("trash", `Delete ${str(g.name)} for good`, () => sure(`Delete “${str(g.name)}” for good?`, "After this, nobody in this space can restore it.", "Delete for good", () => { forever(g.id); }))}</li>`)}</ul>` : ""}</div></div>`;
};
