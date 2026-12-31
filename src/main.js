import { beginCopies } from "./copies.js";
import { PLACES, GROUPED, inBar, notInBar, barBox } from "./views/bar.js";
import { timeline, momentBox, openEvent } from "./views/timeline.js";
import { layoutBox, openLayout, layLine } from "./views/layout.js";
import { plot, cardBox, lineBox, outlineBox, openCard } from "./views/plot.js";
import { sumOf } from "./plot.js";
import "./style.css";
import { html, render, icon, btn, ib, live, face, num, nothing, repeat, realityName, files } from "./ui.js";
import { S, sp, ui, info, save, draw, onDraw, onSpace, onOther, go, openSpace, newSpace, joinSpace, list, get, text, toast, pickProject, pickPage, COLORS, ask, str, words, index } from "./store.js";
import { Net } from "./net.js";
import { start, stop, people, link, onAware, tell } from "./sync.js";
import { wear } from "./themes.js";
import { learnNames, repaint, jsonOf, plain, close, paintTalk } from "./editor.js";
import { listen, tellMe, tellApart, unread, me } from "./people.js";
import { popOut, P, toggle, step, seek, quit, volume, now, clock, leaveSpace, together, listeners, waiting, dontWait } from "./music.js";
import { addFiles, isPic, download } from "./media.js";
import { FORMATS, gather, bible, out } from "./files.js";
import { giveBox, news } from "./views/give.js";
import { loadBox, joinBox } from "./views/gather.js";
import { desk, projectBox, share, library, codeOf } from "./views/desk.js";
import { write, photoPicker, versionBox, reader } from "./views/write.js";
import { cast, matches, realities } from "./views/cast.js";
import { map } from "./views/ties.js";
import { world, prompts } from "./views/world.js";
import { glossary, terms, openTerm, ready as warmGlossary } from "./views/glossary.js";
import { NAME } from "./name.js";
import { photos, lightbox, music, settings, setMe, pace } from "./views/more.js";
import { side } from "./views/side.js";
import { remarkBox, remarkTip } from "./views/talk.js";
import { listenReacts } from "./reacts.js";
import { hearRemarks, newRemarks } from "./remarks.js";
import { visit } from "./since.js";
import "./fonts.js";
import { mail, site, setSite, look, watch, app } from "./mailbox.js";
import { phone, track, shutOne, perch } from "./phone.js";
import { settle } from "./screen.js";
import { jump } from "./jump.js";
import { toneBox } from "./views/tone.js";
import { keyBox } from "./views/watch.js";
import { chosenMenu, addBox } from "./views/chosen.js";
import { coverBox } from "./views/cover.js";
import { openHunt } from "./views/hunt.js";
import { binBox } from "./views/bin.js";
import { openSwap, swapBox } from "./views/swap.js";
import { sweep } from "./trash.js";
import { canPop } from "./out.js";
import { U, update, later, offered, installer, begin as beginUpdates, alive } from "./update.js";
import { goTo, place } from "./where.js";
import { watch as watchPage } from "./views/watch.js";

const VIEWS = Object.fromEntries(Object.entries({ desk, library, write, cast, ties: map, world, plot, timeline, photos, prompts, glossary, music, watch: watchPage, settings }).map(([k, f]) => [k, [f, ...PLACES[k]]]));
const groupOf = (k) => GROUPED.find(([, l]) => l.includes(k))?.[0] || "App";
const nav = (k) => html`<li data-g=${groupOf(k)}><button title=${slim() ? VIEWS[k][1] : nothing} type="button" aria-current=${ui.view === k ? "page" : nothing} @click=${() => { go(k, k === "cast" ? { char: "", look: "" } : k === "world" ? { world: "" } : k === "prompts" ? { sparks: false } : {}); ui.sheet = false; }}>${icon(VIEWS[k][2])}<span>${VIEWS[k][1]}</span></button></li>`;
const openSide = (t) => { if (t) S.sideTab = t; if (phone()) ui.sheet = true; else { S.side = true; ui.sideAsk = true; } save(); draw(); };
/* the side stays away while there is nothing to show in it, unless someone asks for it */
/* a narrow window starts with only the icons in the menu, until somebody chooses. Next to a video that is so in wider ones too, because it needs the room */
const small = matchMedia("(max-width:1320px)"), snug = matchMedia("(max-width:1599px)"); for (const m of [small, snug]) m.addEventListener("change", () => draw());
const slim = () => S.slim ?? (small.matches || (ui.view === "watch" && snug.matches));
const sideOn = () => S.side && (ui.sideAsk || !!(sp.cast.size || sp.world.size || sp.media.size || sp.chat.length || sp.notes.size || people().length || (ui.proj && text("project-" + ui.proj, "notes").length)));
const flipSide = () => { S.side = ui.sideAsk = !sideOn(); S.focus = ui.cinema = false; save(); draw(); };

