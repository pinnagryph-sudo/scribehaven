import { undoGone } from "../trash.js";
import { promptText, html, icon, btn, ib, live, field, area, album, face, pick, menu, sure, empty, files } from "../ui.js";
import { sp, ui, draw, go, add, put, get, list, drop, str, text, ask, toast } from "../store.js";
import { picsOf, addFiles } from "../media.js";
import { KINDS, SPARKS, idea, spark } from "../content/world.js";
import { relations } from "../content/between.js";
import { GENRES, genreName, partsOf, roll, reroll, say, ready, omega, omegaRules, OWN_GENRES, mine, fits, isAdult, grownUps } from "../content/prompts.js";
import { useSpark } from "./desk.js";
import { out, bible } from "../files.js";
import { offer, isPrivate } from "./give.js";
import { TYPES } from "./ties.js";

const fresh = (kind, full) => { const k = KINDS[kind], o = { kind, name: full ? k.name() : "", proj: "" }; if (full) for (const f in k.f) o["f:" + f] = idea(kind, f); go("world", { world: add(sp.world, o), kind: ui.kind }); };
const entry = (w) => {
  const k = KINDS[w.kind] || KINDS.Place, extra = Object.keys(w).filter((x) => x.startsWith("f:") && !(x.slice(2) in k.f));
  return html`<div class="page person"><div class="row"><button type="button" class="b quiet" @click=${() => { ui.world = ""; draw(); }}>${icon("caret-left")}The world</button><span class="gap"></span>${isPrivate() ? btn("Share a copy", () => offer("world", w.id), { i: "users-three" }) : ""}${menu("we", "More", [["Delete", () => sure(`Delete ${w.name || "this entry"}?`, "It stays in Recently deleted for 30 days, for everyone in this space.", "Delete", () => { drop("world", w.id); ui.world = ""; undoGone("world", w.id); }), true]])}</div>
    <header class="who"><button type="button" class="portrait" aria-label="Choose a picture" @click=${() => files("image/png,image/jpeg,image/webp,image/gif", false, async (f) => { const [id] = await addFiles(f, { owner: w.id, section: k.pics[0] }); if (id) put(sp.world, w.id, { cover: id }); })}>${w.cover ? face(w.cover, w.name, "xl") : html`<span class="face xl">${icon(k.icon)}</span>`}</button><div><input class="name" aria-label="Name" placeholder="Its name" .value=${live(str(w.name))} @input=${(e) => put(sp.world, w.id, { name: e.target.value.slice(0, 80) })} /><div class="row"><span>${w.kind}</span>${btn("Another name", () => put(sp.world, w.id, { name: k.name() }), { i: "dice-five", k: "quiet" })}</div></div></header>
    ${pick("Belongs to", w.proj || "", [["", "Every project"], ...list(sp.projects).map((p) => [p.id, p.title])], (v) => put(sp.world, w.id, { proj: v }))}
    <div class="grid">${Object.keys(k.f).map((f) => field(sp.world, w.id, "f:" + f, f, { roll: (v) => idea(w.kind, f, v) }))}${extra.map((f) => field(sp.world, w.id, f, f.slice(2)))}</div>
    <div class="row">${btn("Fill empty fields", () => { const o = {}; for (const f in k.f) if (!w["f:" + f]) o["f:" + f] = idea(w.kind, f); if (!w.name) o.name = k.name(); put(sp.world, w.id, o); }, { i: "dice-five", k: "quiet" })}${btn("A field of your own", () => ask({ title: "What should it be called?", input: "", ph: "Currency, smell, first king", ok: "Add it", done: (n) => n.trim() && put(sp.world, w.id, { ["f:" + n.trim().slice(0, 40)]: "" }) }), { i: "plus", k: "quiet" })}</div>
    ${area(w.id, "notes", "Notes", "History, laws, details to remember")}<h3>Photos</h3>${[...new Set([...k.pics, ...picsOf(w.id).map((m) => m.section)])].map((s) => album(s, picsOf(w.id, (m) => m.section === s), { owner: w.id, section: s }))}</div>`;
};
export const world = () => {
  const w = get(sp.world, ui.world); if (w) return entry(w);
  const all = list(sp.world), q = (ui.find || "").toLowerCase(), l = all.filter((x) => (!ui.kind || x.kind === ui.kind) && (!q || (Object.values(x).filter((v) => typeof v === "string").join(" ") + text(x.id, "notes").toString()).toLowerCase().includes(q)));
  return html`<div class="page"><header class="hello"><div><h1>The world</h1><p>Tap a type to create an entry with ideas filled in. You can change all of it.</p></div>${all.length || list(sp.cast).length ? btn("Story sparks", () => go("prompts", { sparks: true }), { i: "sparkle", k: "quiet" }) : ""}${all.length ? btn("Download as a book", () => out(bible(""), "docx", "book"), { i: "download-simple", k: "quiet" }) : ""}</header>
    <ul class="kinds">${Object.entries(KINDS).map(([k, v]) => html`<li><button type="button" @click=${() => fresh(k, true)}>${icon(v.icon)}<span>${k}</span></button></li>`)}</ul>
    ${all.length ? html`<div class="row search"><input type="search" aria-label="Search the world" placeholder="Search the world" .value=${live(ui.find || "")} @input=${(e) => { ui.find = e.target.value; draw(); }} />${pick("Kind", ui.kind || "", [["", "Everything"], ...Object.keys(KINDS).map((k) => [k, k])], (v) => { ui.kind = v; draw(); }, { quiet: true })}${btn("Empty entry", () => fresh(ui.kind || "Place", false), { i: "plus", k: "quiet" })}</div>
    <ul class="faces">${l.map((x) => html`<li><button type="button" class="line" @click=${() => { ui.world = x.id; draw(); }}>${x.cover ? face(x.cover, x.name, "l") : html`<span class="face l">${icon(KINDS[x.kind]?.icon || "castle-turret")}</span>`}<span><strong>${x.name || "No name"}</strong><small>${x.kind}${x.proj ? ` · ${get(sp.projects, x.proj)?.title || ""}` : ""}</small></span></button></li>`)}</ul>${l.length ? "" : html`<p>No matches.</p>`}` : ""}</div>`;
};
/* ---- prompts ---- */
const tell = async (t) => { (await import("../people.js")).talk("Prompt: " + t); ui.sideTab = "chat"; toast("It's in the chat."); };
const keepIt = (t, genre) => { add(sp.links, { kind: "prompt", t, genre }); toast("It's under Kept, further down."); };
const kept = () => { const l = list(sp.links).filter((x) => x.kind === "prompt"); return l.length ? html`<h2>Kept</h2><ul class="rows">${l.map((x) => html`<li><div>${promptText(x.t)}</div>${ib("pencil-line", "Write it", () => useSpark(str(x.t), str(x.genre)))}${ib("copy", "Copy", () => navigator.clipboard?.writeText(x.t))}${ib("trash", "Remove", () => sp.links.delete(x.id))}</li>`)}</ul>` : ""; };
const share = (t, genre) => html`${btn("Write it", () => useSpark(t, genre), { i: "pencil-line" })}${btn("Send to the chat", () => tell(t), { i: "chat-circle" })}${btn("Keep it", () => keepIt(t, genre), { i: "push-pin" })}`;
let p = null, s = null, of = "";
const setRules = () => { let r = {}; try { r = JSON.parse(sp.meta.get("omega") || "{}"); } catch {} omegaRules(r); };
/* the characters a genre can use, with who they are to each other */
const FAR = /^(parent|adopted|sibling|twin|half|step|cousin|guard|mentor)$/;
const castFor = (genre) => {
  const looks = list(sp.looks), l = list(sp.cast).filter((c) => str(c.name).trim() && fits(genre, [str(c.age), ...looks.filter((k) => k.char === c.id).map((k) => str(k.age))], `${str(c.role)} ${str(c.species)}`)), on = new Map(l.map((c) => [c.id, c])), ties = list(sp.ties), apart = grownUps(genre);
  return l.map((c) => { const all = ties.filter((t) => t.a !== t.b && (t.a === c.id ? on.has(t.b) : t.b === c.id && on.has(t.a))), far = (t) => apart && FAR.test(t.type), id = (t) => (t.a === c.id ? t.b : t.a), no = new Set(all.filter(far).map(id));
    return { id: c.id, name: str(c.name).trim(), no, ties: all.filter((t) => !no.has(id(t))).map((t) => { const k = TYPES[t.type] || TYPES.other, w = t.b === c.id ? k.name : k.back || k.name; return { id: id(t), name: str(on.get(id(t)).name).trim(), type: t.type, how: str(t.label).trim() || (t.type === "other" ? "" : `${w[0].toLowerCase()}${w.slice(1)} ${str(c.name).trim()}`) }; }) }; });
};
/* sparks out of your own characters and places */
const sparks = () => {
  const cast = list(sp.cast), w = list(sp.world); if (of !== sp.code) { of = sp.code; s = null; }
  s ||= { ...spark(cast, w), only: "" };
  const g = s.genre || "", able = ready(), l = g && able ? castFor(g) : [], me = l.find((c) => c.id === s.who), who = me?.id || "", rest = l.filter((c) => c !== me && !me?.no.has(c.id)), rels = relations(grownUps(g));
  const inGenre = (genre, o = {}) => {
    setRules(); const n = { who: s.who, other: s.other, rel: s.rel, ...o }, all = castFor(genre), places = w.filter((x) => /^(Place|Tavern)$/.test(x.kind) && x.name).map((x) => str(x.name).trim()), a = all.find((c) => c.id === n.who);
    /* a choice that another genre or another character doesn't allow is let go */
    if (!a) n.who = ""; const b = all.find((c) => c.id === n.other); if (n.other !== "-" && (!b || b === a || a?.no.has(b.id))) n.other = ""; if (n.rel && n.rel !== "?" && !relations(grownUps(genre)).some(([k]) => k === n.rel)) n.rel = "";
    return { t: mine(genre, all, places, n), made: [], only: s.only, genre, ...n };
  };
  const next = (only) => { s = s.genre ? inGenre(s.genre) : { ...spark(cast, w, only, s.id), only }; draw(); };
  return html`<div class="row picks">${pick("Genre", g, [["", "Any genre"], ...(able ? OWN_GENRES : [])], (v) => { s = v ? inGenre(v) : { ...spark(cast, w, s.only), only: s.only, who: s.who, other: s.other, rel: s.rel }; draw(); })}${g ? (l.length ? pick("Who it's about", who, [["", "Anyone"], ...l.map((c) => [c.id, c.name])], (v) => { s = inGenre(s.genre, { who: v }); draw(); }) : "") : ""}${g && l.length > 1 ? pick("Who else is there", s.other || "", [["", "Anyone"], ["-", "Nobody else"], ...rest.map((c) => [c.id, c.name])], (v) => { s = inGenre(s.genre, { other: v }); draw(); }) : ""}${g && l.length > 1 && s.other !== "-" ? pick("Relationship", s.rel || "", [["", "As in my world"], ["?", "Surprise me"], ...rels], (v) => { s = inGenre(s.genre, { rel: v }); draw(); }) : ""}${g ? "" : pick("Kind of spark", s.only, [["", "Any kind"], ...SPARKS], next)}</div>
    ${!g && cast.length ? html`<p class="hint">Choose a genre to decide who it's about and what they are to each other.</p>` : g && s.rel && s.other !== "-" ? html`<p class="hint">This only counts for the prompt. Your relationships stay as they are.</p>` : ""}
    ${g && l.length < cast.length && grownUps(g) ? html`<p class="hint">${isAdult(g) ? "This genre only uses characters whose age is filled in and 18 or more." : "This genre leaves out characters under 18."}</p>` : ""}
    <blockquote class="spark-big" aria-live="polite">${promptText(s.t)}</blockquote>
    <div class="row">${btn("Another one", () => next(s.only), { k: "main", i: "dice-five" })}${share(s.t, genreName(g))}</div>
    ${s.made.length ? html`<h2>Not in your world yet</h2><p>The spark made these up. Add any you want to keep.</p><ul class="rows">${s.made.map((e) => html`<li><div><p>${e.name}</p><small>${e.kind === "cast" ? "Character" : e.kind}</small></div>${e.in ? html`<span class="hint">Added</span>` : btn("Add", () => { const { kind, ...o } = e; add(kind === "cast" ? sp.cast : sp.world, kind === "cast" ? o : { ...o, kind, proj: "" }); e.in = true; draw(); }, { i: "plus", k: "quiet" })}</li>`)}</ul>` : ""}`;
};
const byGenre = () => {
  if (!ready()) return html`<p>One moment…</p>`;
  setRules();
  p ||= roll(null, "fantasy");
  const set = (n) => { p = n; draw(); }, t = say(p), g = genreName(p.genre), o = omega(p.genre), rule = (k, v) => { const r = { ...o.now, [k]: v }; sp.meta.set("omega", JSON.stringify(r)); omegaRules(r); set(roll(p)); };
  return html`<div class="row">${pick("Genre", p.genre, GENRES, (v) => set(roll(p, v)))}</div>
    <blockquote class="spark-big" aria-live="polite">${promptText(t)}</blockquote>
    <div class="row">${btn("Roll again", () => set(roll(p)), { k: "main", i: "dice-five" })}${btn("Surprise me", () => set(roll({ use: p.use })), { i: "sparkle" })}${share(t, g)}</div>
    <ul class="rows parts">${partsOf(p).map(([k, n, v, free]) => html`<li class=${free && !p.use[k] ? "off" : ""}><div><small>${n}</small><p>${v || (k === "setting" ? "Included in “What happens”" : "None for this prompt")}</p></div>${free ? html`<label class="tick"><input type="checkbox" .checked=${!!p.use[k]} @change=${(e) => set({ ...p, use: { ...p.use, [k]: e.target.checked } })} />Use</label>` : ""}${ib(p.keep[k] ? "lock-simple" : "lock-simple-open", p.keep[k] ? `Unlock: ${n}` : `Lock: ${n}`, () => set({ ...p, keep: { ...p.keep, [k]: !p.keep[k] } }), { on: !!p.keep[k], off: !v })}${ib("dice-five", `Roll only: ${n}`, () => { const r = reroll(p, k); r ? set(r) : toast("“What happens” already includes a place. Unlock it first."); })}</li>`)}</ul>
    ${o ? html`<h2>Omegaverse rules</h2><p>Prompts in this space follow these settings.</p><div class="grid">${o.defs.map((d) => d.number ? html`<label class="f"><span>${d.label}</span><input type="number" min=${d.min} max=${d.max} .value=${String(o.now[d.key])} @change=${(e) => rule(d.key, Math.min(d.max, Math.max(d.min, +e.target.value || d.min)))} /></label>` : pick(d.label, o.now[d.key], d.options, (v) => rule(d.key, v)))}</div>` : ""}`;
};
export const prompts = () => html`<div class="page"><header class="hello"><div><h1>Prompts</h1><p>${ui.sparks ? "Ideas that use the characters and places you've made." : "Lock the parts you want to keep, then roll again."}</p></div></header>
  <div class="tabs" role="group" aria-label="Prompts">${[[false, "By genre"], [true, "From my world"]].map(([k, n]) => html`<button type="button" aria-pressed=${String(!!ui.sparks === k)} @click=${() => { ui.sparks = k; draw(); }}>${n}</button>`)}</div>
  ${ui.sparks ? sparks() : byGenre()}${kept()}</div>`;
