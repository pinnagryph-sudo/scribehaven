/* The editing check: a list beside the text, and a bar over the page that goes from one place to the next. */
import { html, icon, btn, ib, seg, plural, num } from "../ui.js";
import { facts } from "../facts.js";
import { nameWords } from "../names.js";
import { S, sp, ui, save, draw, go, list as all, get, put, pagesOf, pickPage, str, later } from "../store.js";
import { ed, onText, blocksNow, blocksOf, nameNow, setMarks, marked, stepMarks, endMarks, fixMark, tryMark } from "../editor.js";
import { check, checkAll, tipFor } from "../check.js";
import { phone } from "../phone.js";
import { openHunt } from "./hunt.js";

let res = null, of = "", whole = null, odd = null, open = new Set(), more = new Set();
export const checking = () => S.sideTab === "check" && ui.view === "write" && (phone() || S.side);
const fine = () => new Set(str(get(sp.projects, ui.proj)?.fine).split("\n").filter(Boolean));
const setFine = (s) => { put(sp.projects, ui.proj, { fine: [...s].slice(-600).join("\n") }); run(); };
const opts = () => ({ known: nameNow, fine: fine() });
const itemOf = (key) => res?.groups.flatMap((g) => g.items).find((x) => x.key === key);
const run = () => {
  if (!checking()) return; const was = of; of = ui.page; whole = ui.checkAll && get(sp.projects, ui.proj) ? { proj: ui.proj, ...checkAll(pagesOf(ui.proj).filter((p) => p.kind !== "notes").map((p) => ({ id: p.id, blocks: blocksOf(p.id) })), opts()) } : null;
  odd = ui.checkWho && get(sp.projects, ui.proj) ? { proj: ui.proj, l: facts(people(), pagesOf(ui.proj).filter((p) => p.kind !== "notes").map((p) => ({ id: p.id, blocks: blocksOf(p.id) })), fine()) } : null;
  res = ed ? check(blocksNow(), opts()) : null; if (was !== of) more.clear();
  /* what is being looked at stays marked while the text changes, until there is nothing left of it */
  const at = ui.checkAt && itemOf(ui.checkAt); if (ui.checkAt && !at) { ui.checkAt = ""; endMarks(); } else if (at) setMarks(at.spots, marked().i, false);
  draw();
};
/* who the names in the text belong to, and what this story says about them */
const people = () => { const w = new Map(); for (const [n, x] of nameWords().own) if (x.kind === "cast") (w.get(x.id) || w.set(x.id, []).get(x.id)).push(n); return all(sp.cast).filter((c) => w.has(c.id)).map((c) => { const k = get(sp.looks, `${c.id}|${ui.proj}`); return { id: c.id, name: str(k?.alias).trim() || str(c.name).trim() || "No name", words: w.get(c.id), she: /^\s*(she|he|they)\b/i.exec(str(c.pronouns))?.[1].toLowerCase(), look: `${str(k?.look)}\n${str(c.look)}`, age: str(k?.age).trim() || str(c.age) }; }); };
const soon = later(run, 500);
onText.add(() => { if (checking()) soon(); });
export const openCheck = () => {
  if (S.sideTab !== "check") ui.checkWas = S.sideTab; S.sideTab = "check"; S.focus = false; ui.pop = ""; ui.checkAt = ""; ui.checkAll = ui.checkWho = false; ui.drawer = false;
  if (phone()) ui.sheet = true; else S.side = ui.sideAsk = true;
  ui.check = true; res = null; of = ""; save(); draw(); setTimeout(run, 30);
};
/* the switch in Settings */
export const useCheck = (on) => { S.proof = on; if (!on && S.sideTab === "check") shutCheck(); save(); draw(); };
export const shutCheck = () => { ui.check = false; ui.checkAt = ""; ui.sheet = false; endMarks(); S.sideTab = ui.checkWas || "cast"; save(); draw(); };
const show = (x) => { if (ui.checkAt === x.key) stepMarks(1); else { ui.checkAt = x.key; setMarks(x.spots, 0, true); } if (phone()) ui.sheet = false; draw(); };
const leave = (x) => { if (ui.checkAt === x.key) { ui.checkAt = ""; endMarks(); } setFine(fine().add(x.key)); };
/* how long the sentences are, one stroke for each */
const beat = (l) => { if (l.length < 4) return ""; const top = Math.max(...l), avg = Math.round(l.reduce((a, b) => a + b, 0) / l.length), say = `Your sentences have ${avg} words on average. The longest one has ${top}.`;
  return html`<figure class="beat"><div aria-hidden="true">${l.length > 160 ? Array.from({ length: 160 }, (_, i) => Math.max(...l.slice(Math.floor((i * l.length) / 160), Math.floor(((i + 1) * l.length) / 160)))).map(bar(top)) : l.map(bar(top))}</div><figcaption>${say}</figcaption></figure>`; };