const top = () => { const here = people(), i = info(), n = unread(); return html`<header class=${"top" + (here.length ? " met" : "") + (here.length > 1 ? " many" : "")}>
  <button type="button" class="space-name" @click=${() => go("desk")}>${icon(i.open ? "users-three" : "lock-simple")}<span>${i.name}</span></button>
  <button type="button" class="find" @click=${() => { ui.search = { q: "" }; draw(); }}>${icon("magnifying-glass")}<span>Search everything</span><kbd>Ctrl K</kbd></button>
  <span class="gap"></span>
  <span class="here">${here.map((p) => html`<button type="button" class="face" style=${"--c:" + p.color} title=${`${p.nick} is here${p.page ? ". Go to where they are" : ""}`} aria-label=${`Go to ${p.nick}`} @click=${() => { const g = get(sp.pages, p.page); if (g) { pickProject(g.proj); pickPage(g.id); go("write"); goTo(p.pid); } else toast(`${p.nick} is looking at ${VIEWS[p.view]?.[1] || "something else"}.`); }}>${(p.nick[0] || "?").toUpperCase()}</button>`)}</span>
  ${i.open && !here.length ? html`<span class="alone" title=${link.why}>${link.state === "on" ? "Connected" : "Waiting for others"}</span>` : ""}
  ${U.state === "ready" || U.state === "new" ? btn("Update", update, { i: "arrows-clockwise", k: "main update", tip: `Version ${U.version} is here` }) : ""}
  ${btn(i.open ? "Invite" : "Share", share, { i: "user-plus", k: "invite" })}
  ${ib("chat-circle", n ? `Chat, ${n} unread` : "Chat", () => openSide("chat"), { n: n || "", k: "chat-b" })}
  ${ui.view === "write" ? ib(S.focus ? "corners-in" : "corners-out", S.focus ? "Leave focus" : "Only the page", () => { S.focus = !S.focus; save(); draw(); }, { on: S.focus, k: "focus-b" }) : ""}
  ${ui.view === "watch" ? ib(ui.cinema ? "corners-in" : "corners-out", ui.cinema ? "Show everything again" : "Only the video", () => { ui.cinema = !ui.cinema; draw(); }, { on: !!ui.cinema, k: "focus-b" }) : ""}
  ${ib("sidebar-simple", sideOn() ? "Hide the side" : "Show the side", () => (phone() ? openSide() : flipSide()), { on: sideOn(), k: "side-b" })}</header>`; };

