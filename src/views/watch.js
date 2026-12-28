/* A page for the video itself, as large as the window allows, with the list below it and the chat beside it. */
import { html, icon, btn, seg } from "../ui.js";
import { S, sp, ui, info, save, draw } from "../store.js";
import { P, popOut, popIn, play, addLink, shared, together, listeners } from "../music.js";
import { canPop, toFront } from "../out.js";
import { row } from "./more.js";

export const watch = () => {
  const list = S.queue !== false, both = info().open && ui.shelf !== "mine", l = (both ? shared() : S.mine).filter((t) => t.kind === "yt"), on = P.t?.kind === "yt", ls = listeners();
  return html`<div class=${"watch-page" + (ui.cinema ? " cinema" : "") + (list ? "" : " alone")}>
    <div class="head"><h1>Watch</h1><form class="row" @submit=${(e) => { e.preventDefault(); const i = e.target.elements.u; if (addLink(i.value, both)) { i.value = ""; const n = (both ? shared() : S.mine).filter((t) => t.kind === "yt").at(-1); if (!on && n) play(n); } }}><input name="u" type="text" inputmode="url" aria-label="YouTube link" placeholder="Paste a YouTube link" /><button class="b main">${icon("youtube-logo")}Add</button></form>
      ${info().open ? btn(P.live ? "Watching together" : ls.length ? `Join ${ls.map((p) => p.nick).join(", ")}` : "Watch together", together, { k: P.live ? "main" : "", i: "users-three", on: P.live }) : ""}${on && !P.out && canPop() ? btn("Pop out", popOut, { i: "arrow-square-out" }) : ""}${btn(list ? "Hide the list" : `Show the list${l.length ? ` (${l.length})` : ""}`, () => { S.queue = !list; save(); draw(); }, { i: list ? "eye-slash" : "list" })}</div>
    <div id="screen">${P.out ? html`<p>The video is in its own window.</p><div class="row mid">${btn("Bring it back", popIn, { k: "main" })}${btn("Show the window", toFront, { k: "quiet" })}</div>` : on ? html`<p>${P.err || "Loading the video…"}</p>` : html`<p>${l.length ? (list ? "Choose a video below." : "Show the list to choose a video.") : "Paste a YouTube link above to start watching."}</p>`}</div>
    ${list ? html`<div class="queue">${info().open ? seg("Shelf", both ? "shared" : "mine", [["shared", "Shared"], ["mine", "Only for me"]], (v) => { ui.shelf = v; draw(); }) : ""}<ul class="rows tracks">${l.map((t) => row(t, !both))}</ul></div>` : ""}</div>`;
};
