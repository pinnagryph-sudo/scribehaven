import { openLayout } from "./layout.js";
import { openBin } from "./bin.js";
import { undoGone } from "../trash.js";
import { toneCard } from "./tone.js";
import { promptText, empty, live, html, icon, btn, ib, num, plural, face, when, files, menu, field, pick, sure, seg } from "../ui.js";
import { loses, S, sp, ui, info, save, draw, go, ask, add, addPage, list, get, pagesOf, pickProject, pickPage, words, drop, today, newSpace, openSpace, put, str, toast, index } from "../store.js";
import { people, link, connect } from "../sync.js";
import { urlOf, addFiles } from "../media.js";
import { daily, say, genreList, genreName, ready } from "../content/prompts.js";
import { importFiles, startJoin } from "./gather.js";
import { sinceCard } from "./talk.js";
import { newsAfter } from "../content/whats-new.js";
import { backup } from "../bring.js";
import { C, outside, canPick, allowFolder, chooseFolder } from "../copies.js";
import { whose } from "../people.js";
import { soundPick } from "./write.js";
import { bookFace, openCover } from "./cover.js";
import { bookcase, pulledBox } from "./shelf.js";
import { newChar } from "./cast.js";
import { coverOf } from "../covers.js";
import { pour } from "../editor.js";
import { app, setSite, mail, round } from "../mailbox.js";
import { couldInstall, canInstall, install, howTo } from "../phone.js";
import { offer, isPrivate, isGiven, givenList } from "./give.js";

export const newProject = () => ask({ title: "A new project", line: "You can rename it later.", input: "", ph: "Its title", ok: "Create it", done: (t) => { const id = add(sp.projects, { title: t.trim() || "Untitled project", genre: "", about: "" }); addPage(id, "Chapter one"); pickProject(id); go("write", { page: ui.page }); } });
const quote = (g, l) => pour(g, { type: "doc", content: [{ type: "blockquote", content: l.map((x) => ({ type: "paragraph", content: [{ type: "text", text: x }] })) }, { type: "paragraph" }] });
export const useSpark = (t, genre = "") => { const id = add(sp.projects, { title: "From a prompt", genre, about: t.split("\n")[0] }), g = addPage(id, "First try"); quote(g, t.split("\n")); pickProject(id); pickPage(g); go("write"); };
const streak = () => { let n = 0; const d = new Date(); if (!S.days[today(d)]) d.setDate(d.getDate() - 1); while (S.days[today(d)] > 0) { n++; d.setDate(d.getDate() - 1); } return n; };
export const makeSpace = (open) => ask({ title: open ? "A space for writing together" : "A space only for you", line: open ? "The people you invite can see everything in it, including photos and chat." : "Only you can see it. You can share it later if you want.", input: "", ph: "Its name", ok: "Create it", done: async (n) => { await newSpace(n.trim() || (open ? "Our space" : "My own desk"), open); go("desk"); } });
export const share = async () => { const i = info(); if (!i.open) { ask({ title: `Open “${i.name}” to others?`, line: "Anyone with the link can read and change everything in this space, and they'll have their own copy of it. If you only want to share one story or character, use “Share a copy” instead.", ok: "Open it", done: () => { i.open = true; save(); connect(); round(); ui.invite = true; draw(); } }); } else { ui.invite = true; draw(); } };
/* the invitation out of a link or a bare code. In the Windows app the link also says where the mailbox is */
export const codeOf = (x) => { x = x.trim(); const c = /([a-z0-9]{14})\s*$/.exec(x)?.[1] || ""; if (c && x.includes("#join=") && (app || !/^http/.test(location.protocol))) setSite(x); return c; };