const mmss = (s) => `${(s / 60) | 0}:${String((s | 0) % 60).padStart(2, "0")}`;
clock.add((p, l) => { const t = document.querySelector("#pos"), r = document.querySelector("#line"); if (t) t.textContent = l ? `${mmss(p)} / ${mmss(l)}` : mmss(p); if (r && document.activeElement !== r) { r.max = l || 1; r.value = p; } });
const dock = () => {
  if (!P.t) return "";
  const [p, l, got] = now(), live0 = P.live && listeners().length, w = waiting(), held = w.who.join(" and ");
  return html`<section class=${"dock" + (w.hold || w.me ? " dock-wait" : "")} aria-label="Music"><div class="row">${P.t.kind === "place" ? "" : ib("skip-back", "Previous", () => step(-1))}${ib(P.on ? "pause" : "play", P.on ? "Pause" : "Play", toggle, { k: "main" })}${ib("skip-forward", "Next", () => step(1))}</div>
    <div class="what"><strong>${P.t.title}</strong><small role="status">${P.err || (w.hold && w.me ? "Everyone is waiting until your video is ready" : w.hold ? (held ? `Waiting for ${held}, who may be watching an ad` : "Starting again together") : w.me ? "You'll catch up when your video is ready" : held && P.on ? `${held} will catch up in a moment` : P.busy ? `Getting it from someone who has it${got ? `, ${got}%` : ""}` : live0 ? `${P.on && P.gap !== null && Math.abs(P.gap) < 0.3 ? "In step" : P.on ? "Getting in step" : "Paused"} with ${listeners().map((x) => x.nick).join(", ")}` : P.live ? "Others can join from the Music page" : "Only you hear this")}</small></div>${w.hold && !w.me && held ? btn("Don't wait", dontWait, { k: "go-on", tip: "Play on without them. They'll catch up." }) : ""}
    ${P.t.kind === "place" ? "" : html`<input id="line" type="range" min="0" max=${l || 1} step="1" .value=${live(String(p))} aria-label="Position" @change=${(e) => seek(+e.target.value)} /><span id="pos" .textContent=${l ? `${mmss(p)} / ${mmss(l)}` : ""}></span>`}
    ${P.t.kind === "place" ? "" : pace()}<label class="vol">${icon("speaker-high")}<input type="range" min="0" max="1" step="0.02" .value=${String(S.mvol)} aria-label="Volume of the music" @input=${(e) => volume(+e.target.value)} /></label>
    ${info().open ? ib("users-three", P.live ? "Stop listening together" : "Listen together", together, { on: P.live }) : ""}${ib("x", "Stop the music", quit)}</section>`;
};

