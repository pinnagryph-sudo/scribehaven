import { undoGone } from "../trash.js";
import { html, icon, btn, ib, live, repeat, nothing, pick, menu, plural, num, shots, sure, files, classMap } from "../ui.js";
import { ref } from "lit-html/directives/ref.js";
import { keyed } from "lit-html/directives/keyed.js";
import { S, sp, ui, save, draw, get, put, list, pagesOf, addPage, movePage, placePages, pickPage, pickProject, drop, words, ask, today, str, okColor, toast } from "../store.js";
import { phone } from "../phone.js";
import { newsBar } from "./talk.js";
import { goTo, toEnd, toStart } from "../where.js";
import { huntBar, openHunt, shutHunt } from "./hunt.js";
import { openCheck, shutCheck, checkBar, checking } from "./check.js";
import { mates, myTurn, soundOf } from "../people.js";
import { SOUNDS, GROUPS, ring } from "../sounds.js";
import { storyPara, pageVars, fit, LINES, LINE, FIRST } from "../para.js";
import { paraNow, setPara as setP, even, NOSPACE, ed, mount, close, cmd, repaint, putPhoto, version, restore, nextChapter, jsonOf } from "../editor.js";
import { people } from "../sync.js";
import { isPic, urlOf, addFiles } from "../media.js";
import { FONTS, fontCss } from "../fonts.js";
import { colors, readable, contrast } from "../themes.js";
import { whose, others, nudge, folk } from "../people.js";
import { newProject } from "./desk.js";
import { drawing, empty } from "../ui.js";
import { R, flip, hush, fromHere, again, voices, canSpeak } from "../aloud.js";
import { importFiles } from "./gather.js";
import { sendPage } from "../join.js";
import { toHtml } from "../files.js";
import { offer, isPrivate } from "./give.js";
import { unsafeHTML as raw } from "lit-html/directives/unsafe-html.js";

export const STATES = { idea: "Idea", draft: "Draft", revise: "Revising", done: "Done" };
const SIZES = [12, 14, 16, 18, 20, 24, 30, 38, 48];
const INKS = ["#1c1c1c", "#6b6b6b", "#a61e4d", "#c92a2a", "#c2410c", "#8a6100", "#2b8a3e", "#0b7285", "#1864ab", "#5f3dc4", "#9c36b5", "#ffffff"];
const MARKS = ["#fff3a3", "#ffd6a5", "#ffc9de", "#d8c4ff", "#bfe3ff", "#c3f2c9", "#e3e3e3"];
const at = (n, a) => ed?.isActive(n, a);
const pop = (n) => () => { ui.pop = ui.pop === n ? "" : n; draw(); };
const hold = (e) => e.preventDefault();

