import { talkTab } from "./talk.js";
import { checkTab } from "./check.js";
import { sideTimes } from "./timeline.js";
import { sidePlan } from "./plot.js";
import { newRemarks } from "../remarks.js";
import { toneCard } from "./tone.js";
import { html, icon, btn, ib, live, face, shots, repeat, clock, area, pick, realityName } from "../ui.js";
import { ref } from "lit-html/directives/ref.js";
import { S, sp, ui, info, save, draw, toast, go, list, get, str, okColor, text, hue } from "../store.js";
import { people, tell } from "../sync.js";
import { isPic } from "../media.js";
import { messages, talk, seen, unread, others, mates, nudge, isMe } from "../people.js";
import { house, housePeople } from "../names.js";
import { jump } from "../jump.js";
import { QUICK, MORE, react, reactions } from "../reacts.js";
import { canRing, rings, wantRing, mayTell, askTell } from "../mailbox.js";
import { whoIsIn } from "../editor.js";
import { looksOf, matches, tieWords } from "./cast.js";
import { LABEL } from "../files.js";


const tab = (t) => { S.sideTab = t; ui.peek = null; ui.sfind = ""; save(); draw(); };
const facts = (l) => html`<dl>${l.filter(([, v]) => v).map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;
const find = (ph) => html`<input type="search" aria-label=${ph} placeholder=${ph} .value=${live(ui.sfind || "")} @input=${(e) => { ui.sfind = e.target.value; draw(); }} />`;
const person = (c) => {
  const ls = looksOf(c.id), at = ls.find((l) => l.id === ui.peek.look) || (ui.peek.look === undefined ? ls.find((l) => l.proj === ui.proj) : null), v = (k) => str(at?.[k]) || str(c[k]), pics = list(sp.media).filter((m) => m.owner === c.id && isPic(m) && (at ? m.proj === at.proj || !m.proj : true));
  const ties = list(sp.ties).filter((t) => (t.a === c.id || t.b === c.id) && (!t.proj || t.proj === (at?.proj || ui.proj)));
  return html`<div class="peek"><div class="row"><button type="button" class="b quiet" @click=${() => { ui.peek = ui.peek.back ? { kind: "house", id: ui.peek.back } : null; draw(); }}>${icon("caret-left")}${ui.peek.back ? ui.peek.back.replace("~", "") : "Everyone"}</button><span class="gap"></span>${btn("Open", () => go("cast", { char: c.id, look: at?.id || "" }), { k: "quiet" })}</div>
    <div class="line">${face(at?.cover || c.cover, c.name, "l", hue(c.id))}<span><strong>${str(at?.alias) || c.name || "No name"}</strong><small>${v("role")}</small></span></div>
    ${ls.length ? pick("Reality", at?.id || "", [["", "Main version"], ...ls.map((l) => [l.id, realityName(l)])], (x) => { ui.peek = { ...ui.peek, look: x }; draw(); }) : ""}
    ${facts([["Also called", str(c.nicks)], ["Pronouns", str(c.pronouns)], ["Age", v("age")], ["Looks", v("look")], ["What is different here", str(at?.change)], ...["personality", "voice", "wants", "fears", "secret", "flaw", "quirk"].map((k) => [LABEL[k], str(c[k])]), ["Notes", [at && text(at.id, "notes").toString(), text(c.id, "notes").toString()].filter(Boolean).join("\n\n")]])}
    ${ties.length ? html`<h4>Relationships</h4>${ties.map((t) => { const o = get(sp.cast, t.a === c.id ? t.b : t.a); return o ? html`<button type="button" class="line sm" @click=${() => { ui.peek = { kind: "cast", id: o.id }; draw(); }}>${face(o.cover, o.name, "", hue(o.id))}<span><strong>${o.name}</strong><small>${tieWords(t, c.id)}</small></span></button>` : ""; })}` : ""}
    ${pics.length ? html`<h4>Photos</h4>${shots(pics)}` : ""}</div>`;
};
const place = (w) => html`<div class="peek"><div class="row"><button type="button" class="b quiet" @click=${() => { ui.peek = null; draw(); }}>${icon("caret-left")}The world</button><span class="gap"></span>${btn("Open", () => go("world", { world: w.id }), { k: "quiet" })}</div><div class="line">${face(w.cover, w.name, "l")}<span><strong>${w.name || "No name"}</strong><small>${w.kind}</small></span></div>${facts([...Object.entries(w).filter(([k]) => k.startsWith("f:")).map(([k, v]) => [k.slice(2), str(v)]), ["Notes", text(w.id, "notes").toString()]])}${shots(list(sp.media).filter((m) => m.owner === w.id && isPic(m)))}</div>`;
/* a last name, or a first name that several share: the text doesn't guess, it shows who it could be */
const family = (word) => {
  const h = house(word), n = (id) => str(get(sp.cast, id)?.name) || "No name", of = (c) => { const u = [...(h.up?.get(c.id) || [])]; return u.length ? `Child of ${u.map(n).join(" and ")}` : ""; };
  const row = (c) => { const k = get(sp.looks, `${c.id}|${ui.proj}`); return html`<button type="button" class="line sm" @click=${() => { ui.peek = { kind: "cast", id: c.id, back: word }; draw(); }}>${face(k?.cover || c.cover, c.name, "", hue(c.id))}<span><strong>${str(c.name) || "No name"}</strong><small>${of(c) || str(k?.role) || str(c.role)}</small></span></button>`; };
  return html`<div class="peek house"><div class="row"><button type="button" class="b quiet" @click=${() => { ui.peek = null; draw(); }}>${icon("caret-left")}Everyone</button></div><h3>${h.called ? `Called ${h.name}` : h.name}</h3>
    ${h.none ? html`<p>There's no couple with these two last names yet. Once you connect them in the family tree, you'll see them here with their children.</p>` : ""}
    ${h.groups.filter(([, l]) => l.length).map(([t, l]) => html`${t ? html`<h4>${t}</h4>` : ""}${l.map(row)}`)}${housePeople(h).length ? "" : html`<p>Nobody has this name anymore.</p>`}
    ${h.none || h.name.includes("-") ? btn("Open the family tree", () => go("ties"), { i: "tree-structure", k: "quiet" }) : html`<p class="hint">If “${h.name}” always means the same person in your story, add it to their “Also called”.</p>`}</div>`;
};
let inHere = { id: "", at: 0, s: new Set() };
const castTab = () => {
  const c = ui.peek?.kind === "cast" && get(sp.cast, ui.peek.id); if (c) return person(c);
  if (ui.peek?.kind === "house") return family(ui.peek.id);
  if (inHere.id !== ui.page || Date.now() - inHere.at > 3000) inHere = { id: ui.page, at: Date.now(), s: whoIsIn(ui.page) };
  const l = list(sp.cast).filter((x) => matches(x, ui.sfind || "")), now = l.filter((x) => inHere.s.has(x.id)), rest = l.filter((x) => !inHere.s.has(x.id));
  const row = (x) => { const k = get(sp.looks, `${x.id}|${ui.proj}`); return html`<button type="button" class="line sm" @click=${() => { ui.peek = { kind: "cast", id: x.id }; draw(); }}>${face(k?.cover || x.cover, x.name, "", hue(x.id))}<span><strong>${str(k?.alias) || x.name || "No name"}</strong><small>${str(k?.role) || str(x.role)}</small></span></button>`; };
  return html`${find("Search characters and realities")}${now.length ? html`<h4>In this section</h4>${now.map(row)}<h4>Everyone else</h4>` : ""}${rest.map(row)}${l.length ? "" : html`<p>${ui.sfind ? "No matches." : "No characters yet."}</p>`}${btn("New character", () => import("./cast.js").then((m) => m.newChar()), { i: "plus", k: "quiet" })}`;
};
const worldTab = () => { const w = ui.peek?.kind === "world" && get(sp.world, ui.peek.id); if (w) return place(w); const q = (ui.sfind || "").toLowerCase(), l = list(sp.world).filter((x) => (!x.proj || x.proj === ui.proj) && (!q || `${x.name} ${x.kind}`.toLowerCase().includes(q))); return html`${find("Search the world")}${l.map((x) => html`<button type="button" class="line sm" @click=${() => { ui.peek = { kind: "world", id: x.id }; draw(); }}>${face(x.cover, x.name)}<span><strong>${x.name || "No name"}</strong><small>${x.kind}</small></span></button>`)}${l.length ? "" : html`<p>No world entries yet.</p>`}${q ? "" : sideTimes()}${btn("Open the world", () => go("world"), { k: "quiet" })}`; };
const picsTab = () => { const q = (ui.sfind || "").toLowerCase(), n = new Map([...list(sp.cast), ...list(sp.world)].map((c) => [c.id, c.name])), l = list(sp.media).filter((m) => isPic(m) && m.section !== "Cover" && (!q || `${m.cap} ${m.name} ${m.section} ${n.get(m.owner) || ""}`.toLowerCase().includes(q))); return html`${find("Search photos")}${shots(l, { add: { owner: "board", proj: ui.proj, section: "Mood board" } })}`; };
/* the newest message stays in view: when one comes, when yours is sent, and when the box you type in grows or the keyboard opens. Not while someone reads further up */
const low = new WeakMap(), sized = new ResizeObserver((l) => l.forEach(({ target: el }) => low.get(el)?.end && fall(el))), fall = (el) => { el.scrollTop = el.scrollHeight; };
const down = (n, mine) => ref((el) => {
  if (!el) return; let o = low.get(el);
  if (!o) { low.set(el, (o = { n: -1, end: true, y: 0 })); sized.observe(el); el.addEventListener("scroll", () => { const y = el.scrollTop; if (el.scrollHeight - y - el.clientHeight < 60) o.end = true; else if (y < o.y - 2) o.end = false; o.y = y; }, { passive: true }); }
  if (o.n !== n) { const go = o.end || mine || o.n < 0; o.n = n; if (go) { o.end = true; requestAnimationFrame(() => fall(el)); } }
});
/* what can be done with a message: a tap on a phone, the small button beside it on a computer */
const byTouch = (e) => e.pointerType === "touch" || matchMedia("(hover:none)").matches;
const row = (id) => document.querySelector(`.log [data-m="${id}"]`), later2 = (f) => requestAnimationFrame(() => requestAnimationFrame(f));
const pickMsg = (id) => { ui.msg = ui.msg === id ? "" : id; ui.moreFaces = false; draw(); later2(() => row(ui.msg)?.scrollIntoView({ block: "nearest" })); };
const give = (m, e) => { S.reacted = true; save(); react(m.id, e); ui.msg = ""; draw(); };
const answer = (m) => { S.reacted = true; save(); ui.msg = ""; ui.reply = m.id; draw(); document.querySelector(".chat textarea")?.focus(); };
const show = (id) => { const el = row(id); if (!el) return toast("That message is too far back to show."); el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); el.classList.add("found-it"); setTimeout(() => el.classList.remove("found-it"), 1600); };
const face1 = (m, e, now) => html`<button type="button" aria-label=${`React with ${e}`} aria-pressed=${String(now === e)} @click=${() => give(m, e)}>${e}</button>`;
const doing = (m, now) => html`<div class="doing" role="group" aria-label="React or reply"><div class="emojis">${QUICK.map((e) => face1(m, e, now))}${ib("plus", "More reactions", () => { ui.moreFaces = !ui.moreFaces; draw(); later2(() => row(m.id)?.scrollIntoView({ block: "nearest" })); }, { open: !!ui.moreFaces })}</div>${ui.moreFaces ? html`<div class="emojis all">${MORE.map((e) => face1(m, e, now))}</div>` : ""}
  <div class="row">${btn("Reply", () => answer(m), { i: "arrow-bend-up-left", k: "quiet" })}${btn("Copy", () => { ui.msg = ""; (navigator.clipboard?.writeText(str(m.t)) || Promise.reject()).then(() => toast("Copied."), () => toast("It couldn't be copied.")); draw(); }, { i: "copy", k: "quiet" })}</div></div>`;
/* everyone who chose the same one stands behind one button */
const under = (m, l) => { const by = new Map(); l.forEach((x) => by.set(x.e, [...(by.get(x.e) || []), x])); return html`<div class="reacted">${[...by].map(([e, p]) => { const mine = p.some((x) => x.mine), who = p.map((x) => x.who).join(", "); return html`<button type="button" aria-pressed=${String(mine)} title=${who} aria-label=${`${e} from ${who}`} @click=${() => give(m, e)}>${e}${p.length > 1 ? html`<b>${p.length}</b>` : ""}</button>`; })}</div>`; };
const chat = () => {
  if (!document.hidden) queueMicrotask(seen);
  const l = messages(), typing = people().filter((p) => p.chat > Date.now() - 6000), os = others(), near = mates(), re = reactions(), to = ui.reply && l.find((m) => m.id === ui.reply);
  return html`<div class="chat"><div class="log" ${down(l.length + (l.at(-1)?.id || "") + [...re.values()].reduce((n, x) => n + x.length, 0), l.at(-1)?.by === S.pid)} aria-live="polite">${l.length ? repeat(l, (m) => m.id, (m, i) => { const me = m.by === S.pid, first = l[i - 1]?.by !== m.by || m.at - l[i - 1]?.at > 6e5 || l[i - 1]?.k; return m.k === "nudge" ? html`<p class="bellrow">${icon("bell-ringing")}<span>${me ? "You" : str(m.n)} nudged ${m.to === S.pid ? "you" : os.find((o) => o.pid === m.to)?.nick || "someone"}${m.t ? html`: “${str(m.t)}”` : ""}${m.page ? html` <button type="button" class="to-page" @click=${() => jump(str(m.page))}>${str(m.story)}, ${str(m.part)}</button>` : ""}</span></p>` : html`<div class=${(me ? "say me" : "say") + (ui.msg === m.id ? " on" : "")} data-m=${m.id} style=${"--c:" + okColor(m.c)}>${first ? html`<small>${me ? "You" : str(m.n, "Someone")} · ${clock(m.at)}</small>` : ""}<div class="bub" @click=${(e) => { if (byTouch(e) && !e.target.closest("button")) pickMsg(m.id); }} @contextmenu=${(e) => { if (byTouch(e)) { e.preventDefault(); if (ui.msg !== m.id) pickMsg(m.id); } }}>${m.re?.id ? html`<button type="button" class="quo" aria-label=${`Show the message from ${str(m.re.n)}`} @click=${() => show(str(m.re.id))}><b>${isMe(l.find((x) => x.id === m.re.id)?.by) ? "You" : str(m.re.n, "Someone")}</b><span>${str(m.re.t)}</span></button>` : ""}<p>${str(m.t)}</p>${ib("smiley", "React or reply", () => pickMsg(m.id), { open: ui.msg === m.id })}</div>${re.has(m.id) ? under(m, re.get(m.id)) : ""}${ui.msg === m.id ? doing(m, re.get(m.id)?.find((x) => x.mine)?.e) : ""}</div>`; }) : html`<p class="hint">No messages yet. The chat is saved with this space.</p>`}</div>
    <p class="typing">${typing.length ? `${typing.map((p) => p.nick).join(", ")} ${typing.length > 1 ? "are" : "is"} typing…` : link0() || (!S.reacted && l.some((m) => m.k !== "nudge" && !isMe(m.by)) ? (matchMedia("(hover:none)").matches ? "Tap a message to react or reply." : "Point at a message and click the smiley to react or reply.") : "")}</p>
    ${to ? html`<div class="answering"><div><b>Replying to ${isMe(to.by) ? "yourself" : str(to.n, "Someone")}</b><span>${str(to.t)}</span></div>${ib("x", "Don't reply to this", () => { ui.reply = ""; draw(); })}</div>` : ""}
    <form class="row" @submit=${(e) => { e.preventDefault(); const i = e.target.elements.m; talk(i.value, to); if (i.value.trim()) ui.reply = ""; i.value = ""; draw(); tell({ chat: 0 }); }}><textarea name="m" rows="1" aria-label="Message" placeholder="Say something" @input=${() => { if (Date.now() - told > 2000) { told = Date.now(); tell({ chat: told }); } }} @keydown=${(e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } }}></textarea><button class="ib main" aria-label="Send">${icon("paper-plane-right")}</button></form>
    ${S.ringOff || S.noAsk ? "" : canRing() && !rings() && info().open && Notification.permission !== "denied" ? html`<div class="offer">${icon("bell")}<p>Hear about messages and nudges when the app is closed?</p>${btn("Turn on", wantRing, { k: "main" })}${ib("x", "Don't ask again", () => { S.noAsk = true; save(); draw(); })}</div>` : toneCard(true) || (mayTell() === "default" && info().open) ? toneCard(true) || btn("Notify me about nudges", askTell, { i: "bell-ringing", k: "quiet" }) : ""}${near.length ? html`<div class="row">${near.map((p) => btn(`Nudge ${p.nick}`, () => nudge(p.pid, "", false), { i: "bell-ringing", k: "quiet" }))}</div>` : ""}</div>`;
};
let told = 0;
const link0 = () => (!info().open ? "Only you are in this space." : people().length ? "" : "Nobody else is online. They'll get your messages next time.");
export const TABS = [["chat", "Chat", "chat-circle"], ["talk", "Comments", "chat-text"], ["cast", "Characters", "users-three"], ["world", "World", "globe-hemisphere-west"], ["photos", "Photos", "images"], ["notes", "Notes", "note-pencil"]];
export const side = () => html`<aside class="side" aria-label="Beside the page">${S.sideTab === "check" ? html`<div class="side-body proof">${checkTab()}</div>` : html`<div class="side-tabs" role="tablist">${TABS.map(([k, n, i]) => html`<button type="button" role="tab" aria-selected=${String(S.sideTab === k)} title=${n} @click=${() => tab(k)}>${icon(i)}<span>${n}</span>${k === "chat" && unread() && S.sideTab !== "chat" ? html`<em>${unread()}</em>` : k === "talk" && S.sideTab !== "talk" && newRemarks() ? html`<em>${newRemarks()}</em>` : ""}</button>`)}${ib("x", "Hide this side", () => { S.side = false; ui.sheet = false; save(); draw(); })}</div>
  <div class="side-body" role="tabpanel">${{ chat, talk: talkTab, cast: castTab, world: worldTab, photos: picsTab, notes: () => (ui.proj ? html`${sidePlan()}${area("project-" + ui.proj, "notes", "Notes for this project", "Plot threads, ideas, decisions", true)}` : html`<p>Open a project first.</p>`) }[S.sideTab]()}</div>`}</aside>`;
