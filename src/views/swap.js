/* Find and replace. Every change is shown first. */
import { html, icon, btn, ib, live, plural, num, pick, repeat } from "../ui.js";
import { ui, draw, get, sp, pagesOf, later, toast } from "../store.js";
import { seek, swap, unswap } from "../swap.js";
import { shutHunt } from "./hunt.js";

const pages = (o) => pagesOf(ui.proj).filter((p) => o.all || p.id === ui.page);
const look = () => { const o = ui.swap; if (!o) return; Object.assign(o, seek(pages(o), o), { wait: false }); o.off = new Set([...o.off].filter((k) => o.l.some((x) => x.k === k))); draw(); };
const soon = later(look, 200);
export const openSwap = (q = "") => { if (ui.hunt) shutHunt(); ui.pop = ""; ui.swap = { q, to: "", all: true, whole: true, exact: false, off: new Set(), l: [], more: false }; look(); requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(q ? "#swap-to" : "#swap-q")?.focus())); };
export const swapBox = () => {
  const o = ui.swap; if (!o || !sp) return "";
  const shut = () => { ui.swap = null; draw(); }, set = (x) => { Object.assign(o, x, { wait: true, done: null }); draw(); soon(); }, on = o.l.filter((x) => !o.off.has(x.k)), secs = [...new Set(o.l.map((x) => x.page))];
  const act = () => {
    look(); const l = o.l.filter((x) => !o.off.has(x.k)); if (!l.length) return; const ids = [...new Set(l.map((x) => x.page))];
    if (!swap(pages(o), o, l)) { look(); return toast("Someone just changed the text, so check the list again before you replace anything."); }
    o.done = { n: l.length, ids }; o.l = []; o.off = new Set(); draw();
  };
  const tick = (ks, y) => { ks.forEach((k) => (y ? o.off.delete(k) : o.off.add(k))); draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide swap" role="dialog" aria-modal="true" aria-label="Find and replace"><header><h2>Find and replace</h2>${ib("x", "Close", shut)}</header>
    <div class="two"><label class="f"><span>Find</span><input id="swap-q" autocomplete="off" maxlength="200" .value=${live(o.q)} @input=${(e) => set({ q: e.target.value })} /></label><label class="f"><span>Replace with</span><input id="swap-to" autocomplete="off" maxlength="200" .value=${live(o.to)} @input=${(e) => set({ to: e.target.value })} /></label></div>
    <div class="row">${pick("Where", o.all ? "all" : "", [["all", `All of “${get(sp.projects, ui.proj)?.title || "Untitled"}”`], ["", "Only this section"]], (v) => set({ all: !!v }), { quiet: true })}<label class="tick"><input type="checkbox" .checked=${live(o.whole)} @change=${(e) => set({ whole: e.target.checked })} />Whole words only</label><label class="tick"><input type="checkbox" .checked=${live(o.exact)} @change=${(e) => set({ exact: e.target.checked })} />Match capitals</label></div>
    ${o.done ? html`<p class="done" role="status">${icon("check")}Replaced ${plural(o.done.n, "time")} in ${plural(o.done.ids.length, "section")}.</p>` : html`<p class="hint" role="status">${!o.q.trim() ? "Type what you're looking for." : o.wait ? "Looking…" : !o.l.length ? "Not found." : o.more ? `This only shows the first ${num(o.l.length)}. Replace these, then search again to find the rest.` : `Found ${plural(o.l.length, "time")}. Untick any you don't want to change.`}</p>`}
    ${o.l.length ? html`<div class="finds">${repeat(secs, (id) => id, (id) => { const l = o.l.filter((x) => x.page === id), n = l.filter((x) => !o.off.has(x.k)).length; return html`<section><label class="tick head"><input type="checkbox" .checked=${live(!!n)} .indeterminate=${live(n > 0 && n < l.length)} @change=${(e) => tick(l.map((x) => x.k), e.target.checked)} /><strong>${get(sp.pages, id)?.title || "Untitled"}</strong><small>${n} of ${l.length}</small></label>${l.map((x) => html`<label class="tick"><input type="checkbox" .checked=${live(!o.off.has(x.k))} @change=${(e) => tick([x.k], e.target.checked)} /><span>${x.cut ? "…" : ""}${x.a}<del>${x.was}</del>${x.to ? html` <ins>${x.to}</ins>` : ""}${x.z}${x.long ? "…" : ""}</span></label>`)}</section>`; })}</div>` : ""}
    <div class="row end">${o.done ? html`${btn("Undo", () => { const y = unswap(o.done.ids); o.done = null; look(); toast(y ? "Your text is back to how it was." : "It's too late to undo this here, but you can still get the old text back from the older versions of the section."); }, { i: "arrow-counter-clockwise" })}${btn("Done", shut, { k: "main" })}` : btn(o.to ? `Replace ${on.length ? num(on.length) : ""}` : `Remove ${on.length ? num(on.length) : ""}`, act, { k: "main", off: !on.length || o.wait })}</div></div></div>`;
};
