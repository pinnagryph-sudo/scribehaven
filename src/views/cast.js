import { undoGone } from "../trash.js";
import { html, icon, btn, ib, live, field, area, album, face, pick, menu, seg, sure, files, plural, realityName, empty, shots, repeat } from "../ui.js";
import { S, sp, ui, draw, go, add, put, get, list, drop, uid, hue, str, text, ask, pagesOf, pickProject, pickPage, save } from "../store.js";
import { picsOf, addFiles } from "../media.js";
import { LOOKS, STYLES, personName, personIdea } from "../content/world.js";
import { learnNames, repaint, whoIsIn } from "../editor.js";
import { TYPES } from "./ties.js";
import { parts, setParts, house, housePeople, lastNames, flat } from "../names.js";
import { offer, isPrivate } from "./give.js";
import { momentsOf } from "./timeline.js";
import { cardsOf } from "./plot.js";

const idea = (k) => (v) => personIdea(k, v);
const KEYS = { personality: "Personality", voice: "Voice", wants: "Wants", fears: "Fears", secret: "Secret", flaw: "Flaw", quirk: "Habit" };
export const looksOf = (c) => list(sp.looks).filter((l) => l.char === c);
/* every reality there is: one for each project, and those people made up themselves */
export const realities = () => { const m = new Map(); for (const l of list(sp.looks)) { const n = realityName(l); m.set(n.toLowerCase(), n); } return [...m.values()].sort((a, b) => a.localeCompare(b)); };
export const matches = (c, q) => {
  const hay = (o) => Object.values({ ...o, from: "" }).filter((v) => typeof v === "string").join(" ").toLowerCase(), w = q.toLowerCase().split(/\s+/).filter(Boolean);
  const own = hay({ ...c, cover: "", id: "" }) + " " + text(c.id, "notes").toString().toLowerCase(), l = looksOf(c.id), all = (h) => w.every((x) => h.includes(x));
  const hit = l.filter((k) => { const h = (hay({ ...k, id: "", char: "", cover: "", proj: "" }) + " " + realityName(k) + " " + text(k.id, "notes").toString()).toLowerCase(); return w.length && (all(h) || (all(own + " " + h) && !all(own))); });
  return !w.length || all(own) || hit.length || w.every((x) => (own + l.map((k) => hay(k) + realityName(k).toLowerCase()).join(" ")).includes(x)) ? { hit } : null;
};
export const newChar = (name = "", more = {}) => { const id = add(sp.cast, { name, ...more }); go("cast", { char: id, look: "", charEdit: id }); };
export const addReality = (c) => { const have = new Set(looksOf(c).map((l) => l.proj)), free = list(sp.projects).filter((p) => !have.has(p.id)); ask({ title: "Where else do they appear?", line: "Pick a project, or make up a reality, such as a modern AU.", choose: [...free.map((p) => [p.id, p.title]), ["~", "A reality of its own"]], input: "", ph: "Its name, if it's one of its own", ok: "Add it", done: (n, p) => { const own = p === "~" || !p, k = own ? "~" + uid() : p; put(sp.looks, `${c}|${k}`, { char: c, proj: k, title: own ? n.trim() || "Another reality" : "", order: Date.now() }); ui.look = `${c}|${k}`; ui.charEdit = c; draw(); } }); };

