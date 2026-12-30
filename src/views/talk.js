/* Comments beside the page, and what the others did since the last visit. */
import { html, icon, btn, ib, live, seg, plural, when, sure } from "../ui.js";
import { S, sp, ui, save, draw, go, get, str, pickProject, pickPage } from "../store.js";
import { ed, placeNow, inOrder, paintTalk, paintWho } from "../editor.js";
import { remarks, allRemarks, answers, remark, dropRemark, sawRemarks } from "../remarks.js";
import { isMe } from "../people.js";
import { back, since, enough, shown } from "../since.js";
import { toMark } from "../where.js";
import { phone } from "../phone.js";

/* ---- writing one ---- */
export const startRemark = () => { const p = placeNow(); if (p?.q) { ui.remark = p; draw(); requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(".say-it")?.focus())); } };
export const remarkBox = () => {
  const r = ui.remark; if (!r) return "";
  const shut = () => { ui.remark = null; draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><form class="dlg" role="dialog" aria-modal="true" aria-label="Comment" @submit=${(e) => { e.preventDefault(); const t = e.target.elements.t.value; if (!t.trim()) return; ui.talk = remark({ page: r.page, q: r.q, a: r.a, b: r.b, t }); paintTalk(); if (ed) ed.commands.setTextSelection(ed.state.selection.to); if (!phone()) { S.sideTab = "talk"; S.side = ui.sideAsk = true; save(); } shut(); }}>
    <header><h2>Comment</h2>${ib("x", "Close", shut)}</header><p class="cite">“${r.q.length > 200 ? r.q.slice(0, 198) + "…" : r.q}”</p>
    <textarea name="t" class="say-it" aria-label="Your comment" placeholder="Your comment" maxlength="4000" @keydown=${(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.target.form.requestSubmit(); } }}></textarea>
    <div class="row end">${btn("Cancel", shut, { k: "quiet" })}<button class="b main">Save</button></div></form></div>`;
};
/* ---- reading them ---- */
const pickOut = (id) => { ui.talk = id; paintTalk(); draw(); };
const showList = (id) => { ui.tip = null; S.sideTab = "talk"; ui.talkAll = false; if (phone()) ui.sheet = true; else S.side = ui.sideAsk = true; S.focus = false; save(); pickOut(id); setTimeout(() => document.querySelector(".rk.on")?.scrollIntoView({ block: "nearest" }), 120); };
/* on a computer the comment opens beside the text. On a phone that would cover what somebody is writing, so there is a button first */
export const tapped = (id, e) => { if (!phone()) return showList(id); ui.tip = { id, x: e.clientX, y: e.clientY }; draw(); };
export const remarkTip = () => { const t = ui.tip, n = t && get(sp.notes, t.id); if (!n) return ""; const h = window.visualViewport?.height || innerHeight; return html`<div class="tip" style=${`left:${Math.max(120, Math.min(innerWidth - 120, t.x))}px;top:${Math.min(t.y + 26, h - 120)}px`}>${btn(`Comment from ${isMe(n.by) ? "you" : str(n.n, "Someone").slice(0, 20)}`, () => showList(t.id), { i: "chat-text" })}</div>`; };
const noTip = (e) => { if (ui.tip && !e.target.closest?.(".tip")) { ui.tip = null; draw(); } };
addEventListener("pointerdown", noTip, true); document.addEventListener("scroll", noTip, { capture: true, passive: true });
const find = (n) => { const g = get(sp.pages, n.page); if (!g) return; if (ui.view !== "write" || ui.page !== n.page) { pickProject(g.proj); pickPage(g.id); go("write"); } ui.sheet = false; pickOut(n.id); toMark(`[data-note="${n.id}"]`); };
const said = (n) => html`<div class="said"><small><b>${isMe(n.by) ? "You" : str(n.n, "Someone")}</b> · ${when(n.at)}</small><p>${str(n.t)}</p></div>`;
const card = (n, lost, where) => {
  const l = answers(n.id), on = ui.talk === n.id, g = where && get(sp.pages, n.page);
  return html`<article class=${"rk" + (on ? " on" : "") + (n.done ? " done" : "")}><button type="button" class="cite" title="Go to these words" @click=${() => find(n)}>${str(n.q)}</button>${g ? html`<small>In ${str(g.title) || "Untitled"}</small>` : ""}${lost ? html`<small>These words aren't in the text any more.</small>` : ""}
    ${said(n)}${l.map(said)}
    ${n.done ? "" : html`<form @submit=${(e) => { e.preventDefault(); const i = e.target.elements.r; if (!i.value.trim()) return; remark({ to: n.id, t: i.value }); i.value = ""; }}><textarea name="r" rows="1" aria-label="Answer" placeholder="Answer" maxlength="4000" @focus=${() => ui.talk !== n.id && pickOut(n.id)} @keydown=${(e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } }}></textarea><button class="ib main" aria-label="Send the answer">${icon("paper-plane-right")}</button></form>`}
    <div class="row">${n.done ? btn("Open again", () => sp.notes.get(n.id).set("done", false), { k: "quiet", i: "arrow-counter-clockwise" }) : btn("Done", () => sp.notes.get(n.id).set("done", true), { k: "quiet", i: "check" })}<span class="gap"></span>${isMe(n.by) ? ib("trash", "Delete this comment", () => sure("Delete this comment?", l.length ? "Its answers go too, for everyone." : "It goes away for everyone.", "Delete it", () => dropRemark(n.id))) : ""}</div></article>`;
};
export const talkTab = () => {
  if (!document.hidden) queueMicrotask(sawRemarks);
  if (!ui.proj) return html`<p>Open a project first.</p>`;
  const all = !!ui.talkAll, mine = allRemarks(ui.proj), here = remarks(ui.page), l = all ? mine.filter((n) => !n.done).sort((a, b) => b.at - a.at).map((n) => ({ n, p: 1 })) : inOrder(here), done = mine.filter((n) => n.done && (all || n.page === ui.page)), writing = ui.view === "write", some = writing && !!placeNow()?.q;
  return html`<div class="remarks">${seg("Which comments", all ? "all" : "here", [["here", "This section"], ["all", "Whole project"]], (v) => { ui.talkAll = v === "all"; draw(); })}
    ${some ? btn("Comment on the chosen words", startRemark, { i: "chat-text", k: "main" }) : ""}
    ${l.map(({ n, p }) => card(n, writing && !p, all))}
    ${l.length ? "" : html`<p>${all ? "No open comments in this project." : "No open comments in this section."}</p>`}${some ? "" : html`<p class="hint">${phone() ? "Press and hold words in the text, then tap Comment." : "Select words in the text, right-click them and choose Comment."}</p>`}
    ${done.length ? html`<details><summary>${plural(done.length, "comment")} done</summary><div class="remarks">${done.map((n) => card(n, false, all))}</div></details>` : ""}</div>`;
};
/* ---- since the last visit ---- */
const LIST = {
  page: (x) => ["pencil-line", `${x.who} wrote ${plural(x.n, "word")} in ${x.fresh ? "a new section, " : ""}“${x.name}”`, x.in, () => { const g = get(sp.pages, x.id); if (!g) return; pickProject(g.proj); pickPage(g.id); ui.news = true; go("write"); paintWho(); toMark(".newer"); }],
  note: (x) => ["chat-text", `${x.who} left ${plural(x.n, "comment")}`, "", () => { ui.talkAll = true; S.sideTab = "talk"; if (phone()) ui.sheet = true; else S.side = ui.sideAsk = true; save(); draw(); }],
  chat: (x) => ["chat-circle", `${x.who} sent ${plural(x.n, "message")}`, "", () => { S.sideTab = "chat"; if (phone()) ui.sheet = true; else S.side = ui.sideAsk = true; save(); draw(); }],
  cast: (x) => ["user", `${x.who} ${x.fresh ? "added" : "changed"} ${x.name}`, "Character", () => go("cast", { char: x.id, look: "" })],
  world: (x) => ["globe-hemisphere-west", `${x.who} ${x.fresh ? "added" : "changed"} ${x.name}`, "World", () => go("world", { world: x.id })],
  photo: (x) => ["image", `${x.who} added ${plural(x.n, "photo")}`, "", () => go("photos")],
  time: (x) => ["path", `${x.who} added ${plural(x.n, "event")} to the timeline`, "", () => go("timeline")],
  track: (x) => ["music-notes", `${x.who} added ${plural(x.n, "track")}`, "", () => go("music")],
};
const stop = () => { enough(); ui.news = false; paintWho(); draw(); };
export const sinceCard = () => {
  const l = since(); if (!l.length) return "";
  queueMicrotask(shown); const most = ui.allNews ? l : l.slice(0, 6);
  return html`<section class="since"><div class="row"><h2>Since you were last here</h2><span class="gap"></span>${btn("Got it", stop, { i: "check", k: "quiet" })}</div><ul>${most.map((x) => { const [i, n, s, f] = LIST[x.k](x); return html`<li><button type="button" class="line" @click=${f}>${icon(i)}<span><strong>${n}</strong>${s ? html`<small>${s}</small>` : ""}</span></button></li>`; })}</ul>${l.length > most.length ? btn(`Show ${l.length - most.length} more`, () => { ui.allNews = true; draw(); }, { k: "quiet" }) : ""}</section>`;
};
export const newsBar = () => (ui.news && back() ? html`<div class="news-bar" role="status"><p><i class="newer">Green</i> is new since ${when(back().at)}.</p>${btn("Next", () => step(), { k: "quiet" })}${btn("Hide", () => { ui.news = false; paintWho(); draw(); }, { k: "quiet" })}</div>` : "");
/* the next new passage below what is on the screen, and from the last one back to the first */
const step = () => { const box = document.querySelector("#paper"), b = box.getBoundingClientRect(), l = [...document.querySelectorAll(".ink .newer")]; if (!l.length) return; const e = l.find((x) => x.getBoundingClientRect().top > b.top + b.height * 0.45) || l[0]; box.scrollTop += e.getBoundingClientRect().top - b.top - b.height * 0.3; };
