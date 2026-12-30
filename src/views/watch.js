/* A page for the video itself, as large as the window allows, with the list beside it. The list slides away to the side, so the video never has to share its height. */
import { html, icon, btn, ib, seg, drawing } from "../ui.js";
import { S, sp, ui, info, save, draw } from "../store.js";
import { P, popOut, popIn, play, addLink, shared, together, listeners } from "../music.js";
import { canPop, toFront } from "../out.js";
import { phone } from "../phone.js";
import { row, pace } from "./more.js";

/* an upright phone has no room beside the video. There the list lies over the page and goes away again after a choice */
const slim = () => innerWidth < 900 && innerHeight > innerWidth;
export const listOn = () => (slim() ? (ui.queue ?? false) : S.queue !== false);
const setList = (v) => { if (slim()) ui.queue = v; else { S.queue = v; save(); } draw(); };
export const watch = () => {
  const both = info().open && ui.shelf !== "mine", l = (both ? shared() : S.mine).filter((t) => t.kind === "yt"), on = P.t?.kind === "yt", ls = listeners(), list = listOn();
  return html`<div class=${"watch-page" + (ui.cinema ? " cinema" : "") + (list ? "" : " solo")}>
    <div class="head"><h1>Watch</h1><form class="row" @submit=${(e) => { e.preventDefault(); const i = e.target.elements.u; if (addLink(i.value, both)) { i.value = ""; const n = (both ? shared() : S.mine).filter((t) => t.kind === "yt").at(-1); if (!on && n) { play(n); if (slim()) ui.queue = false; } } }}><input name="u" type="text" inputmode="url" aria-label="YouTube link" placeholder="Paste a YouTube link" /><button class="b main">${icon("plus")}Add</button></form>
      <div class="row acts">${on && phone() ? pace() : ""}${info().open ? btn(P.live ? "Watching together" : ls.length ? `Join ${ls.map((p) => p.nick).join(", ")}` : "Watch together", together, { k: P.live ? "main" : "", i: "users-three", on: P.live }) : ""}${on && !P.out && canPop() ? btn("Pop out", popOut, { i: "arrow-square-out" }) : ""}</div></div>
    <div class="theater"><div id="screen">${P.out ? html`<p>The video is in its own window.</p><div class="row mid">${btn("Bring it back", popIn, { k: "main" })}${btn("Show the window", toFront, { k: "quiet" })}</div>` : on ? html`<p>${P.err || "Loading the video…"}</p>` : html`${drawing("screen")}<p>${l.length ? "Choose a video from the list." : "Paste a YouTube link above to start watching."}</p>`}</div>
    ${list ? html`<aside class="queue" aria-label="Videos"><header><h2>Videos</h2>${l.length ? html`<small>${l.length}</small>` : ""}<span class="gap"></span>${ib("caret-line-right", "Hide the list", () => setList(false))}</header>${info().open ? seg("Shelf", both ? "shared" : "mine", [["shared", "Shared"], ["mine", "Only for me"]], (v) => { ui.shelf = v; draw(); }) : ""}${l.length ? html`<ul class="rows tracks" @click=${(e) => { if (slim() && e.target.closest(".line")) setList(false); }}>${l.map((t) => row(t, !both))}</ul>` : html`<p class="hint">Videos you add are kept here.</p>`}</aside>` : html`<button type="button" class="queue-tab" aria-label=${`Show the list, ${l.length}`} title="Show the list" @click=${() => setList(true)}>${icon("caret-line-left")}<span>Videos${l.length ? ` (${l.length})` : ""}</span></button>`}</div></div>`;
};