/* like in Docs: lines, space before and after, and indents of the paragraphs that are chosen */
/* what is being typed stays, even when the page is drawn again because the other person writes */
let typing = null;
const pt = (label, v, ph, fn, [min, max, step] = [0, 200, 1]) => html`<label class="f"><span>${label}</span><input type="number" min=${min} max=${max} step=${step} inputmode="decimal" placeholder=${ph} .value=${live(typing?.label === label ? typing.v : v === null ? "" : String(v))} @input=${(e) => { typing = { label, v: e.target.value }; }} @change=${(e) => { typing = null; fn(e.target.value === "" ? null : +e.target.value); }} @blur=${() => { if (typing) { typing = null; draw(); } }} /></label>`;
const spacing = () => {
  const l = pageLook(), a = paraNow(), story = +(l.line / LINE).toFixed(2), lh = a.lh ?? story, setPara = (o) => { typing = null; setP(o); }, set = (k) => (v) => setPara({ [k]: fit(k, v) }), mine = Object.keys(NOSPACE).some((k) => a[k] !== null);
  const flip = (k, n) => { const now = a[k] ?? l[k]; return html`<button type="button" class="b" @mousedown=${hold} @click=${() => setPara({ [k]: now > 0 ? 0 : 10 })}>${icon(now > 0 ? "minus" : "plus")}${now > 0 ? "Remove" : "Add"} space ${n} paragraph</button>`; };
  return html`<div class="pop gaps" role="group" aria-label="Line and paragraph spacing"><h5>Space between lines</h5>
    <div class="seg">${LINES.map(([v, n]) => html`<button type="button" aria-pressed=${String(Math.abs(lh - v) < 0.02)} @mousedown=${hold} @click=${() => setPara({ lh: +v })}>${n}</button>`)}</div>
    ${flip("before", "before")}${flip("after", "after")}
    <div class="two-f">${pt("Before (points)", a.before, String(l.before), set("before"))}${pt("After (points)", a.after, String(l.after), set("after"))}
    ${pt("Lines, exactly", a.lh, String(story), set("lh"), [0.8, 5, 0.05])}
    ${pick("First line", a.first === null ? "" : String(a.first), [["", "Like the story"], ...FIRST, ...(a.first === null || FIRST.some(([v]) => +v === a.first) ? [] : [[String(a.first), String(a.first)]])], (v) => set("first")(v))}</div>
    <div class="row">${ib("text-outdent", "Move the paragraph out", () => setPara({ left: Math.max(0, (a.left || 0) - 1) || null }), { hold: true, off: !a.left })}${ib("text-indent", "Move the paragraph in", () => setPara({ left: fit("left", (a.left || 0) + 1) }), { hold: true })}<span class="gap"></span>${mine ? btn("Like the story", () => setPara(NOSPACE), { k: "quiet" }) : ""}</div>
    ${mine ? btn("Use this for the whole story", () => { const o = {}; for (const k of ["before", "after", "first"]) if (a[k] !== null) o[k] = a[k]; if (a.lh !== null) o.line = +(a.lh * LINE).toFixed(3); put(sp.projects, ui.proj, o); setPara({ ...NOSPACE, left: a.left }); ui.pop = ""; toast("This now applies to every paragraph that doesn't have its own spacing."); draw(); }) : html`<p class="hint">This changes the paragraph you're in, or all the ones you selected.</p>`}</div>`;
};
/* pressing a tool never takes the cursor out of the text, or a phone would close its keyboard */
const keepIn = (e) => { if (!e.target.closest("input,select")) e.preventDefault(); };
const KINDS = [["p", "Text"], ["h1", "Heading"], ["h2", "Medium heading"], ["h3", "Small heading"], ["q", "Quote"]], ALIGN = [["left", "Align left"], ["center", "Center"], ["right", "Align right"], ["justify", "Justify"]];
const setKind = (v) => cmd((c) => ({ p: () => (at("blockquote") ? c.lift("blockquote") : c.setParagraph()), h1: () => c.setHeading({ level: 1 }), h2: () => c.setHeading({ level: 2 }), h3: () => c.setHeading({ level: 3 }), q: () => c.toggleBlockquote() })[v]());
const setSize = (v) => cmd((c) => (v ? c.setFontSize(v + "px") : c.unsetFontSize()));
const setLink = () => { const was = ed?.getAttributes("link").href || ""; ask({ title: "Link", line: "Choose some words first, then paste an address here. Leave it empty to remove a link.", input: was, ok: "Save", done: (u) => { u = u.trim(); if (u && !/^https?:\/\//i.test(u)) u = "https://" + u; cmd((c) => (u ? c.extendMarkRange("link").setLink({ href: u }) : c.extendMarkRange("link").unsetLink())); } }); };
const bar = () => {
  const st = ed?.getAttributes("textStyle") || {}, font = str(st.fontFamily).split(",")[0].replace(/"/g, ""), size = parseInt(st.fontSize) || "", small = phone();
  const kind = at("heading", { level: 1 }) ? "h1" : at("heading", { level: 2 }) ? "h2" : at("heading", { level: 3 }) ? "h3" : at("blockquote") ? "q" : "p", side = ALIGN.find(([v]) => at({ textAlign: v }))?.[0] || "left";
  const then = (f) => () => { ui.pop = ""; f(); draw(); };
  const drop = (n, i, label, inside, o = {}) => html`<span class="pop-at">${ib(i, label, pop(n), { open: ui.pop === n, hold: true, ...o })}${ui.pop === n ? inside() : ""}</span>`;
  const sw = (l, f, clear) => html`<div class="pop"><div class="swatches">${l.map((c) => html`<button type="button" style=${"background:" + c} aria-label=${"Color " + c} @click=${then(() => cmd(f(c)))}></button>`)}<label class="own" title="Any color"><input type="color" aria-label="Any color" @change=${(e) => { ui.pop = ""; cmd(f(e.target.value)); }} /></label></div>${btn("None", then(() => cmd(clear)), { k: "quiet", i: "eraser" })}</div>`;
  const list1 = (l, now, f) => html`<div class="pop menu">${l.map(([v, n]) => html`<button type="button" class=${"k-" + v} aria-pressed=${String(v === now)} @click=${then(() => f(v))}>${n}</button>`)}</div>`;
  const word = (n, i, label, f) => ib(i, label, () => cmd(f), { on: at(n), hold: true });
  const fonts = html`<span class="pop-at"><button type="button" class="b font-b" aria-label="Font" aria-expanded=${String(ui.pop === "font")} @click=${pop("font")} style=${`font-family:${fontCss(font || pageLook().font)}`}><span>${font || pageLook().font}</span>${icon("caret-down")}</button>
    ${ui.pop === "font" ? html`<div class="pop fonts"><button type="button" @click=${then(() => cmd((c) => c.unsetFontFamily()))}>The font of this story</button>${Object.entries(FONTS).map(([g, l]) => html`<h5>${g}</h5>${l.map((f) => html`<button type="button" style=${`font-family:${fontCss(f)}`} aria-pressed=${String(f === font)} @click=${then(() => cmd((c) => c.setFontFamily(fontCss(f))))}>${f}</button>`)}`)}</div>` : ""}</span>`;
  const biu = html`${word("bold", "text-b", "Bold", (c) => c.toggleBold())}${word("italic", "text-italic", "Italic", (c) => c.toggleItalic())}${word("underline", "text-underline", "Underline", (c) => c.toggleUnderline())}`, strike = word("strike", "text-strikethrough", "Strike through", (c) => c.toggleStrike());
  const hues = html`${drop("ink", "palette", "Text color", () => sw(INKS, (c) => (e) => e.setColor(c), (e) => e.unsetColor()))}${drop("mark", "highlighter", "Highlight", () => sw(MARKS, (c) => (e) => e.setHighlight({ color: c }), (e) => e.unsetHighlight()), { on: at("highlight") })}`;
  const gaps = drop("space", "arrows-out-line-vertical", "Line and paragraph spacing", spacing), lists = html`${word("bulletList", "list-bullets", "List", (c) => c.toggleBulletList())}${word("orderedList", "list-numbers", "Numbered list", (c) => c.toggleOrderedList())}`;
  const chap = html`<button type="button" class="b chap" title="Everything after the cursor moves into it" @click=${() => chapter()}>${icon("bookmark-simple")}<span>Chapter<span class="long"> from here</span></span></button>`, photo = ib("image", "Put in a photo, or link one to the chosen words", () => { ui.pics = { find: "" }; ui.pop = ""; draw(); }, { hold: true });
  const rest = html`${ib("star-four", "Scene break", () => cmd((c) => c.setHorizontalRule()), { hold: true })}${ib("link", "Link", setLink, { on: at("link"), hold: true })}${ib("eraser", "Clear the style", () => cmd((c) => c.unsetAllMarks().updateAttributes("paragraph", NOSPACE).updateAttributes("heading", NOSPACE)), { hold: true })}`;
  const back = html`${ib("arrow-counter-clockwise", "Undo", () => cmd((c) => c.undo()), { hold: true })}${ib("arrow-clockwise", "Redo", () => cmd((c) => c.redo()), { hold: true })}`;
  /* on a phone the lists open upwards from the bar, because the phone's own lists would close the keyboard */
  if (small) return html`<div class="tools low" role="toolbar" aria-label="Text style" @mousedown=${keepIn}>${ui.styling ? ib("x", "Close the text styles", () => { ui.styling = false; ui.pop = ""; draw(); }, { k: "shut-low" }) : ""}${biu}${hues}<i></i>
    ${drop("kind", "text-h", "Kind of line", () => list1(KINDS, kind, setKind), { on: kind !== "p" })}
    <span class="pop-at"><button type="button" class="ib size-b" aria-label="Size" title="Size" aria-expanded=${String(ui.pop === "size")} @click=${pop("size")}>${size || icon("text-aa")}</button>${ui.pop === "size" ? html`<div class="pop sizes"><button type="button" aria-pressed=${String(!size)} @click=${then(() => setSize(""))}>Like the story</button>${SIZES.map((s) => html`<button type="button" aria-pressed=${String(s === size)} @click=${then(() => setSize(s))}>${s}</button>`)}</div>` : ""}</span>
    ${drop("align", "text-align-" + side, "Alignment", () => html`<div class="pop"><div class="row">${ALIGN.map(([v, n]) => ib("text-align-" + v, n, then(() => cmd((c) => c.setTextAlign(v))), { on: v === side }))}</div></div>`)}${gaps}${lists}<i></i>${back}<i></i>${fonts}<i></i>${chap}${photo}${strike}${rest}</div>`;
  return html`<div class="tools" role="toolbar" aria-label="Text style" @mousedown=${keepIn}>${fonts}
    <select aria-label="Size" @change=${(e) => setSize(e.target.value)}><option value="" .selected=${!size}>Size</option>${SIZES.map((s) => html`<option value=${s} .selected=${s === size}>${s}</option>`)}</select>
    <i></i>${biu}${hues}${gaps}<i></i>${chap}${photo}
    <span class="pop-at extra-at">${ib("dots-three", "More styles", pop("extra"), { open: ui.pop === "extra", hold: true, k: "extra-b" })}<span class=${"extra pop" + (ui.pop === "extra" ? " open" : "")}>
    <select aria-label="Kind of line" @change=${(e) => setKind(e.target.value)}>${KINDS.map(([v, n]) => html`<option value=${v} .selected=${v === kind}>${n}</option>`)}</select>
    ${strike}${ALIGN.map(([v, n]) => ib("text-align-" + v, n, () => cmd((c) => c.setTextAlign(v)), { on: v === side, hold: true }))}
    ${lists}${rest}</span></span>
    <i></i>${back}
  </div>`;
};
export const pageLook = () => { const p = get(sp.projects, ui.proj) || {}; return { font: p.font || "Literata", size: +p.size || 18, line: +p.line || 1.7, width: +p.width || 38, style: p.style || "indent", brk: p.brk || "* * *", cap: !!p.cap, ...storyPara(p) }; };
const letters = (l) => `--write:${fontCss(l.font)};--size:${l.size * S.zoom}px;--lh:${l.line};--w:${l.width}em;--brk:"${l.brk}";${pageVars(l, S.zoom)}`;
/* the colors of the sheet: from the theme, a color of one's own, or with a photo behind it */
export const paperCss = () => {
  const b = S.bg, t = colors(S.theme), c = b.kind === "color" ? okColor(b.paper, "#fff8e7") : t.paper;
  const ink = b.kind === "color" ? (contrast(c, "#17131f") > contrast(c, "#f4f0f8") ? "#17131f" : "#f4f0f8") : t.ink;
  const v = b.kind === "photo" ? Math.round((1 - Math.min(0.35, b.veil)) * 100) : 100;
  return `--sheet:color-mix(in srgb, ${c} ${v}%, transparent);--sheet-ink:${ink};--sheet-link:${readable(t.accent, c)}`;
};
export const backCss = () => { const u = S.bg.kind === "photo" && S.bg.photo ? urlOf(S.bg.photo) : ""; return u ? `background-image:url(${u})` : ""; };

const chapter = (blank) => ask({ title: "Start the next chapter", line: blank ? "" : "Any text after your cursor will move into the new chapter.", input: nextName(), ok: "Start it", done: (t) => { if (blank) ed?.commands.setTextSelection(ed.state.doc.content.size); const id = nextChapter(t.trim() || nextName()); if (id) { pickPage(id); draw(); document.querySelector("#paper")?.scrollTo(0, 0); } } });
const NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const nextName = () => { const n = pagesOf(ui.proj).filter((p) => p.kind === "chapter").length + 1; return `Chapter ${NUM[n] || n}`; };
/* where a chapter ends, and the way to the next one */
const ending = (p) => {
  if (p.kind === "notes") return "";
  const l = pagesOf(ui.proj).filter((x) => x.kind !== "notes"), i = l.findIndex((x) => x.id === p.id), a = l[i - 1], b = l[i + 1], to = (x) => { pickPage(x.id); draw(); document.querySelector("#paper")?.scrollTo(0, 0); };
  return html`<footer class="ending"><p><span>End of ${p.title || "this section"}</span></p>${mates().length ? html`<div class="row mid">${btn(mates().length > 1 ? "Nudge the next writer" : `${mates()[0].nick}'s turn: send a nudge`, () => { ui.pop = "turn2"; draw(); }, { i: "bell-ringing" })}</div>` : ""}<div class="row mid">${a ? btn(a.title || "Untitled", () => to(a), { i: "caret-left", k: "quiet" }) : ""}${b ? btn(`Go on to ${b.title || "Untitled"}`, () => to(b), { i: "caret-right" }) : btn("Start the next chapter", () => chapter(true), { i: "plus" })}</div></footer>`;
};
const voiceBox = () => { const l = voices(), me = (navigator.language || "en").slice(0, 2), s = [...l].sort((a, b) => b.lang.startsWith(me) - a.lang.startsWith(me) || a.name.localeCompare(b.name)); return html`<div class="pop voice">${pick("Speed", String(S.pace || 1), [["0.7", "Slow"], ["0.85", "A bit slower"], ["1", "Normal"], ["1.2", "A bit faster"], ["1.5", "Fast"]], (v) => again({ pace: +v }))}${s.length ? pick("Voice", S.voice || "", [["", "The usual one"], ...s.map((v) => [v.voiceURI, `${v.name.slice(0, 44)} (${v.lang})`])], (v) => again({ voice: v })) : ""}<p class="hint">While it's reading, you can tap any paragraph to jump there.</p></div>`; };
/* the whole story from the first chapter to the last, to read */
export const reader = () => {
  if (!ui.read) { if (R.on) queueMicrotask(hush); R.at = null; return ""; }
  const shut = () => { ui.read = false; ui.pop = ""; draw(); }, l = pagesOf(ui.proj).filter((p) => p.kind !== "notes"), k = pageLook(), pics = { get: (id) => (urlOf(id) ? { u: urlOf(id) } : null) };
  return html`<div class="reader" role="dialog" aria-modal="true" aria-label="Read the story" style=${`${paperCss()};${letters(k)}`}><header>${ib("x", "Close", shut)}<strong>${get(sp.projects, ui.proj)?.title}</strong><select aria-label="Go to" @change=${(e) => document.getElementById("read-" + e.target.value)?.scrollIntoView()}>${l.map((p) => html`<option value=${p.id}>${p.title}</option>`)}</select>${canSpeak() ? html`${btn(R.on ? "Pause" : R.at === null ? "Read aloud" : "Go on", flip, { i: R.on ? "pause" : "speaker-high", k: "aloud" })}<span class="pop-at">${ib("sliders-horizontal", "Voice and speed", pop("voice"), { open: ui.pop === "voice" })}${ui.pop === "voice" ? voiceBox() : ""}</span>` : ""}</header>
    <div class=${"reading" + (R.on ? " aloud" : "")} @click=${fromHere}>${l.map((p) => html`<section id=${"read-" + p.id}><h2>${p.title}</h2><div><div class="ink">${raw(toHtml(jsonOf(p.id), { ...k, pics, src: (x) => x.u }))}</div></div><p class="chap-end"><span>End of ${p.title || "this section"}</span></p><div class="row mid">${btn("Write here", () => { pickPage(p.id); shut(); }, { i: "pencil-line", k: "quiet" })}</div></section>`)}</div></div>`;
};
/* dragging a section to another place. A chapter takes the scenes under it along */
const grab = (id) => (e) => {
  if (e.button) return; e.preventDefault(); e.stopPropagation(); const grip = e.currentTarget, box = grip.closest(".outline"), all = pagesOf(ui.proj), i = all.findIndex((p) => p.id === id), ids = [id]; if (all[i].kind !== "scene") for (let k = i + 1; all[k]?.kind === "scene"; k++) ids.push(all[k].id);
  const items = () => [...box.querySelectorAll("li[data-id]")]; let y = e.clientY, y0 = y, on = false, to = null, tick = 0;
  try { grip.setPointerCapture(e.pointerId); } catch {}
  const show = () => {
    if (!on) return; const l = items(), rest = l.filter((x) => !ids.includes(x.dataset.id)), b = box.getBoundingClientRect(), next = rest.find((x) => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2; });
    to = next ? next.dataset.id : ""; l.forEach((x) => { x.classList.toggle("held", ids.includes(x.dataset.id)); x.classList.toggle("here", x === next); x.classList.toggle("last-here", !next && x === rest.at(-1)); });
    if (y < b.top + 50) box.scrollTop -= 9; else if (y > b.bottom - 50) box.scrollTop += 9;
  };
  const move = (m) => { y = m.clientY; if (!on && Math.abs(y - y0) > 4) { on = true; tick = setInterval(show, 30); } show(); };
  const end = (u) => { clearInterval(tick); removeEventListener("keydown", esc, true); grip.onpointermove = grip.onpointerup = grip.onpointercancel = null; items().forEach((x) => x.classList.remove("held", "here", "last-here")); if (u?.type === "pointerup" && on && to !== null) placePages(ids, to); draw(); };
  const esc = (k) => { if (k.key === "Escape") { k.preventDefault(); k.stopPropagation(); end(); } };
  grip.onpointermove = move; grip.onpointerup = grip.onpointercancel = end; addEventListener("keydown", esc, true);
};
const grip = (p) => html`<button type="button" class="grip" aria-label=${`Move ${p.title || "Untitled"}. Drag it, or use the arrow keys`} title="Drag to move" @pointerdown=${grab(p.id)} @keydown=${(e) => { const by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (by) { e.preventDefault(); const b = e.currentTarget; movePage(p.id, by); requestAnimationFrame(() => requestAnimationFrame(() => b.focus())); } }}>${icon("dots-six-vertical")}</button>`;
const outline = () => {
  const l = pagesOf(ui.proj), here = people();
  return html`<nav class="outline" aria-label="Sections">
    <div class="row"><select aria-label="Project" @change=${(e) => { if (e.target.value === "+") { e.target.value = ui.proj; newProject(); } else { pickProject(e.target.value); draw(); } }}>${list(sp.projects).map((p) => html`<option value=${p.id} .selected=${p.id === ui.proj}>${p.title || "Untitled"}</option>`)}<option value="+">A new project…</option></select></div>
    <ol>${repeat(l, (p) => p.id, (p) => html`<li class=${classMap({ on: p.id === ui.page, sub: p.kind === "scene", notes: p.kind === "notes" })} data-id=${p.id}>${l.length > 1 ? grip(p) : ""}
      <button type="button" class="pg" aria-current=${p.id === ui.page ? "page" : nothing} @click=${() => { pickPage(p.id); ui.drawer = false; draw(); }}><span>${p.title || "Untitled"}</span><small>${p.kind === "notes" ? "Notes" : `${num(p.words)} · ${STATES[p.state] || "Idea"}`}</small></button>
      ${here.filter((h) => h.page === p.id).map((h) => html`<button type="button" class="face s" style=${"--c:" + h.color} title=${h.nick + " is here"} aria-label=${`Go to ${h.nick} in ${p.title || "Untitled"}`} @click=${() => { pickPage(p.id); ui.drawer = false; goTo(h.pid); draw(); }}>${(h.nick[0] || "?").toUpperCase()}</button>`)}
      ${menu("pg" + p.id, "More about " + (p.title || "this section"), [p.kind !== "notes" && ["Open its plot card", () => { ui.card = p.id; }], ["Move up", () => movePage(p.id, -1)], ["Move down", () => movePage(p.id, 1)], [p.kind === "scene" ? "Make it a chapter" : "Make it a scene", () => put(sp.pages, p.id, { kind: p.kind === "scene" ? "chapter" : "scene" })], [p.kind === "notes" ? "Make it part of the story" : "Make it notes", () => put(sp.pages, p.id, { kind: p.kind === "notes" ? "chapter" : "notes" })], sp.projects.size > 1 && ["Move to another project", () => ask({ title: `Move “${p.title || "Untitled"}”`, line: "It goes to the end of the project you pick.", choose: list(sp.projects).filter((x) => x.id !== ui.proj).map((x) => [x.id, x.title || "Untitled"]), ok: "Move it", done: (to) => { if (!get(sp.projects, to)) return; sendPage(p.id, to); if (ui.page === p.id) ui.page = pagesOf(ui.proj)[0]?.id || ""; toast(`Moved to “${get(sp.projects, to).title || "Untitled"}”.`); } })], isPrivate() && ["Share a copy", () => offer("page", p.id)], ["Download this section", () => { ui.exp = { only: p.id }; }], ["Delete", () => sure(`Delete “${p.title || "Untitled"}”?`, "You can restore it from Recently deleted for 30 days.", "Delete it", () => { drop("pages", p.id); if (ui.page === p.id) ui.page = pagesOf(ui.proj)[0]?.id || ""; undoGone("pages", p.id); }), true]])}
    </li>`)}</ol>
    <div class="row add">${btn("Chapter", () => { pickPage(addPage(ui.proj, nextName(), "chapter")); draw(); }, { i: "plus", k: "quiet" })}${btn("Scene", () => { pickPage(addPage(ui.proj, "New scene", "scene", ui.page)); draw(); }, { i: "plus", k: "quiet" })}${btn("Notes", () => { pickPage(addPage(ui.proj, "Notes", "notes")); draw(); }, { i: "plus", k: "quiet" })}</div>
    <div class="row add">${btn("Import files", () => importFiles(ui.proj), { i: "upload-simple", k: "quiet" })}${btn("Read it through", () => { ui.read = true; draw(); }, { i: "book-open", k: "quiet" })}${S.proof ? btn("Editing check", () => (checking() ? shutCheck() : openCheck()), { i: "list-magnifying-glass", k: "quiet" }) : ""}${btn("Download", () => { ui.exp = {}; draw(); }, { i: "download-simple", k: "quiet" })}</div>
  </nav>`;
};

/* the list of sounds, sorted. The empty one stands for what is used anyway */
export const soundPick = (label, val, none, fn, o) => html`<label class="f"><span>${label}</span><span class="fi"><select name="s" @change=${(e) => { ring(e.target.value || o?.own || S.sound); fn?.(e.target.value); }}><option value="" .selected=${!val}>${none}</option>${Object.entries(GROUPS).map(([g, l]) => html`<optgroup label=${g}>${l.map((n) => html`<option value=${n} .selected=${n === val}>${n}</option>`)}</optgroup>`)}</select>${ib("play", "Hear it", (e) => { e.preventDefault(); ring(e.currentTarget.parentElement.querySelector("select").value || o?.own || S.sound); })}</span></label>`;
/* a nudge about this very section: the other one sees which story it is, and a click opens it at the end */
const turnForm = () => {
  const l = mates(), w = whose(), mine = myTurn(), next = l.find((p) => p.here) || l[0], g = get(sp.pages, ui.page), own = soundOf(ui.proj);
  return html`<form class="pop turn" @submit=${(e) => { e.preventDefault(); const d = new FormData(e.target); ui.pop = ""; nudge(d.get("to"), d.get("t"), d.get("k") === "turn", ui.page, d.get("s")); draw(); }}>
      <p class="hint">Opens “${get(sp.projects, ui.proj)?.title || "Untitled"}”, ${get(sp.pages, ui.page)?.title || "Untitled"}, at the end.</p>
      ${l.length > 1 ? html`<label class="f"><span>Who</span><select name="to">${l.map((p) => html`<option value=${p.pid} .selected=${p === next}>${p.nick}${p.here ? "" : " (away)"}</option>`)}</select></label>` : html`<input type="hidden" name="to" .value=${next?.pid || ""} />`}
      <label class="f"><span>What it says</span><select name="k"><option value="turn">It's your turn to write</option><option value="look">Come and look at this</option></select></label>
      <label class="f"><span>Message (optional)</span><input name="t" maxlength="200" placeholder="I left off at the door scene" /></label>
      ${soundPick("Sound", SOUNDS[g?.sound] ? g.sound : "", `${own} (${get(sp.projects, ui.proj)?.sound ? "this story's sound" : "your own sound"})`, (v) => { put(sp.pages, ui.page, { sound: v }); draw(); }, { own })}<p class="hint">This section will keep using the sound you pick here.</p>
      <div class="row"><button class="b main">Nudge ${l.length === 1 ? next.nick : "them"}</button>${mine ? "" : btn("It's my turn", () => { sp.now.set("turn", S.pid); ui.pop = ""; }, { k: "quiet" })}${w ? btn("No turns", () => { sp.now.delete("turn"); ui.pop = ""; }, { k: "quiet" }) : ""}</div></form>`;
};
const ribbon = () => {
  const l = mates(), w = whose();
  if (!l.length) return "";
  const mine = myTurn();
  return html`<div class="ribbon" style=${"--c:" + (w?.color || S.color)}><button type="button" aria-expanded=${String(ui.pop === "turn")} @click=${pop("turn")}>${icon("bookmark-simple")}${mine ? "Your turn" : w ? `${w.nick}'s turn` : "Take turns"}</button>
    ${ui.pop === "turn" ? turnForm() : ""}</div>`;
};
let sprintBeep = 0;
const sprint = () => {
  const s = sp.now.get("sprint"); if (!s?.end) return "";
  const left = Math.round((s.end - Date.now()) / 1000);
  if (left < -90) return "";
  const l = [{ nick: S.nick || "You", color: S.color, words: (S.days[today()] || 0) - (S.sprint?.id === s.id ? S.sprint.from : (S.days[today()] || 0)) }, ...people().map((p) => ({ ...p, words: p.words - (sprintFrom[s.id + p.pid] ??= p.words) }))];
  if (left <= 0 && sprintBeep !== s.id) { sprintBeep = s.id; import("../sounds.js").then((m) => m.ring("Fanfare")); }
  return html`<div class="sprint" role="timer"><strong>${left > 0 ? `${(left / 60) | 0}:${String(left % 60).padStart(2, "0")}` : "Time!"}</strong>${l.map((p) => html`<span><b style=${"background:" + p.color}></b>${p.nick} ${num(Math.max(0, p.words))}</span>`)}${left > 0 ? ib("x", "End the sprint", () => sp.now.delete("sprint")) : ""}</div>`;
};
const sprintFrom = {};
setInterval(() => { const s = sp?.now.get("sprint"); if (s?.end > Date.now() - 95000) { if (S.sprint?.id !== s.id) { S.sprint = { id: s.id, from: S.days[today()] || 0 }; save(); } if (ui.view === "write") draw(); } }, 1000);
export const startSprint = (min) => { sp.now.set("sprint", { id: String(Date.now()), end: Date.now() + min * 60000 }); };

const lookBox = (l) => {
  const set = (o) => put(sp.projects, ui.proj, o);
  return html`<div class="pop look"><h5>How this story looks, for everyone</h5>
    ${pick("Font", l.font, Object.values(FONTS).flat().map((f) => [f, f]), (v) => set({ font: v }))}
    ${pick("Size", String(l.size), [14, 16, 17, 18, 19, 20, 22, 24, 28].map((n) => [String(n), `${n}`]), (v) => set({ size: +v }))}
    ${pick("Space between lines", String(+(l.line / LINE).toFixed(2)), [...LINES, ["1.36", "Book (1.36)"], [String(+(l.line / LINE).toFixed(2)), String(+(l.line / LINE).toFixed(2))]].filter(([v], i, all) => all.findIndex((x) => x[0] === v) === i).sort((x, y) => x[0] - y[0]), (v) => set({ line: +(v * LINE).toFixed(3) }))}
    ${pick("Width of the page", String(l.width), [["30", "Narrow"], ["38", "Book"], ["48", "Wide"], ["64", "Very wide"]], (v) => set({ width: +v }))}
    ${pick("Paragraphs", l.own ? "own" : l.style, [["indent", "First line moved in, like a book"], ["spaced", "Space between them"], ...(l.own ? [["own", "My own spacing"]] : [])], (v) => v !== "own" && set({ style: v, before: null, after: null, first: null }))}
    <div class="two-f">${pt("Before (points)", l.before, "0", (v) => set({ before: fit("before", v) }))}${pt("After (points)", l.after, "0", (v) => set({ after: fit("after", v) }))}</div>
    ${pick("First line", String(l.first), [...FIRST, ...(FIRST.some(([v]) => +v === l.first) ? [] : [[String(l.first), String(l.first)]])], (v) => set({ first: +v }))}
    ${pick("Scene break", l.brk, ["* * *", "❦", "⁂", "✦ ✦ ✦", "~", "☾ ✧ ☽", "— ◆ —"].map((b) => [b, b]), (v) => set({ brk: v }))}
    <label class="tick"><input type="checkbox" .checked=${l.cap} @change=${(e) => set({ cap: e.target.checked })} />A large first letter</label>
    ${btn("Make all sections match", () => sure("Make all sections match?", "This clears any fonts, sizes and spacing you've set on individual words and paragraphs, in every section. It doesn't change bold, italics, colors or centered lines. A version of each section is saved first, in case you want to go back.", "Make them match", () => { const n = pagesOf(ui.proj).filter((p) => p.kind !== "notes" && even(p.id)).length; toast(n ? `${plural(n, "section")} changed.` : "They all match already."); }), { i: "text-align-left" })}
    ${soundPick("Nudge sound of this story", get(sp.projects, ui.proj)?.sound || "", "Each person's own nudge sound", (v) => set({ sound: v }))}
    ${soundPick("Nudge sound of this section", get(sp.pages, ui.page)?.sound || "", "Like the story", (v) => put(sp.pages, ui.page, { sound: v }), { own: soundOf(ui.proj) })}
    <h5>Behind your page, only for you</h5>${backPick()}</div>`;
};
export const backPick = () => html`<div class="stack">
  ${pick("Background", S.bg.kind, [["theme", "From the theme"], ["color", "A color of my own"], ["photo", "A photo"]], (v) => { S.bg = { ...S.bg, kind: v }; save(); if (v === "photo" && !S.bg.photo) choosePhoto(); draw(); })}
  ${S.bg.kind === "color" ? html`<div class="swatches">${["#fff8e7", "#f3ead7", "#fdeef0", "#e9f3ee", "#e8eefb", "#efe8fb", "#d9d9d6", "#2b2a33", "#1f2a24", "#14161c"].map((c) => html`<button type="button" style=${"background:" + c} aria-label=${"Page color " + c} aria-pressed=${String(S.bg.paper === c)} @click=${() => { S.bg = { ...S.bg, paper: c }; save(); draw(); }}></button>`)}<label class="own"><input type="color" aria-label="Any page color" .value=${S.bg.paper} @input=${(e) => { S.bg = { ...S.bg, paper: e.target.value }; save(); draw(); }} /></label></div>` : ""}
  ${S.bg.kind === "photo" ? html`<div class="row">${btn(S.bg.photo ? "Another photo" : "Choose a photo", choosePhoto, { i: "image" })}</div><label class="f"><span>Page transparency</span><input type="range" min="0" max="0.35" step="0.05" .value=${String(S.bg.veil)} @input=${(e) => { S.bg = { ...S.bg, veil: +e.target.value }; save(); draw(); }} /></label>` : ""}
</div>`;
const choosePhoto = () => files("image/png,image/jpeg,image/webp", false, async ([f]) => { if (!f) return; const { keepOwn } = await import("../media.js"); const id = await keepOwn(f); if (id) { S.bg = { ...S.bg, kind: "photo", photo: id }; save(); draw(); } });

/* choosing a photo of this space for the text */
export const photoPicker = () => {
  if (!ui.pics) return "";
  const q = ui.pics.find.toLowerCase(), names = new Map([...list(sp.cast), ...list(sp.world)].map((c) => [c.id, c.name])), some = ed && !ed.state.selection.empty;
  const l = list(sp.media).filter((m) => isPic(m) && (!q || `${m.cap} ${m.name} ${m.section} ${names.get(m.owner) || ""}`.toLowerCase().includes(q)));
  const by = new Map(); for (const m of l) { const k = `${names.get(m.owner) || (m.section === "In the text" ? "In the text" : "Project photos")}${names.get(m.owner) && m.section ? " · " + m.section : ""}`; by.set(k, [...(by.get(k) || []), m]); }
  const shut = () => { ui.pics = null; draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide" role="dialog" aria-modal="true" aria-label="Photos"><header><h2>${some ? "Which photo belongs to these words?" : "Which photo goes here?"}</h2>${ib("x", "Close", shut)}</header>
    <p>${some ? "Tapping the selected words will open the photo." : "The photo will be added where your cursor is. To link it to a word, select the word first."}</p>
    <div class="row"><input type="search" placeholder="Search by character, place or caption" aria-label="Search photos" .value=${live(ui.pics.find)} @input=${(e) => { ui.pics.find = e.target.value; draw(); }} />${btn("From this device", () => files("image/png,image/jpeg,image/webp,image/gif", true, async (f) => { const ids = await addFiles(f, { owner: ui.page, proj: ui.proj, section: "In the text" }); ids.forEach(putPhoto); shut(); }), { i: "upload-simple", k: "main" })}</div>
    ${[...by].map(([k, v]) => html`<h4>${k}</h4>${shots(v, { click: (m) => { putPhoto(m.id); shut(); } })}`)}${l.length ? "" : html`<p>There are no photos ${q ? "like that" : "in this space yet"}.</p>`}</div></div>`;
};
export const versionBox = () => {
  if (!ui.old) return "";
  const l = list(sp.snaps).filter((s) => s.page === ui.old).sort((a, b) => b.at - a.at), shut = () => { ui.old = ""; draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide" role="dialog" aria-modal="true" aria-label="Older versions"><header><h2>Older versions</h2>${ib("x", "Close", shut)}</header><p>While you write, the app saves a version every ten minutes. You can also save one yourself.</p>
  <div class="row">${btn("Save this version", () => ask({ title: "Save this version", line: "Name this version", input: "", ok: "Keep it", done: (n) => { toast(version(ui.old, n.trim() || "Kept by hand") ? "Version saved." : "This version is already saved."); } }), { i: "floppy-disk", k: "main" })}</div>
  <ul class="rows">${l.map((s) => { let t = ""; try { t = str(JSON.parse(s.text).content?.map((n) => (n.content || []).map((k) => k.text || "").join("")).join(" ")).slice(0, 160); } catch {} return html`<li><div><strong>${s.name || "Saved by itself"}</strong><small>${new Date(s.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}${s.by ? ` · ${s.by}` : ""}</small><p>${t}…</p></div>${btn("Go back to this", () => { restore(s); shut(); toast("That version is back. What you had before is kept as a version too."); })}</li>`; })}</ul>${l.length ? "" : html`<p>No versions yet.</p>`}</div></div>`;
};

const sheet = () => ref((el) => { if (el) queueMicrotask(() => el.isConnected && mount(el, ui.page)); else close(); });
const hosts = new Map();
const hostFor = (id) => { if (!hosts.has(id)) { hosts.clear(); hosts.set(id, sheet()); } return hosts.get(id); };
/* the bar on a phone: what is needed all the time, and everything else by name behind one button */
const low = (p, l) => {
  const go = (i, n, f, on) => html`<button type="button" aria-label=${n} aria-pressed=${on === undefined ? nothing : String(!!on)} @click=${f}>${icon(i)}<span>${n}</span>${on ? icon("check") : ""}</button>`, open = (k) => () => { ui.pop = k; draw(); }, flip = (k) => () => { S[k] = !S[k]; save(); repaint(); draw(); };
  const zoom = (d) => () => { S.zoom = Math.min(2, Math.max(0.7, +(S.zoom + d).toFixed(1))); save(); draw(); };
  return html`<span class="count">${plural(p.words, "word")}</span><span class="gap"></span>${ib("text-aa", "Text style", () => { ui.styling = true; ui.pop = ""; draw(); })}
    <span class="pop-at up">${ib("dots-three", "More for this section", pop("low"), { open: ui.pop === "low" })}${ui.pop === "low" ? html`<div class="pop menu lows">${pick("State", p.state, Object.entries(STATES), (v) => put(sp.pages, p.id, { state: v }))}
      ${S.proof ? go("list-magnifying-glass", "Editing check", openCheck) : ""}${go("paint-brush", "Look of the page", open("look"))}${go("book-open", "Read it through", () => { ui.pop = ""; ui.read = true; draw(); })}${go("hourglass", "Timed writing sprint", open("sprint"))}${go("clock-counter-clockwise", "Older versions", () => { ui.pop = ""; version(p.id, "auto"); ui.old = p.id; draw(); })}
      ${go("eye", "Who wrote what", flip("who"), !!S.who)}${go("user", "Mark names in the text", flip("names"), !!S.names)}
      <div class="sizer"><span>Text size on this phone</span>${ib("minus", "Smaller on this screen", zoom(-0.1))}<b>${Math.round(S.zoom * 100)}%</b>${ib("plus", "Larger on this screen", zoom(0.1))}</div><p class="hint">${num(words(ui.proj))} words in the whole project. Everything is saved as you type.</p></div>` : ""}${ui.pop === "look" ? lookBox(l) : ui.pop === "sprint" ? html`<div class="pop menu">${[5, 10, 15, 25].map((m) => html`<button type="button" @click=${() => { ui.pop = ""; startSprint(m); }}>${m} minutes</button>`)}</div>` : ""}</span>`;
};
export const write = () => {
  if (!list(sp.projects).length) return html`<div class="page">${empty("Start with a project", "A project holds your chapters, scenes and notes. It can be a novel, a roleplay or a page of poems.", btn("New project", newProject, { k: "main", i: "plus" }), "book")}</div>`;
  if (!get(sp.projects, ui.proj)) pickProject(list(sp.projects)[0].id);
  /* opened before its sections arrived from the other person, or the open one is gone: go to the first that is there */
  if (get(sp.pages, ui.page)?.proj !== ui.proj && pagesOf(ui.proj).length) pickProject(ui.proj);
  const p = get(sp.pages, ui.page), l = pageLook();
  const dress = `${paperCss()};${letters(l)}`;
  return html`<div class=${classMap({ write: true, open: S.outline && !S.focus, drawer: ui.drawer })}>
    ${S.focus && !ui.drawer ? "" : outline()}${ui.drawer && phone() ? html`<button type="button" class="shade" aria-label="Close the sections" @click=${() => { ui.drawer = false; draw(); }}></button>` : ""}
    <div class=${"stage" + (ui.styling && phone() ? " styling" : "")} style=${backCss()}>
      ${p ? html`${bar()}${huntBar()}${checkBar()}${newsBar()}<div class="scroll" id="paper"><article class=${"sheet" + (l.cap ? " cap" : "")} style=${dress}>${ribbon()}
        <input class="title" aria-label="Title of this section" placeholder="Title" .value=${live(str(p.title))} @input=${(e) => put(sp.pages, p.id, { title: e.target.value.slice(0, 160) })} />
        ${keyed(p.id + sp.code, html`<div class="host" ${hostFor(p.id + sp.code)}></div>`)}${ending(p)}</article></div><div id="spots"><div class="ups"></div><div class="downs"></div><div class="ends">${ib("arrow-line-up", "Go to the start", toStart, { k: "to-up", hold: true })}${ib("arrow-line-down", "Go to the end", () => toEnd(), { k: "to-down", hold: true })}</div></div>
      <footer class="foot">
        ${ib("list", "Sections", () => { if (phone()) ui.drawer = !ui.drawer; else { S.outline = !S.outline; S.focus = false; save(); } draw(); }, { on: phone() ? !!ui.drawer : S.outline })}
        ${ib("magnifying-glass", "Search in this section", () => (ui.hunt ? shutHunt() : openHunt()), { on: !!ui.hunt })}${!S.proof || phone() || (S.outline && !S.focus) ? "" : ib("list-magnifying-glass", "Editing check", () => (checking() ? shutCheck() : openCheck()), { on: checking() })}${mates().length ? html`<span class="pop-at up bell-at">${ib("bell-ringing", "Nudge about this section", pop("turn2"), { open: ui.pop === "turn2" })}${ui.pop === "turn2" ? turnForm() : ""}</span>` : ""}
        ${phone() ? low(p, l) : html`${pick("State", p.state, Object.entries(STATES), (v) => put(sp.pages, p.id, { state: v }), { quiet: true })}
        <span class="count">${plural(p.words, "word")}<small> of ${num(words(ui.proj))} in the project</small></span><span class="saved">${icon("check")}Saved</span>
        <span class="gap"></span>
        <span class="pop-at up">${ib("hourglass", "Timed writing sprint", pop("sprint"), { open: ui.pop === "sprint" })}${ui.pop === "sprint" ? html`<div class="pop menu">${[5, 10, 15, 25].map((m) => html`<button type="button" @click=${() => { ui.pop = ""; startSprint(m); }}>${m} minutes</button>`)}</div>` : ""}</span>
        ${ib("eye", "Who wrote what", () => { S.who = !S.who; save(); repaint(); draw(); }, { on: S.who })}
        ${ib("user", "Mark names in the text", () => { S.names = !S.names; save(); repaint(); draw(); }, { on: S.names })}
        ${ib("clock-counter-clockwise", "Older versions", () => { version(p.id, "auto"); ui.old = p.id; draw(); })}
        ${ib("minus", "Smaller on this screen", () => { S.zoom = Math.max(0.7, +(S.zoom - 0.1).toFixed(1)); save(); draw(); })}${ib("plus", "Larger on this screen", () => { S.zoom = Math.min(2, +(S.zoom + 0.1).toFixed(1)); save(); draw(); })}
        <span class="pop-at up">${ib("paint-brush", "Look of the page", pop("look"), { open: ui.pop === "look" })}${ui.pop === "look" ? lookBox(l) : ""}</span>`}
      </footer>${sprint()}` : html`<div class="page"><div class="empty">${drawing("book")}<h3>This project is empty</h3><p>Add a chapter or import a file.</p><div class="row mid">${btn("First chapter", () => { pickPage(addPage(ui.proj, "Chapter one")); draw(); }, { k: "main", i: "plus" })}${btn("Import files", () => importFiles(ui.proj), { i: "upload-simple" })}</div></div></div>`}
    </div></div>`;
};