const sheetOf = (c) => {
  const looks = looksOf(c.id), l = get(sp.looks, ui.look), at = l?.char === c.id ? l : null, own = at ? at.proj : "";
  const cover = at ? at.cover || c.cover : c.cover, pics = (s) => picsOf(c.id, (m) => m.section === s && (m.proj || "") === own);
  const secs = [...new Set([...LOOKS, ...picsOf(c.id, (m) => (m.proj || "") === own).map((m) => m.section || "Portraits")])];
  const setCover = () => files("image/png,image/jpeg,image/webp,image/gif", false, async (f) => { const [id] = await addFiles(f, { owner: c.id, proj: own, section: "Portraits" }); if (id) put(at ? sp.looks : sp.cast, at ? at.id : c.id, { cover: id }); });
  const ties = list(sp.ties).filter((t) => t.a === c.id || t.b === c.id);
  const pn = parts(c), kin = pn.last ? housePeople(house(pn.last)) : [], half = (k, label) => html`<label class="f"><span>${label}</span><span class="fi"><input maxlength="60" .value=${live(pn[k])} @input=${(e) => setParts(c, { [k]: e.target.value })} /></span></label>`;
  const editing = ui.charEdit === c.id, edit = (on) => () => { ui.charEdit = on ? c.id : ""; if (!on) learnNames() && repaint(); draw(); document.querySelector("#main")?.scrollTo(0, 0); };
  const top = html`<div class="row"><button type="button" class="b quiet" @click=${() => { ui.char = ui.look = ui.charEdit = ""; learnNames() && repaint(); draw(); }}>${icon("caret-left")}Everyone</button><span class="gap"></span>${editing ? btn("Done", edit(false), { k: "main", i: "check" }) : btn("Edit", edit(true), { k: "main", i: "pencil-line" })}${isPrivate() ? btn("Share a copy", () => offer("cast", c.id), { i: "users-three" }) : ""}${menu("ch", "More", [["Show in the relationship map", () => go("ties", { tie: { sel: c.id } })], ["Delete", () => sure(`Delete ${c.name || "this character"}?`, "Their photos, realities and relationships are deleted too. You can restore all of it from Recently deleted for 30 days.", "Delete", () => { drop("cast", c.id); ui.char = ""; undoGone("cast", c.id); }), true]])}</div>`;
  const bonds = html`<h3>Relationships</h3>${ties.length ? html`<ul class="rows">${ties.map((t) => { const o = get(sp.cast, t.a === c.id ? t.b : t.a); return o ? html`<li><button type="button" class="line" @click=${() => { ui.char = o.id; ui.look = ""; draw(); }}>${face(o.cover, o.name, "", hue(o.id))}<span><strong>${o.name || "No name"}</strong><small class="tie-i" style=${"--c:" + (TYPES[t.type] || TYPES.other).c}>${icon((TYPES[t.type] || TYPES.other).i)}${tieWords(t, c.id)}${t.proj ? ` · in ${get(sp.looks, `${c.id}|${t.proj}`) ? realityName(get(sp.looks, `${c.id}|${t.proj}`)) : get(sp.projects, t.proj)?.title || "one reality"}` : ""}</small></span></button></li>` : ""; })}</ul>` : html`<p>None yet.</p>`}${btn("Open the relationship map", () => go("ties", { tie: { sel: c.id } }), { i: "tree-structure", k: "quiet" })}`;
  const tabs = html`<div class="tabs" role="group" aria-label="Realities"><button type="button" aria-pressed=${String(!at)} @click=${() => { ui.look = ""; draw(); }}>Main version</button>${looks.map((k) => html`<button type="button" aria-pressed=${String(at?.id === k.id)} @click=${() => { ui.look = k.id; draw(); }}>${realityName(k)}</button>`)}<button type="button" class="plus" @click=${() => addReality(c.id)}>${icon("plus")}Another reality</button></div>`;
  if (!editing) {
    const v = (k) => str(at?.[k]).trim() || str(c[k]).trim(), name = str(at?.alias).trim() || str(c.name).trim() || "No name", real = str(c.name).trim(), notes = [at && text(at.id, "notes").toString().trim(), text(c.id, "notes").toString().trim()].filter(Boolean).join("\n\n");
    const l = [["Looks", v("look"), 1], at && ["What is different here", str(at.change).trim(), 1], ...Object.entries(KEYS).map(([k, n]) => [n, str(c[k]).trim()]), ["Also called", [at?.alias && real !== name ? real : "", str(c.nicks).trim()].filter(Boolean).join(", ")], ["Written by", str(c.writer).trim()], ["Notes", notes, 1]].filter((x) => x && x[1]), shown = secs.filter((s) => pics(s).length);
    return html`<div class="page person profile">${top}
      <header class="who"><button type="button" class="portrait" aria-label="Choose a portrait" @click=${setCover}>${face(cover, c.name, "xl", hue(c.id))}</button><div><h1>${name}</h1><p>${[v("role"), str(c.pronouns), v("age"), str(c.species)].filter(Boolean).join(" · ")}</p></div></header>
      ${looks.length ? tabs : ""}
      ${l.length ? html`<dl class="facts">${l.map(([k, x, long]) => html`<div class=${long ? "long" : ""}><dt>${k}</dt><dd>${x}</dd></div>`)}</dl>` : html`<p>Nothing is filled in yet. Tap Edit to add looks, personality, secrets and notes.</p>`}
      ${bonds}<h3>Photos${at ? ` in ${realityName(at)}` : ""}</h3>${(shown.length ? shown : ["Portraits"]).map((s) => album(s, pics(s), { owner: c.id, proj: own, section: s }))}
      ${cardsOf(c.id)}${momentsOf(c.id)}<h3>Where they appear</h3>${appears(c.id)}</div>`;
  }
  return html`<div class="page person">${top}
    <header class="who"><button type="button" class="portrait" aria-label="Choose a portrait" @click=${setCover}>${face(cover, c.name, "xl", hue(c.id))}</button><div><input class="name" aria-label="Name" placeholder="Their name" .value=${live(str(c.name))} @input=${(e) => put(sp.cast, c.id, { name: e.target.value.slice(0, 80) })} />
      <div class="row">${btn(c.name ? "Another name" : "Suggest a name", () => put(sp.cast, c.id, { name: personName(ui.nameStyle) }), { i: "dice-five", k: "quiet" })}${pick("Style of name", ui.nameStyle || "", Object.entries(STYLES), (v) => { ui.nameStyle = v; draw(); }, { quiet: true })}</div><p>${[c.role, c.pronouns, c.age].filter(Boolean).join(" · ")}</p></div></header>
    ${tabs}
    ${at ? html`<p class="hint">${c.name || "This character"} in ${realityName(at)}. Empty fields are taken from the main version.</p>
      <div class="grid">${at.title ? field(sp.looks, at.id, "title", "Name of this reality") : ""}${field(sp.looks, at.id, "alias", "Goes by", { ph: str(c.name) })}${field(sp.looks, at.id, "role", "Role", { ph: str(c.role) })}${field(sp.looks, at.id, "age", "Age", { ph: str(c.age) })}</div>${field(sp.looks, at.id, "look", "Looks", { ph: str(c.look) || "Hair, eyes, what they wear here", k: "wide" })}${field(sp.looks, at.id, "change", "What is different here", { ph: "She never left the city", k: "wide" })}${area(at.id, "notes", "Notes for this reality", "Things that only apply in this reality")}` : html`
      <div class="grid">${half("first", "First name")}${half("last", "Last name")}</div>${pn.last ? html`<label class="check"><input type="checkbox" .checked=${live(pn.swap)} @change=${(e) => setParts(c, { swap: e.target.checked })} />Last name comes first (${pn.last} ${pn.first})</label>${kin.length > 1 ? btn(`Everyone named ${pn.last} (${kin.length})`, () => { ui.char = ui.look = ui.find = ui.real = ""; ui.last = pn.last; learnNames() && repaint(); draw(); }, { i: "users-three", k: "quiet" }) : ""}` : ""}
      <div class="grid">${field(sp.cast, c.id, "nicks", "Also called", { ph: "Nicknames, with commas between them" })}${field(sp.cast, c.id, "role", "Role", { ph: "Heroine, rival, narrator", roll: idea("role") })}${field(sp.cast, c.id, "pronouns", "Pronouns")}${field(sp.cast, c.id, "age", "Age")}${field(sp.cast, c.id, "species", "Kind", { ph: "Human, fae, android" })}${field(sp.cast, c.id, "writer", "Written by", { ph: "Who writes them" })}</div>
      ${field(sp.cast, c.id, "look", "Looks", { ph: "What someone notices first", k: "wide", roll: idea("look") })}<div class="grid">${Object.entries(KEYS).map(([k, n]) => field(sp.cast, c.id, k, n, { roll: idea(k) }))}</div><div class="row">${btn("Fill empty fields", () => { const o = {}; for (const k of ["role", "age", "look", ...Object.keys(KEYS)]) if (!str(c[k])) o[k] = personIdea(k); if (!c.name) o.name = personName(ui.nameStyle); put(sp.cast, c.id, o); }, { i: "dice-five", k: "quiet" })}</div>${area(c.id, "notes", "Notes", "Backstory, habits, things to remember")}`}
    <h3>Photos ${at ? `in ${realityName(at)}` : ""}</h3>${secs.map((s) => album(s, pics(s), { owner: c.id, proj: own, section: s }))}
    ${btn("Another photo section", () => ask({ title: "A new photo section", input: "", ph: "Tattoos, childhood, horses", ok: "Choose photos", done: (n) => n.trim() && files("image/png,image/jpeg,image/webp,image/gif", true, (f) => addFiles(f, { owner: c.id, proj: own, section: n.trim().slice(0, 60) })) }), { i: "plus", k: "quiet" })}
    ${at ? html`<div class="row">${btn("Remove this reality", () => sure(`Remove ${realityName(at)}?`, `This only deletes this version of ${c.name || "the character"}, not the character.`, "Remove it", () => { sp.looks.delete(at.id); ui.look = ""; }), { k: "quiet bad" })}</div>` : html`${bonds}
      <h3>Where they appear</h3>${appears(c.id)}`}
  </div>`;
};
/* what the other one is to "me", for a list under their name */
export const tieWords = (t, me) => { const k = TYPES[t.type] || TYPES.other; return str(t.label) || (t.b === me && k.as?.[1]) || k.as?.[0] || k.name; };
let seenIn = { id: "", at: 0, l: [] };
const appears = (id) => {
  if (seenIn.id !== id || Date.now() - seenIn.at > 4000) { learnNames(); seenIn = { id, at: Date.now(), l: list(sp.pages).filter((p) => whoIsIn(p.id).has(id)) }; }
  return seenIn.l.length ? html`<ul class="rows">${seenIn.l.slice(0, 40).map((p) => html`<li><button type="button" class="line" @click=${() => { pickProject(p.proj); pickPage(p.id); go("write"); }}><span><strong>${p.title}</strong><small>${get(sp.projects, p.proj)?.title}</small></span></button></li>`)}</ul>` : html`<p>Not mentioned in any section yet.</p>`;
};
export const cast = () => {
  const c = get(sp.cast, ui.char); if (c) return sheetOf(c); ui.charEdit = "";
  const all = list(sp.cast), q = ui.find || "", re = ui.real || "", rs = realities(), ls = lastNames(), la = ls.find((x) => flat(x.name) === flat(ui.last || "")) ? ui.last : "", inn = la ? new Set(housePeople(house(la)).map((c) => c.id)) : null;
  const l = all.map((x) => ({ x, m: matches(x, q) })).filter((o) => o.m && (!inn || inn.has(o.x.id)) && (!re || looksOf(o.x.id).some((k) => realityName(k) === re)));
  return html`<div class="page"><header class="hello"><div><h1>Characters</h1><p>Give a character a different look, name, role and photos for each project or reality.</p></div>${all.length ? btn("New character", () => newChar(), { k: "main", i: "plus" }) : ""}</header>
    ${all.length ? html`<div class="row search"><input type="search" aria-label="Search characters" placeholder="Search names, looks, secrets, realities" .value=${live(q)} @input=${(e) => { ui.find = e.target.value; draw(); }} />${rs.length ? pick("Reality", re, [["", "Every reality"], ...rs.map((r) => [r, r])], (v) => { ui.real = v; draw(); }, { quiet: true }) : ""}${ls.some((x) => x.l.length > 1) || la ? pick("Last name", la, [["", "Every last name"], ...ls.map((x) => [x.name, `${x.name} (${x.l.length})`])], (v) => { ui.last = v; draw(); }, { quiet: true }) : ""}</div>
    <ul class="faces">${repeat(l, (o) => o.x.id, ({ x, m }) => { const k = looksOf(x.id), at = re ? k.find((v) => realityName(v) === re) : m.hit[0]; return html`<li><button type="button" class="line" @click=${() => { ui.char = x.id; ui.look = at?.id || ""; draw(); }}>${face(at?.cover || x.cover, x.name, "l", hue(x.id))}<span><strong>${at?.alias || x.name || "No name"}</strong><small>${at?.role || x.role || ""}</small></span></button>${k.length ? html`<div class="chips">${k.map((v) => html`<button type="button" class=${m.hit.includes(v) || realityName(v) === re ? "on" : ""} @click=${() => { ui.char = x.id; ui.look = v.id; draw(); }}>${realityName(v)}</button>`)}</div>` : ""}</li>`; })}</ul>${l.length ? "" : html`<p>Nobody fits “${q || re || la}”. Try fewer words.</p>`}` : empty("Who is this story about?", "Add a character with just a name and fill in the rest whenever you want.", btn("New character", () => newChar(), { k: "main", i: "plus" }), "people")}</div>`;
};