const bar = (top) => (n) => html`<i style=${`height:${Math.max(4, Math.round((n / top) * 100))}%`}></i>`;
const key = (x) => { if (x.startsWith("fact:")) { const [, id, k, ...v] = x.split(":"), n = str(get(sp.cast, id)?.name) || "Someone"; return k === "name" ? `The name “${v.join(":")}”` : `${n}: ${WHAT[k]} (${v.join(":").replaceAll("/", ", ")})`; } const [k, ...v] = x.split(":"), t = v.join(":"); return { twice: `“${t} ${t}”`, echo: `${t}…`, start: `Sentences starting with “${t}”`, long: `${t.slice(0, 34)}…`, far: t }[k] || { gap: "Spaces before punctuation", wide: "Two spaces in a row", tight: "Missing spaces", open: "Open quotes", "small-i": "Small “i”" }[k] || t; };
const row = (x, go, note) => html`<li><button type="button" class="found" aria-pressed=${String(ui.checkAt === x.key)} @click=${() => go(x)}><span>${x.label}</span><em>${note || (x.words ? plural(x.n, "word") : num(x.n))}</em></button>${ib("eye-slash", `Stop showing ${x.label}`, () => leave(x))}</li>`;
/* what to do about it: a word on it, and what could stand there instead at the place that is marked now */
const help = (k, x) => { const s = marked().l[marked().i], tip = tipFor(k, x.key), l = s?.tries || []; return tip || l.length ? html`<div class="instead">${tip ? html`<p>${tip}</p>` : ""}${l.length ? html`<div class="tries"><span>Try</span>${l.map((c) => html`<button type="button" class=${c.label === "Leave it out" ? "none" : ""} @click=${() => { tryMark(c); run(); }}>${c.label}</button>`)}</div>` : ""}</div>` : ""; };
const kindOf = (key) => res?.groups.find((g) => g.items.some((x) => x.key === key))?.k;
const list = (groups, go, note) => groups.map((g) => { const on = open.has(g.k), all = more.has(g.k), l = all ? g.items : g.items.slice(0, 10); return html`<section class="kind"><button type="button" class="kind-h" aria-expanded=${String(on)} @click=${() => { on ? open.delete(g.k) : open.add(g.k); draw(); }}>${icon(on ? "caret-down" : "caret-right")}<strong>${g.title}</strong><em>${g.items.length}</em></button>${on ? html`<p class="hint">${g.why}</p><ul>${l.map((x) => html`${row(x, go, note?.(x))}${!note && !phone() && ui.checkAt === x.key && x.key.slice(0, 5) !== "twice" ? html`<li>${help(g.k, x)}</li>` : ""}`)}</ul>${g.items.length > l.length ? btn(`Show ${g.items.length - l.length} more`, () => { more.add(g.k); draw(); }, { k: "quiet" }) : ""}` : ""}</section>`; });
const left = () => { const f = [...fine()]; return f.length ? html`<section class="kind"><button type="button" class="kind-h" aria-expanded=${String(open.has("fine"))} @click=${() => { open.has("fine") ? open.delete("fine") : open.add("fine"); draw(); }}>${icon(open.has("fine") ? "caret-down" : "caret-right")}<strong>Hidden</strong><em>${f.length}</em></button>${open.has("fine") ? html`<p class="hint">These don't show up in this project anymore, for either of you.</p><ul>${f.map((x) => html`<li><span class="found">${key(x)}</span>${btn("Show again", () => { const s = fine(); s.delete(x); setFine(s); }, { k: "quiet" })}</li>`)}</ul>` : ""}</section>` : ""; };
/* one card for each thing that doesn't fit, with every place it's said */
const WHAT = { eyes: "eye color", hair: "hair color", age: "age", name: "name" };
const seeIt = (x) => { pickPage(x.page); ui.checkAt = ""; endMarks(); if (phone()) ui.sheet = false; setTimeout(() => openHunt(x.t), 60); draw(); };
const oddCard = (x) => html`<li class="clash"><div class="clash-h"><strong>${x.k === "name" ? `Is “${x.name}” meant to be ${x.right.replace(/(^|[\s-])\p{Ll}/gu, (c) => c.toUpperCase())}?` : `${x.name}'s ${WHAT[x.k]}`}</strong>${ib("eye-slash", x.k === "name" ? `Stop showing ${x.name}` : `Stop showing ${x.name}'s ${WHAT[x.k]}`, () => leave(x))}</div>
  <ul>${x.l.map((y) => html`<li><button type="button" class="found" @click=${() => (y.page ? seeIt(y) : go("cast", { char: x.id, look: get(sp.looks, `${x.id}|${ui.proj}`)?.id || "", charEdit: "" }))}><span>${x.k === "name" ? "" : html`<b>${y.say}</b> `}${y.page ? `in ${str(get(sp.pages, y.page)?.title) || "Untitled"}` : "on their character page"}</span>${y.n > 1 ? html`<em>${y.n} times</em>` : ""}</button></li>`)}</ul></li>`;
const oddList = () => !odd || odd.proj !== ui.proj ? html`<p>Reading all your sections…</p>` : !sp.cast.size ? html`<p>Once you've added your characters, this compares what the story says about them.</p>` : odd.l.length ? html`<ul class="clashes">${odd.l.map(oddCard)}</ul>` : html`<p>Nothing contradicts itself so far.</p>`;
export const checkTab = () => {
  const p = get(sp.pages, ui.page), top = html`<header class="check-h">${icon("list-magnifying-glass")}<h3>Editing check</h3>${ib("x", "Close the editing check", shutCheck)}</header>`;
  if (ui.view !== "write" || !p) return html`${top}<p>Open a section to check it.</p>`;
  if (of !== ui.page || (ui.checkAll && whole?.proj !== ui.proj) || (ui.checkWho && odd?.proj !== ui.proj)) soon();
  const body = ui.checkWho ? oddList() : ui.checkAll ? whole && whole.proj === ui.proj ? html`${whole.groups.length ? list(whole.groups, (x) => { const here = x.pages.includes(ui.page) ? ui.page : x.pages[0]; pickPage(here); ui.checkAt = ""; ui.sheet = false; setTimeout(() => openHunt(x.label), 60); draw(); }, (x) => (x.pages.length > 1 ? `${num(x.n)} in ${x.pages.length} sections` : num(x.n))) : html`<p>Nothing stands out across the whole project.</p>`}<h4>Section by section</h4><ul class="secs">${whole.each.map(({ p: { id }, res: r }) => html`<li><button type="button" class="found" @click=${() => { ui.checkAll = false; ui.checkAt = ""; endMarks(); pickPage(id); draw(); soon(); }}><span>${str(get(sp.pages, id)?.title) || "Untitled"}</span><em>${r.words ? (r.n ? plural(r.n, "thing") + " to look at" : "Nothing to look at") : "Empty"}</em></button></li>`)}</ul>` : html`<p>Reading all your sections…</p>`
    : !res || of !== ui.page ? html`<p>Reading this section…</p>` : !res.words ? html`<p>There's nothing to check yet. Once you've written something here, open this again.</p>` : html`${beat(res.beat)}${res.groups.length ? list(res.groups, show) : html`<p>Nothing stands out in this section.</p>`}`;
  return html`${top}${seg("What to check", ui.checkWho ? "who" : ui.checkAll ? "all" : "one", [["one", "This section"], ["all", "Whole project"], ["who", "Characters"]], (v) => { ui.checkAll = v === "all"; ui.checkWho = v === "who"; more.clear(); if (v !== "one") { ui.checkAt = ""; endMarks(); } draw(); setTimeout(run, 30); })}
    <p class="hint">${ui.checkWho ? html`This compares the eye color, hair color and age of your characters across the whole story, and finds names that are spelled two ways. ` : ""}These are only suggestions, and nothing in your text changes by itself. If you meant to write something that way, ${phone() ? "tap" : "click"} ${icon("eye-slash")} and it won't come up again.</p>${body}${left()}`;
};
export const checkBar = () => {
  if (!checking() || (phone() ? ui.sheet : !ui.checkAt)) return "";
  const x = ui.checkAt && itemOf(ui.checkAt), m = marked(), s = m.l[m.i];
  return html`<div class="hunt check-bar" role="region" aria-label="Editing check"><div>${phone() ? ib("list-magnifying-glass", "Back to the list", () => { ui.sheet = true; draw(); }) : icon("list-magnifying-glass")}<strong>${x ? x.label : "Editing check"}</strong>
    ${x && m.l.length ? html`${s?.fix !== undefined ? btn("Fix it", () => { fixMark(); run(); }, { k: "main" }) : ""}<span class="n" role="status">${m.i + 1} of ${m.l.length}</span>${ib("caret-up", "The one before", () => stepMarks(-1), { hold: true, off: m.l.length < 2 })}${ib("caret-down", "The next one", () => stepMarks(1), { hold: true, off: m.l.length < 2 })}` : ""}${ib("x", phone() ? "Close the editing check" : "Stop marking this", () => { if (phone()) shutCheck(); else { ui.checkAt = ""; endMarks(true); draw(); } })}</div>${x && phone() ? help(kindOf(x.key), x) : ""}</div>`;
};