/* ---- dialogs ---- */
const dialog = () => {
  const d = ui.dlg; if (!d) return "";
  const shut = () => { ui.dlg = null; d.off?.(); draw(); };
  return html`<div class="veil top-most" @click=${(e) => e.target === e.currentTarget && shut()}><form class="dlg" role="dialog" aria-modal="true" aria-label=${d.title} @submit=${(e) => { e.preventDefault(); const f = e.target.elements, v = f.v?.value, c = f.c ? [...e.target.querySelectorAll("[name=c]")].find((x) => x.checked)?.value : undefined; ui.dlg = null; if (d.input === undefined && d.choose) d.done(c); else d.done(v ?? "", c); draw(); }}>
    <h2>${d.title}</h2>${d.line ? html`<p>${d.line}</p>` : ""}${d.choose ? html`<div class="choices">${d.choose.map(([v, n], i) => html`<label class="tick"><input type="radio" name="c" value=${v} ?checked=${!i} />${n}</label>`)}</div>` : ""}${d.input !== undefined ? html`<input name="v" class="first" aria-label=${d.title} placeholder=${d.ph || ""} .value=${d.input} maxlength="1000" autocomplete="off" />` : ""}
    <div class="row end"><button type="button" class="b quiet" @click=${shut}>Cancel</button><button class=${"b main" + (d.bad ? " bad" : "")}>${d.ok || "OK"}</button></div></form></div>`;
};
const linkOf = () => (site() ? `${site()}#join=${sp.code}` : sp.code);
const copy = async (t, el) => { try { await navigator.clipboard.writeText(t); toast("Copied."); } catch { el?.select(); toast("Press Ctrl+C to copy it."); } };
const invite = () => { if (!ui.invite) return ""; const shut = () => { ui.invite = false; draw(); }, l = linkOf(); return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg" role="dialog" aria-modal="true" aria-label="Invite"><header><h2>Invite someone</h2>${ib("x", "Close", shut)}</header><p>${site() ? "Send them this link." : "Send them this code. They can paste it under “Join with a link” on their desk."} It lets them into “${info().name}” and everything in it. Up to eight people can be there at once.</p><div class="row"><input id="invite" readonly aria-label="Invitation link" .value=${l} @focus=${(e) => e.target.select()} />${btn("Copy", () => copy(l, document.querySelector("#invite")), { k: "main", i: "copy" })}</div>${navigator.share ? btn("Share it", () => navigator.share({ title: "Write with me", url: l }).catch(() => {}), { i: "paper-plane-right" }) : ""}<p class="hint">${mail.on ? "You don't have to be online at the same time, because changes wait in an encrypted mailbox until the other person opens the app." : "Your devices connect directly, so changes only arrive while you both have the app open."} Anyone with this link can read and edit everything in the space.</p></div></div>`; };
const exporting = () => {
  const o = ui.exp; if (!o) return "";
  const shut = () => { ui.exp = null; draw(); }, p = get(sp.projects, ui.proj); if (!p) return "";
  const go1 = async (fmt) => { ui.busy = fmt; draw(); try { const k = await out(o.world ? bible(ui.proj) : gather(ui.proj, o.only), fmt, S.exp.look); if (k) toast("It's in your downloads."); } catch (e) { console.warn(e); toast("That didn't work. Try a different format."); } ui.busy = ""; draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide" role="dialog" aria-modal="true" aria-label="Download"><header><h2>Download “${o.only ? get(sp.pages, o.only)?.title : p.title}”</h2>${ib("x", "Close", shut)}</header>
    <div class="grid">${o.only ? "" : html`<div class="f"><span>What</span><div class="seg"><button type="button" aria-pressed=${String(!o.world)} @click=${() => { ui.exp = {}; draw(); }}>The story</button><button type="button" aria-pressed=${String(!!o.world)} @click=${() => { ui.exp = { world: 1 }; draw(); }}>Its characters and world</button></div></div>`}<div class="f"><span>How it should look</span><div class="seg"><button type="button" aria-pressed=${String(S.exp.look === "book")} @click=${() => { S.exp.look = "book"; save(); draw(); }}>As it looks here</button><button type="button" aria-pressed=${String(S.exp.look === "print")} @click=${() => { S.exp.look = "print"; save(); draw(); }}>Printed book</button><button type="button" aria-pressed=${String(S.exp.look === "manuscript")} @click=${() => { S.exp.look = "manuscript"; save(); draw(); }}>Manuscript</button></div></div></div>
    ${S.exp.look === "manuscript" ? html`<p class="hint">Word and PDF files will be plain and double-spaced, which is what editors and publishers usually ask for.</p>` : ""}    ${S.exp.look === "print" ? html`<div class="lay-row">${icon("book-open")}<p><strong>${layLine(p)}</strong><small>With title page, chapter openings and page numbers. This is for Word, PDF and e-books.</small></p>${btn("Book layout", () => openLayout(p.id), { i: "gear-six" })}</div>` : ""}
    <ul class="formats">${Object.entries(FORMATS).map(([k, [n, d]]) => html`<li><button type="button" ?disabled=${!!ui.busy} @click=${() => go1(k)}>${icon(k === "epub" ? "book-open" : "download-simple")}<span><strong>${n}</strong><small>${ui.busy === k ? "One moment…" : d}</small></span></button></li>`)}</ul><p class="hint">Notes stay out of the story. ${num(words(ui.proj))} words, by ${str(p.author) || "everyone who wrote in it"}. You can set the title, author and cover on the desk, under Details.</p></div></div>`;
};
let cache = { at: 0, l: [] };
const search = () => {
  const o = ui.search; if (!o) return "";
  const shut = () => { ui.search = null; draw(); }, q = o.q.trim().toLowerCase(), res = [];
  if (Date.now() - cache.at > 4000 || cache.code !== sp.code) cache = { at: Date.now(), code: sp.code, l: list(sp.pages).map((p) => ({ p, t: plain(jsonOf(p.id)) })) };
  const push = (i, n, d, f) => res.push({ i, n, d, f });
  for (const k in VIEWS) if (q && VIEWS[k][1].toLowerCase().includes(q)) push(VIEWS[k][2], VIEWS[k][1], "Go there", () => go(k));
  for (const c of list(sp.cast)) { const m = q && matches(c, q); if (m) { push("user", c.name || "No name", str(c.role) || "Character", () => go("cast", { char: c.id, look: "" })); m.hit.forEach((l) => push("user", `${str(l.alias) || c.name}, in ${realityName(l)}`, str(l.look) || str(l.role) || "A reality of this character", () => go("cast", { char: c.id, look: l.id }))); } }
  if (q) for (const r of realities()) if (r.toLowerCase().includes(q)) push("users-three", `Everyone in ${r}`, "Characters of this reality", () => go("cast", { char: "", real: r }));
  for (const w of list(sp.world)) if (q && Object.values(w).filter((v) => typeof v === "string").join(" ").toLowerCase().includes(q)) push("globe-hemisphere-west", w.name || "No name", w.kind, () => go("world", { world: w.id }));
  for (const t of list(sp.times)) if (q && `${str(t.title)} ${str(t.when)} ${text(t.id, "notes")}`.toLowerCase().includes(q)) push("path", str(t.title) || "No name", [str(t.when), "Timeline"].filter(Boolean).join(" · "), () => openEvent(t.id));
  if (q) for (const p of list(sp.pages)) { const s = p.kind === "notes" ? "" : sumOf(p.id); if (s.toLowerCase().includes(q)) push("kanban", p.title || "Untitled", `Plot card · ${s.slice(0, 90)}`, () => { pickProject(p.proj); go("plot"); openCard(p.id); }); }
  for (const l of list(sp.lines)) if (q && str(l.name).toLowerCase().includes(q)) push("kanban", l.name, "Storyline", () => { pickProject(l.proj); S.plot = "lines"; go("plot"); });
  for (const { p, t } of cache.l) { const at = q ? t.toLowerCase().indexOf(q) : -1; if (q ? at >= 0 || str(p.title).toLowerCase().includes(q) : true) push("pencil-line", p.title || "Untitled", at >= 0 ? `…${t.slice(Math.max(0, at - 40), at + 80).replace(/\n/g, " ")}…` : get(sp.projects, p.proj)?.title || "", () => { pickProject(p.proj); pickPage(p.id); go("write"); }); }
  if (q) for (const m of list(sp.media)) if (isPic(m) && `${m.cap} ${m.section}`.toLowerCase().includes(q)) push("image", m.cap || m.section, "Photo", () => { ui.shot = m.id; });
  if (q.length > 1) for (const w of terms(q).slice(0, 6)) push("book-bookmark", w.t, "In the glossary", () => openTerm(w.t));
  const l = res.slice(0, 40), i = Math.min(o.i || 0, l.length - 1), run = (r) => { shut(); r?.f(); draw(); };
  return html`<div class="veil high" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg search-box" role="dialog" aria-modal="true" aria-label="Search everything"><input type="search" class="first" aria-label="Search everything" placeholder="Characters, places, text, realities" .value=${live(o.q)} @input=${(e) => { ui.search = { q: e.target.value, i: 0 }; draw(); }} @keydown=${(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); o.i = Math.max(0, Math.min(l.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))); draw(); } if (e.key === "Enter") { e.preventDefault(); run(l[i]); } }} /><ul>${l.map((r, k) => html`<li><button type="button" class=${k === i ? "on" : ""} @click=${() => run(r)}>${icon(r.i)}<span><strong>${r.n}</strong><small>${r.d}</small></span></button></li>`)}</ul>${l.length ? "" : html`<p>No results for “${o.q}”.</p>`}</div></div>`;
};
const bell = () => { const b = ui.bell; return b ? html`<div class="bell" role="alert" style=${"--c:" + b.c}><div>${icon("bell-ringing")}<p><strong>${b.turn ? "Your turn to write" : `${b.who} nudged you`}</strong>${b.about ? html`<span>${b.about}</span>` : ""}${b.t ? html`<span>“${b.t}”</span>` : html`<span>${b.turn ? `${b.who} is done for now.` : "They want your attention."}</span>`}</p><button type="button" class="b" @click=${() => { const t = b.turn; ui.bell = null; if (b.page) jump(b.page); else if (t && ui.view !== "write") go("write"); draw(); }}>${b.page ? "Open it" : b.turn ? "Let's write" : "I'm here"}</button></div></div>` : ""; };
/* a newer version of the app. The card itself is the button */
const fresh = () => { if (!offered()) return ""; const get = U.state === "get", bad = U.state === "bad"; return html`<div class="fresh-app" role="status"><button type="button" class="go" ?disabled=${get} @click=${U.shell ? installer : update}>${icon("arrows-clockwise")}<span><strong>${bad ? "The update didn't work" : get ? `Getting version ${U.version}, ${U.got}%` : `Version ${U.shell || U.version} is here`}</strong><small>${bad ? U.why : U.shell ? "You need the new installer for this update. Click to download it." : get ? "It opens by itself." : `${phone() ? "Tap" : "Click"} to update. It takes a few seconds and won't affect your stories.`}</small></span></button>${get ? "" : ib("x", "Later", later)}</div>`; };
const hello = () => { const join = pending; return html`<div class="hello-page"><form class="dlg" @submit=${async (e) => { e.preventDefault(); const n = e.target.elements.nick.value.trim(); const j = e.target.elements.join; if (!n) return; if (j?.value.trim()) { const c = codeOf(j.value); if (!c) { j.setCustomValidity("That doesn't look like an invitation. Paste the whole link or code."); j.reportValidity(); return; } pending = c; } S.nick = n; save(); await begin(); }}><h1>${NAME}</h1><p>${join ? "You've been invited to write together." : "Write on your own or with a partner. Everything is saved on your own devices."}</p><label class="f"><span>Your nickname</span><input name="nick" class="first" maxlength="30" autocomplete="nickname" placeholder="Nickname" required .value=${S.nick} /></label><div class="f"><span>Your color</span><div class="swatches">${COLORS.map((c) => html`<button type="button" style=${"background:" + c} aria-label=${"Color " + c} aria-pressed=${String(c === S.color)} @click=${() => { S.color = c; S.ownColor = true; save(); paint(); }}></button>`)}</div></div>${!join && ui.asked ? html`<label class="f"><span>Invitation link or code</span><input name="join" autocomplete="off" @input=${(e) => e.target.setCustomValidity("")} /></label>` : ""}<button class="b main big">${join || ui.asked ? "Join" : "Start writing"}</button>${join ? "" : btn(ui.asked ? "I don't have an invitation" : "Join with a link", () => { ui.asked = !ui.asked; paint(); document.querySelector("[name=join]")?.focus(); }, { k: "quiet", i: ui.asked ? "" : "link" })}</form></div>`; };

/* from a notification: which space and section it was about */
const wanted = () => { const m = /#to=(\w+)\.(\w+)$/.exec(location.hash); if (m) { history.replaceState(history.state, "", location.pathname); jump(m[2], m[1]); } };
navigator.serviceWorker?.addEventListener?.("message", (e) => { const m = /^(\w+)\.(\w+)$/.exec(e.data?.go || ""); if (m && ready) { ui.bell = null; jump(m[2], m[1]); } });
let pending = /join=([a-z0-9]{14})/.exec(location.hash)?.[1] || "", ready = false, focusOn = "";
const root = document.querySelector("#app");
function paint() {
  if (!ready) return void render(hello(), root);
  if (learnNames()) repaint();
  track();
  const [view] = VIEWS[ui.view] || VIEWS.desk, wr = ui.view === "write", foc = (wr && S.focus) || (ui.view === "watch" && ui.cinema), showSide = phone() ? ui.sheet : sideOn() && !foc && ui.view !== "settings" && ui.view !== "ties";
  document.body.className = [document.body.classList.contains("video") && "video", foc && "focus", showSide && "with-side", P.t && "with-dock"].filter(Boolean).join(" ");
  render(html`<div class="app">${top()}<nav class=${"rail" + (slim() ? " slim" : "")} aria-label="Main">${GROUPED.map(([n, l]) => html`<ul aria-label=${n || "More"}>${n ? html`<li class="rail-h" aria-hidden="true">${n}</li>` : ""}${l.map(nav)}${n ? "" : html`<li><button type="button" class="fold" title=${slim() ? "Show the names" : "Only show the icons"} @click=${() => { S.slim = !slim(); save(); draw(); }}>${icon(slim() ? "caret-line-right" : "caret-line-left")}<span>${slim() ? "Show the names" : "Icons only"}</span></button></li>`}</ul>`)}</nav><main id="main" class=${ui.view}>${view()}</main>${showSide ? side() : ""}${dock()}
    <nav class=${"tabs-bottom" + (inBar().includes("ties") ? " long" : "")} aria-label="Main"><ul>${inBar().map(nav)}<li><button type="button" aria-expanded=${String(!!ui.more)} aria-current=${inBar().includes(ui.view) ? nothing : "true"} @click=${() => { ui.more = !ui.more; draw(); }}>${icon("dots-three")}<span>More</span></button></li></ul>${ui.more ? html`<ul class="more-list">${GROUPED.map(([n, l]) => { const m = l.filter((k) => notInBar().includes(k)); return m.length ? html`${n ? html`<li class="more-h" aria-hidden="true">${n}</li>` : ""}${m.map(nav)}` : ""; })}<li class="own-bar"><button type="button" @click=${() => { ui.more = false; ui.bar = true; draw(); }}>${icon("sliders-horizontal")}<span>Change this bar</span></button></li></ul>` : ""}</nav></div>
    ${reader()}${exporting()}${layoutBox()}${versionBox()}${photoPicker()}${projectBox()}${momentBox()}${cardBox()}${lineBox()}${outlineBox()}${giveBox()}${loadBox()}${joinBox()}${invite()}${lightbox()}${search()}${addBox()}${coverBox()}${toneBox()}${keyBox()}${binBox()}${swapBox()}${barBox()}${remarkBox()}${remarkTip()}${dialog()}${bell()}${chosenMenu()}${fresh()}<div class="toast" role="status">${ui.note}${ui.note && ui.act ? html`<button type="button" @click=${() => { const [, f] = ui.act; ui.note = ""; ui.act = null; f(); draw(); }}>${ui.act[0]}</button>` : ""}</div>`, root);
  settle(); place(); perch();
  /* a dialog that just opened gets the focus, and gives it back */
  const d = [...root.querySelectorAll("[role=dialog]")].at(-1), k = d ? d.getAttribute("aria-label") : "";
  if (k !== focusOn) { if (!focusOn && k) before = document.activeElement; focusOn = k; if (d) { const f = d.querySelector(".first") || d.querySelector("input,button"); f?.focus(); f?.select?.(); } else before?.isConnected && before.focus?.({ preventScroll: true }); }
}
let before = null;
onDraw(paint);
onSpace({
  open() { sweep(); start(); watch(); tellMe(); listen(); hearRemarks(); listenReacts(); sp.notes.observeDeep(() => paintTalk()); sp.people.observeDeep(() => { tellApart(); if (S.who) repaint(); }); sp.given.observe(news); },
  close() { close(); if (sp) { index(); save(); leaveSpace(); stop(); } },
});
async function begin() {
  if (!S.spaces.length) await newSpace("My own desk");
  if (pending) { const c = pending; pending = ""; history.replaceState(null, "", location.pathname); await joinSpace(c); await look(); if (!sp.projects.size) toast(mail.on ? "You're in. The stories are on their way." : "You're in. The stories will show up once someone else from this space is online."); ui.view = "desk"; }
  else if (!sp) await openSpace(S.spaces.some((s) => s.code === S.cur) ? S.cur : S.spaces[0].code);
  ready = true; setTimeout(warmGlossary, 4000); look(); tellMe(); tell(); draw(); wanted();
}
/* away: the app isn't in view, or nobody has touched it for two minutes. Then messages also go to the phone */
let lastSeen = "", touched = Date.now();
for (const k of ["pointerdown", "keydown", "wheel", "touchmove", "pointermove"]) addEventListener(k, () => { touched = Date.now(); }, { capture: true, passive: true });
const present = () => { if (!ready) return; const away = document.hidden || Date.now() - touched > 120000, k = ui.view + ui.page + away; if (k !== lastSeen) { lastSeen = k; tell({ away }); } visit(away); };
setInterval(present, 400); document.addEventListener("visibilitychange", () => { if (!document.hidden) touched = Date.now(); present(); });
setInterval(() => ready && draw(), 30000);
addEventListener("hashchange", () => { if (ready) wanted(); const c = /join=([a-z0-9]{14})/.exec(location.hash)?.[1]; if (c) { pending = c; if (S.nick) begin(); else paint(); } });
addEventListener("resize", () => ready && draw());
document.addEventListener("fullscreenchange", draw);
addEventListener("keydown", (e) => {
  if (!ready) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); ui.search = ui.search ? null : { q: "" }; draw(); }
  if (mod && e.key.toLowerCase() === "f" && ui.view === "write" && !document.querySelector("[role=dialog]")) { e.preventDefault(); openHunt(); }
  if (mod && e.key.toLowerCase() === "h" && ui.view === "write" && !document.querySelector("[role=dialog]")) { e.preventDefault(); openSwap(ui.hunt?.q); }
  if (mod && e.key === "\\") { e.preventDefault(); flipSide(); }
  if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); toast("Everything is saved while you type."); }
  if (e.key === "Escape") { if (shutOne()) e.preventDefault(); else if (ui.cinema) ui.cinema = false; else if (S.focus) { S.focus = false; save(); } draw(); }
  if (e.key === "Tab") { const d = [...document.querySelectorAll("[role=dialog]")].at(-1); if (d) { const f = [...d.querySelectorAll("a,button,input,select,textarea")].filter((x) => !x.disabled && x.offsetParent), a = f[0], z = f.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } }
});
addEventListener("pointerdown", (e) => { if (ui.pop && !e.target.closest?.(".pop,.pop-at,.ribbon")) { ui.pop = ""; draw(); } if (ui.more && !e.target.closest?.(".tabs-bottom")) { ui.more = false; draw(); } }, true);
/* a photo dropped or pasted where nothing waits for it goes to the photos, and never replaces the app */
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => { if (!e.defaultPrevented) e.preventDefault(); });
addEventListener("paste", (e) => { if (!ready || e.defaultPrevented || e.target.closest?.(".ink")) return; const f = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith("image/")); if (!f.length) return; e.preventDefault(); const about = ui.view === "cast" && ui.char ? { owner: ui.char, proj: get(sp.looks, ui.look)?.proj || "", section: "Portraits" } : ui.view === "world" && ui.world ? { owner: ui.world, section: "Pictures" } : { owner: "board", proj: ui.proj, section: "Mood board" }; addFiles(f, about).then(() => toast("The photo is in.")); });
document.querySelector("#video-watch").onclick = () => { go("watch"); ui.sheet = false; };
const pop = document.querySelector("#video-out"); pop.onclick = popOut; pop.hidden = !canPop();
wear(S.theme); onOther(() => wear(S.theme));
/* asks the browser not to clear the stories when space gets short. Firefox would put up a question, so there it stays a button in the settings */
if (S.nick && !/firefox/i.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {});
if (S.nick) begin().then(alive); else { paint(); alive(); }
beginUpdates(); beginCopies();
if (import.meta.env.MODE !== "single" && "serviceWorker" in navigator && import.meta.env.PROD && isSecureContext) navigator.serviceWorker.register("./sw.js").catch(() => {});