const more = (p) => [["Details", () => { ui.edit = p.id; }], ["Cover", () => openCover(p.id)], ["Book layout", () => openLayout(p.id)], ["Download", () => { pickProject(p.id); ui.exp = {}; }], isPrivate() && ["Share a copy", () => offer("story", p.id)], sp.projects.size > 1 && ["Join with other projects", () => startJoin(p.id)], ["Copy to another space", () => offer("story", p.id, true)], ["Delete", () => sure(`Delete “${p.title}”?`, "The project and its sections move to Recently deleted, where any of you can restore them for 30 days. Characters and world entries aren't deleted.", "Delete it", () => { drop("projects", p.id); if (ui.proj === p.id) { ui.proj = ui.page = ""; } undoGone("projects", p.id); }), true]];
/* ---- every project, from every space ---- */
const SORTS = { opened: ["Opened last", (a, b) => (S.opened?.[b.id] || 0) - (S.opened?.[a.id] || 0) || b.edited - a.edited], edited: ["Changed last", (a, b) => b.edited - a.edited], name: ["Name", (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" })], made: ["Newest", (a, b) => b.made - a.made], long: ["Longest", (a, b) => b.words - a.words], goal: ["Closest to its goal", (a, b) => (b.goal ? b.words / b.goal : -1) - (a.goal ? a.words / a.goal : -1)] };
export const library = () => {
  index();
  const q = (ui.find || "").toLowerCase(), sort = SORTS[S.sort] ? S.sort : "opened", all = S.spaces.flatMap((s) => (S.index?.[s.code] || []).map((p) => ({ ...p, s }))), genres = [...new Set(all.map((p) => p.genre).filter(Boolean))].sort();
  const l = all.filter((p) => (!q || `${p.title} ${p.genre} ${p.s.name}`.toLowerCase().includes(q)) && (!ui.genre || p.genre === ui.genre) && (!ui.in || (ui.in === "solo" ? !p.s.open : ui.in === "open" ? p.s.open : p.s.code === ui.in))).sort(SORTS[sort][1]);
  if (S.flip) l.reverse();
  const open = async (p) => { if (p.s.code !== sp.code) await openSpace(p.s.code); pickProject(p.id); pickPage(ui.page); go("write"); };
  return html`<div class="page"><header class="hello"><div class="lib-top"><div><h1>Library</h1><p>All your projects from every space.</p></div>${seg("How to show them", S.shelf ? "shelf" : "list", [["shelf", "Bookshelf"], ["list", "List"]], (v) => { S.shelf = v === "shelf"; save(); draw(); })}</div><div class="row">${sp.projects.size > 1 ? btn("Join projects", () => startJoin(), { i: "arrows-merge" }) : ""}${btn("Import files", () => importFiles(), { i: "upload-simple" })}${btn("Recently deleted", openBin, { i: "trash" })}${btn("New project", newProject, { k: "main", i: "plus" })}</div></header>
    <div class="row search"><input type="search" aria-label="Search projects" placeholder="Search titles, genres and spaces" .value=${live(ui.find || "")} @input=${(e) => { ui.find = e.target.value; draw(); }} />${pick("Sort by", sort, Object.entries(SORTS).map(([k, [n]]) => [k, n]), (v) => { S.sort = v; S.flip = false; save(); draw(); }, { quiet: true })}${ib(S.flip ? "arrow-up" : "arrow-down", "Reverse order", () => { S.flip = !S.flip; save(); draw(); })}
      ${pick("Which spaces", ui.in || "", [["", "Every space"], ["solo", "Only mine"], ["open", "Shared"], ...S.spaces.map((s) => [s.code, s.name])], (v) => { ui.in = v; draw(); }, { quiet: true })}${genres.length ? pick("Genre", ui.genre || "", [["", "Every genre"], ...genres.map((g) => [g, g])], (v) => { ui.genre = v; draw(); }, { quiet: true }) : ""}</div>
    ${S.shelf ? html`${bookcase(l, newProject)}${pulledBox(all, more)}` : html`<ul class="rows library">${l.map((p) => html`<li><button type="button" class="line" @click=${() => open(p)}><span class="mini" style=${coverOf(p.s.code === sp.code ? p : { id: p.id, genre: p.genre, art: p.cover ? "" : p.art }).style}></span><span><strong>${p.title || "Untitled"}</strong><small>${icon(p.s.open ? "users-three" : "lock-simple")}${[p.s.name, p.genre].filter(Boolean).join(" · ")}</small></span></button>
      <div class="nums"><span>${plural(p.words, "word")}</span><small>${p.done ? `${p.done} of ${plural(p.n, "section")} done` : plural(p.n, "section")}</small>${p.goal ? html`<div class="meter" role="img" aria-label=${`${num(p.words)} of ${num(p.goal)} words`}><i style=${`width:${Math.min(100, (p.words / p.goal) * 100)}%`}></i></div>` : ""}</div>
      <div class="nums"><span>${when(p.edited)}</span><small>changed</small></div>${p.s.code === sp.code ? menu("lib" + p.id, "More about " + p.title, more(p)) : html`<span class="ib"></span>`}</li>`)}</ul>`}${l.length ? "" : html`<p>No matching projects. Check the space filter too.</p>`}${givenList(card)}</div>`;
};
const card = (p, by) => {
  const n = words(p.id), goal = +p.goal || 0;
  return html`<li class="book">${bookFace(p, () => { pickProject(p.id); go("write", { page: ui.page, proj: p.id }); })}
    <div class="row"><strong>${p.title || "Untitled"}</strong>${menu("bk" + p.id, "More about " + p.title, more(p))}</div>
    <small>${[by?.n && `from ${str(by.n)}`, p.genre, plural(pagesOf(p.id).length, "section"), plural(n, "word")].filter(Boolean).join(" · ")}</small>${goal ? html`<div class="meter" role="img" aria-label=${`${num(n)} of ${num(goal)} words`}><i style=${`width:${Math.min(100, (n / goal) * 100)}%`}></i></div>` : ""}</li>`;
};
export const projectBox = () => {
  const p = get(sp.projects, ui.edit); if (!p) return "";
  const shut = () => { ui.edit = ""; draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg" role="dialog" aria-modal="true" aria-label="Project"><header><h2>Project</h2>${ib("x", "Close", shut)}</header><div class="with-cover">${bookFace(p, () => openCover(p.id), "Change the cover")}<div>${field(sp.projects, p.id, "title", "Title")}${btn(p.cover || p.art ? "Change the cover" : "Choose a cover", () => openCover(p.id), { i: "image", k: "quiet" })}</div></div>${field(sp.projects, p.id, "author", "By", { ph: "The names on the cover" })}${field(sp.projects, p.id, "about", "What it's about")}${pick("Genre", p.genre || "", [["", "None"], ...genreList(p.genre).map((g) => [g, g])], (v) => put(sp.projects, p.id, { genre: v }))}${info().open ? soundPick("Nudge sound of this story", p.sound || "", "Each person's own nudge sound", (v) => put(sp.projects, p.id, { sound: v })) : ""}<label class="f"><span>Word goal</span><input type="number" min="0" step="1000" .value=${String(p.goal || "")} @change=${(e) => put(sp.projects, p.id, { goal: +e.target.value || 0 })} /></label><div class="row end">${btn("Done", shut, { k: "main" })}</div></div></div>`;
};
/* a copy outside the app, now and then. Only for a space that has something to lose, and only when something changed since the last one */
const DAY = 864e5, MUCH = 500;
const safeCard = () => {
  if (C.folder && C.why) return html`<div class="put-home">${icon("floppy-disk")}<div><strong>Your backups are paused</strong><p>${C.why === "ask" ? `Your browser wants your permission before Scribehaven can save in “${C.folder}” again.` : `Scribehaven couldn't save in “${C.folder}”.`}</p></div>${C.why === "ask" ? btn("Allow it", allowFolder, { k: "main", i: "check" }) : btn("Choose another folder", chooseFolder, { k: "main", i: "folder-open" })}</div>`;
  if (outside() && !C.why) return "";
  const often = S.remind ?? 14, was = S.backed?.[sp.code] || 0, last = Math.max(was, S.laterCopy?.[sp.code] || 0), l = list(sp.projects); if (!often || Date.now() - last < often * DAY) return "";
  if (l.reduce((n, p) => n + words(p.id), 0) < MUCH || (was && !l.some((p) => (p.edited || p.order || 0) > was))) return "";
  return html`<div class="put-home">${icon("floppy-disk")}<div><strong>Save a copy of “${info().name}”</strong><p>${was ? `Your last backup is from ${when(was)}.` : "You haven't made a backup yet."} Your stories live on your devices, so keep a copy somewhere else too.</p></div>${canPick ? btn("Save them automatically", chooseFolder, { i: "folder-open" }) : ""}${btn("Download a backup", async () => { await backup(); toast("It's in your downloads."); draw(); }, { k: "main", i: "download-simple" })}${ib("x", "Remind me later", () => { S.laterCopy = { ...S.laterCopy, [sp.code]: Date.now() }; save(); draw(); })}</div>`;
};
/* for somebody who is new here. It goes away by itself once all of it is done or the first pages are written */
const firstSteps = () => {
  if (S.steps === "gone") return "";
  const p = get(sp.projects, ui.proj) || list(sp.projects)[0]; if (!p || Object.values(S.days).reduce((n, x) => n + (+x || 0), 0) >= MUCH) return "";
  const l = [["Name your project", str(p.title) !== "Untitled project", () => { ui.edit = p.id; draw(); }], ["Write your first lines", list(sp.projects).some((x) => words(x.id) > 0), () => go("write")], ["Add a character", !!sp.cast.size, () => newChar()], ["Pick a theme you like", S.theme !== "Lilac", () => go("settings", { set: "look" })], ["Invite someone to write with", S.spaces.some((s) => s.open), share]], n = l.filter((x) => x[1]).length;
  if (n === l.length) return "";
  return html`<section class="first"><div class="row"><h2>First steps</h2><small>${n} of ${l.length} done</small><span class="gap"></span>${ib("x", "Hide the first steps", () => { S.steps = "gone"; save(); draw(); })}</div><ul>${l.map(([t, ok, f]) => html`<li class=${ok ? "ok" : ""}><button type="button" class="line" ?disabled=${ok} @click=${f}><span class="tick-o">${ok ? icon("check") : ""}</span><span>${t}</span>${ok ? html`<span class="sr">Done</span>` : ""}</button></li>`)}</ul></section>`;
};
/* after an update, until someone has read it */
export const newsList = (l) => l.map(([v, t]) => html`<h3>Version ${v}</h3><ul class="dots">${t.map((x) => html`<li>${x}</li>`)}</ul>`);
const newsCard = () => { const l = newsAfter(S.newsFrom); return l.length ? html`<section class="since whats"><div class="row"><h2>What's new</h2><span class="gap"></span>${btn("Got it", () => { S.newsFrom = ""; save(); draw(); }, { i: "check", k: "quiet" })}</div>${newsList(l.slice(0, 2))}</section>` : ""; };
export const desk = () => {
  const l = list(sp.projects).filter((p) => !isGiven(p)), blank = !words(ui.proj), last = get(sp.pages, ui.page), t = S.days[today()] || 0, d = ready() && daily(today()), i = info(), here = people(), w = whose(), solo = S.spaces.filter((s) => !s.open), open = S.spaces.filter((s) => s.open);
  const space = (s) => html`<li><button type="button" class=${"space" + (s.code === sp.code ? " on" : "")} aria-current=${s.code === sp.code ? "true" : "false"} @click=${async () => { if (s.code !== sp.code) await openSpace(s.code); draw(); }}>${icon(s.open ? "users-three" : "lock-simple")}<span>${s.name}</span></button></li>`;
  return html`<div class="page desk">
    ${loses.now ? html`<p class="loses" role="alert"><strong>Nothing you write here will be saved.</strong> This window isn't able to save your work. Open the file in Chrome or use the website instead.</p>` : ""}
    ${!safeCard() && couldInstall() && !S.noInstall ? html`<div class="put-home">${icon("download-simple")}<div><strong>Install Scribehaven on this phone</strong><p>You'll get an icon on your home screen, and the app will open full screen and work offline.</p></div>${btn(canInstall() ? "Install" : "Show me how", () => (canInstall() ? install() : ask({ title: "Install Scribehaven", line: howTo(), ok: "OK", done: () => {} })), { k: "main" })}${ib("x", "Don't show this again", () => { S.noInstall = true; save(); draw(); })}</div>` : ""}
    ${/* one card at a time, and the backup comes first */ safeCard() || (couldInstall() && !S.noInstall ? "" : toneCard())}
    <header class="hello"><div><h1>${i.name}</h1><p>Hi ${S.nick}. ${i.open ? (here.length ? `${here.map((p) => p.nick).join(", ")} ${here.length > 1 ? "are" : "is"} here with you.` : (!mail.on && link.why) || "This space is shared. Nobody else is online right now.") : loses.now ? "Private." : "This space is private and only saved on this device."}${w && here.length ? ` It's ${w.pid === S.pid ? "your" : w.nick + "'s"} turn.` : ""}</p></div>
      <div class="row">${last ? btn(blank ? "Start writing" : `Keep writing “${last.title || "Untitled"}”`, () => go("write"), { k: "main", i: "pencil-line" }) : ""}${btn(i.open ? "Invite someone" : "Write with someone", share, { i: "user-plus" })}</div></header>
    ${firstSteps()}${newsCard()}${sinceCard()}
    <section><div class="row"><h2>Projects</h2><span class="gap"></span>${btn("See all", () => go("library"), { k: "quiet" })}${btn("Import files", () => importFiles(), { i: "upload-simple", k: "quiet wide" })}${btn("New project", newProject, { i: "plus", k: "quiet" })}</div>${l.length ? html`<ul class="shelf">${l.map((p) => card(p))}</ul>` : sp.projects.size ? html`<p>Everything before this is in the next section.</p>` : empty("No projects yet", "A project holds your chapters, scenes and notes.", btn("New project", newProject, { k: "main", i: "plus" }), "book")}</section>${givenList(card)}
    <div class="two"><section class="today"><h2>Today</h2><p class="big">${num(t)} <small>of ${num(S.goal)} words</small></p><div class="meter"><i style=${`width:${Math.min(100, (t / S.goal) * 100)}%`}></i></div><p>${streak() > 1 ? `You've written ${streak()} days in a row.` : t ? "A good start." : "Nothing written today yet."}</p></section>
    <section class="spark"><h2>Today's prompt</h2>${promptText(d ? say(d) : "One moment…")}<div class="row">${btn("Write it", () => useSpark(say(d), genreName(d.genre)), { k: "main", off: !d })}${btn("More prompts", () => go("prompts"), { k: "quiet" })}</div></section></div>
    <section><h2>Your spaces</h2><p>Each space has its own projects, characters, world, photos and chat.</p><div class="two"><div><h3>Only you</h3><ul class="spaces">${solo.map(space)}</ul>${btn("New solo space", () => makeSpace(false), { i: "plus", k: "quiet" })}</div><div><h3>With others</h3><ul class="spaces">${open.map(space)}</ul><div class="row">${btn("New shared space", () => makeSpace(true), { i: "plus", k: "quiet" })}${btn("Join with a link", () => ask({ title: "Join a space", line: "Paste the invitation link or code.", input: "", ok: "Join", done: (x) => { const c = codeOf(x); if (c) import("../store.js").then((m) => m.joinSpace(c)); else toast("That doesn't look like an invitation. Copy the whole link."); } }), { i: "link", k: "quiet" })}</div></div></div></section>
  </div>`;
};
