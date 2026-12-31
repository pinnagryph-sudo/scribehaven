/* A page for the video itself, as large as the window allows, with the list beside it. The list slides away to the side, so the video never has to share its height. */
import { html, icon, btn, ib, seg, drawing } from "../ui.js";
import { S, sp, ui, info, save, draw } from "../store.js";
import { P, popOut, popIn, play, toggle, addLink, addVideo, shared, together, listeners } from "../music.js";
import { canPop, toFront } from "../out.js";
import { phone } from "../phone.js";
import { row, pace, still } from "./more.js";
import { F, key, search, useKey, dropKey } from "../hunt-yt.js";
import { NAME } from "../name.js";

/* an upright phone has no room beside the video. There the list lies over the page and goes away again after a choice */
const slim = () => innerWidth < 900 && innerHeight > innerWidth;
export const listOn = () => (slim() ? (ui.queue ?? false) : S.queue !== false);
const setList = (v) => { if (slim()) ui.queue = v; else { S.queue = v; save(); } draw(); };
const isLink = (t) => /^\s*https?:\/\/|youtu\.be\/|youtube(-nocookie)?\.com\//i.test(t);
const YT = "https://www.youtube.com/results?search_query=";
/* what YouTube found. It takes the place of the list until it's closed, and the video goes on meanwhile */
const results = (l, both) => {
  const have = (v) => l.find((t) => t.src === v.src), put = (v) => { if (!have(v)) addVideo(v.src, v.title, both); return (both ? shared() : S.mine).find((t) => t.src === v.src); };
  const start = (v) => { const t = put(v); if (!t) return; if (P.t?.id === t.id) { if (!P.on) toggle(); } else play(t); if (slim()) { ui.found = ui.queue = false; draw(); } };
  return html`${F.err ? html`<div class="yt-none"><p role="alert">${F.err}</p>${F.fix ? btn("Check the key", () => { ui.ytkey = F.q; F.err = ""; draw(); }) : ""}</div>` : F.busy ? html`<p class="hint" role="status">Searching…</p>` : F.l.length ? html`<ul class="rows tracks">${F.l.map((v) => { const in_ = have(v); return html`<li class=${in_ && P.t?.id === in_.id ? "on" : ""}><button type="button" class="line" title=${"Play " + v.title} @click=${() => start(v)}>${still(v.src, v.live || v.time ? html`<em>${v.live ? "Live" : v.time}</em>` : "")}<span><strong>${v.title}</strong><small>${v.by}</small></span></button>${in_ ? ib("check", "Already in your videos", () => {}, { off: true }) : ib("plus", "Add to your videos", () => put(v))}</li>`; })}</ul>` : html`<p class="hint">YouTube didn't find anything for “${F.q}”. Try other words.</p>`}
    <div class="row yt-foot"><a class="b quiet" href=${YT + encodeURIComponent(F.q)} target="_blank" rel="noopener">${icon("arrow-square-out")}Open on YouTube</a>${btn("YouTube key", () => { ui.ytkey = " "; F.err = ""; draw(); }, { k: "quiet" })}</div>`;
};
export const keyBox = () => {
  if (!ui.ytkey) return "";
  const shut = () => { ui.ytkey = ""; draw(); }, q = ui.ytkey.trim(), out = (u, t, i = "arrow-square-out") => html`<a class="b" href=${u} target="_blank" rel="noopener">${icon(i)}${t}</a>`;
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg" role="dialog" aria-modal="true" aria-label="YouTube search"><header><h2>Turn on YouTube search</h2>${ib("x", "Close", shut)}</header>
    <p>To search YouTube from inside ${NAME}, you need a key from Google. It's free, you don't need a credit card, and you only have to do this once. In a shared space, everyone can search with the same key, so only one of you has to get it.</p>
    <ol class="steps"><li><strong>Turn on YouTube for your Google account</strong><span>Sign in with your Google account. If it asks for a project, create one and give it any name. Then press Enable.</span>${out("https://console.cloud.google.com/apis/library/youtube.googleapis.com", "Open Google Cloud")}</li>
      <li><strong>Create the key</strong><span>Press Create credentials, then API key. If you're asked what the key can be used for, choose YouTube Data API v3. Then copy the key.</span>${out("https://console.cloud.google.com/apis/credentials", "Open the keys page")}</li>
      <li><strong>Paste it here</strong><form class="row" @submit=${(e) => { e.preventDefault(); useKey(e.target.elements.k.value); }}><input name="k" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="YouTube key" placeholder=${key() ? "Paste a new key" : "Paste the key"} /><button class="b main" ?disabled=${F.busy}>${F.busy ? "Checking…" : "Save"}</button></form>${F.err ? html`<span class="stuck" role="alert">${F.err}</span>` : ""}</li></ol>
    <p class="hint">YouTube allows about 100 searches a day with one key.</p><div class="row end">${key() ? btn("Remove the key", () => { dropKey(); shut(); }, { k: "quiet" }) : ""}${q ? html`<a class="b quiet" href=${YT + encodeURIComponent(q)} target="_blank" rel="noopener">Search on YouTube instead</a>` : ""}</div></div></div>`;
};
export const watch = () => {
  const both = info().open && ui.shelf !== "mine", l = (both ? shared() : S.mine).filter((t) => t.kind === "yt"), on = P.t?.kind === "yt", ls = listeners(), found = !!ui.found, list = listOn() || found, link = isLink(ui.wq || "");
  return html`<div class=${"watch-page" + (ui.cinema ? " cinema" : "") + (list ? "" : " solo")}>
    <div class="head"><h1>Watch</h1><form class="row" @submit=${(e) => { e.preventDefault(); const i = e.target.elements.u; if (!isLink(i.value)) { i.blur(); return search(i.value); } if (addLink(i.value, both)) { i.value = ui.wq = ""; const n = (both ? shared() : S.mine).filter((t) => t.kind === "yt").at(-1); if (!on && n) { play(n); if (slim()) ui.queue = false; } } }}><input name="u" type="text" enterkeyhint=${link ? "done" : "search"} aria-label="Search YouTube or paste a link" placeholder="Search YouTube or paste a link" @input=${(e) => { ui.wq = e.target.value; draw(); }} /><button class="b main">${icon(link ? "plus" : "magnifying-glass")}${link ? "Add" : "Search"}</button></form>
      <div class="row acts">${on && phone() ? pace() : ""}${info().open ? btn(P.live ? "Watching together" : ls.length ? `Join ${ls.map((p) => p.nick).join(", ")}` : "Watch together", together, { k: P.live ? "main" : "", i: "users-three", on: P.live }) : ""}${on && !P.out && canPop() ? btn("Pop out", popOut, { i: "arrow-square-out" }) : ""}</div></div>
    <div class="theater"><div id="screen">${P.out ? html`<p>The video is in its own window.</p><div class="row mid">${btn("Bring it back", popIn, { k: "main" })}${btn("Show the window", toFront, { k: "quiet" })}</div>` : on ? html`<p>${P.err || "Loading the video…"}</p>` : html`${drawing("screen")}<p>${l.length ? "Choose a video from the list." : "Search for a video above, or paste a YouTube link."}</p>`}</div>
    ${list ? html`<aside class=${"queue" + (found ? " yt-found" : "")} aria-label=${found ? "Search results" : "Videos"}><header>${found ? html`<h2>Results</h2><span class="gap"></span>${ib("x", "Close the results", () => { ui.found = false; draw(); })}` : html`<h2>Videos</h2>${l.length ? html`<small>${l.length}</small>` : ""}<span class="gap"></span>${ib("caret-line-right", "Hide the list", () => setList(false))}`}</header>${info().open ? seg("Shelf", both ? "shared" : "mine", [["shared", "Shared"], ["mine", "Only for me"]], (v) => { ui.shelf = v; draw(); }) : ""}${found ? results(l, both) : l.length ? html`<ul class="rows tracks" @click=${(e) => { if (slim() && e.target.closest(".line")) setList(false); }}>${l.map((t) => row(t, !both, true))}</ul>` : html`<p class="hint">Videos you add are kept here.</p>`}</aside>` : html`<button type="button" class="queue-tab" aria-label=${`Show the list, ${l.length}`} title="Show the list" @click=${() => setList(true)}>${icon("caret-line-left")}<span>Videos${l.length ? ` (${l.length})` : ""}</span></button>`}</div></div>`;
};
