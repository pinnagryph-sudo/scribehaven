/* Many files into one story, and several projects into one. */
import { html, btn, ib, icon, pick, plural, live, files } from "../ui.js";
import { sp, ui, draw, list, get, add, pagesOf, words, pickProject, pickPage, go, toast, str } from "../store.js";
import { bring, readFile, putParts, TAKES } from "../bring.js";
import { joinProjects } from "../join.js";

const nat = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
const bare = (n) => n.replace(/\.\w+$/, "");
/* "Moon Pack ch 1", "Moon Pack ch 2": the story is probably called Moon Pack */
export const common = (names) => {
  if (names.length < 2) return names[0] || "";
  let p = names[0]; for (const n of names) while (!n.toLowerCase().startsWith(p.toLowerCase())) p = p.slice(0, -1);
  if (names.some((n) => /[\p{L}\p{N}]/u.test(n[p.length] || "") && /[\p{L}\p{N}]$/u.test(p))) p = p.replace(/[\p{L}\p{N}]+$/u, "");
  p = p.replace(/[\s\-–_.,:#(]+$/, "").replace(/[\s\-–_.,:#(]*\b(chapters?|chap|ch|parts?|pt|scenes?|book|vol|volume)$/i, "").replace(/[\s\-–_.,:#(]+$/, "");
  return p.length > 2 ? p : "";
};
const OTHER = /\.(haven|duology|json)$/i;
/* the way in for every "Import" button */
export const importFiles = (where = "") => files(TAKES, true, (f) => take(f, where));
export const take = async (l, where = "") => {
  const other = l.filter((f) => OTHER.test(f.name)), story = l.filter((f) => !OTHER.test(f.name)).sort((a, b) => nat(a.name, b.name));
  if (other.length) await bring(other);
  if (!story.length) return;
  const have = list(sp.projects).some((p) => words(p.id));
  if (story.length === 1 && (where || !have)) return bring(story, where);
  ui.load = { l: story.map((f) => ({ f, name: bare(f.name) })), to: where || "+", title: common(story.map((f) => bare(f.name))) || (story.length === 1 ? bare(story[0].name) : ""), cut: "heads", same: true, at: 0 };
  draw();
};
const run = async () => {
  const o = ui.load, bad = []; let proj = o.to === "+" || o.to === "each" ? "" : o.to, first = "", n = 0, done = 0;
  for (const { f, name } of o.l) {
    o.at++; draw();
    let r; try { r = await readFile(f, { same: o.same }); } catch (e) { console.warn(e); r = { why: `${f.name} couldn't be opened. It may be damaged or locked with a password.` }; }
    if (!r.parts?.length) { bad.push(r.why || `There is no text in ${f.name}.`); continue; }
    if (!proj || o.to === "each") proj = add(sp.projects, { title: ((o.to === "each" ? r.title : o.title.trim()) || r.title || name).slice(0, 120), genre: "", about: "" });
    const ids = putParts(proj, r.parts, name, o.cut === "file" || o.to === "each" ? o.cut : "heads"); first ||= ids[0]; n += ids.length; done++;
  }
  ui.load = null;
  if (first) { pickProject(get(sp.pages, first).proj); pickPage(first); go("write", { page: first, proj: ui.proj }); }
  toast([done === 1 && o.l.length === 1 ? `Imported ${o.l[0].f.name}. ${n === 1 ? "It has one section." : `It has ${n} sections.`}` : done ? `Imported ${plural(done, "file")} as ${plural(n, "section")}.` : "", ...bad].filter(Boolean).join(" "));
};
export const loadBox = () => {
  const o = ui.load; if (!o) return "";
  const shut = () => { if (!o.at) { ui.load = null; draw(); } }, many = o.l.length > 1, set = (x) => { Object.assign(o, x); draw(); };
  const move = (i, d) => { const [x] = o.l.splice(i, 1); o.l.splice(i + d, 0, x); draw(); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><form class="dlg" role="dialog" aria-modal="true" aria-label="Import" @submit=${(e) => { e.preventDefault(); if (!o.at) run(); }}>
    <header><h2>Import ${many ? `${o.l.length} files` : `“${o.l[0].name}”`}</h2>${ib("x", "Close", shut)}</header>
    ${pick("Put them in", o.to, [["+", many ? "One new project" : "A new project"], ...list(sp.projects).map((p) => [p.id, str(p.title) || "Untitled"]), ...(many ? [["each", "A new project for each file"]] : [])], (v) => set({ to: v }))}
    ${o.to === "+" ? html`<label class="f"><span>Title of the project</span><input maxlength="120" placeholder=${o.l[0].name} .value=${live(o.title)} @input=${(e) => { o.title = e.target.value; }} /></label>` : ""}
    ${many ? html`<div class="f"><span>In this order</span><ol class="order">${o.l.map((x, i) => html`<li><span>${x.name}</span>${ib("arrow-up", `Move ${x.name} up`, () => move(i, -1), { off: !i })}${ib("arrow-down", `Move ${x.name} down`, () => move(i, 1), { off: i === o.l.length - 1 })}${ib("x", `Leave ${x.name} out`, () => { o.l.splice(i, 1); draw(); }, { off: o.l.length < 2 })}</li>`)}</ol></div>` : ""}
    ${pick("Sections", o.cut, [["heads", "One for each chapter heading"], ["file", many ? "One for each file" : "Only one"]], (v) => set({ cut: v }))}
    <label class="tick"><input type="checkbox" .checked=${o.same} @change=${(e) => set({ same: e.target.checked })} /><span>Give them all the same look <small>They'll use the project's font, size and spacing. Bold and italics won't change.</small></span></label>
    <div class="row end"><button type="button" class="b quiet" ?disabled=${!!o.at} @click=${shut}>Cancel</button><button class="b main" ?disabled=${!!o.at}>${o.at ? `File ${Math.min(o.at, o.l.length)} of ${o.l.length}…` : "Import"}</button></div></form></div>`;
};
/* ---- several projects into one ---- */
export const startJoin = (id) => { ui.join = { into: id || ui.proj, on: new Set(), title: null }; draw(); };
export const joinBox = () => {
  const o = ui.join; if (!o) return "";
  const all = list(sp.projects); if (!all.some((p) => p.id === o.into)) o.into = all[0]?.id;
  const shut = () => { ui.join = null; draw(); }, main = get(sp.projects, o.into), others = all.filter((p) => p.id !== o.into).sort((a, b) => nat(str(a.title), str(b.title))), on = others.filter((p) => o.on.has(p.id));
  const go1 = (e) => { e.preventDefault(); if (!on.length) return; const t = (o.title ?? str(main.title)).trim(), n = on.length + 1; joinProjects(on.map((p) => p.id), o.into, t); ui.join = null; ui.map = ""; pickProject(o.into); go("write", { page: ui.page, proj: o.into }); toast(`Your ${n} projects are now one, called “${t || "Untitled"}”.`); };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><form class="dlg" role="dialog" aria-modal="true" aria-label="Join projects" @submit=${go1}><header><h2>Join projects</h2>${ib("x", "Close", shut)}</header>
    <p>All their sections go into one project, one after the other, along with the characters, relationships, world entries, photos and notes.</p>
    ${pick("Comes first", o.into, all.map((p) => [p.id, str(p.title) || "Untitled"]), (v) => { o.into = v; o.on.delete(v); o.title = null; draw(); })}
    ${others.length ? html`<fieldset class="along"><legend>Goes after it</legend>${others.map((p) => html`<label class="tick"><input type="checkbox" .checked=${live(o.on.has(p.id))} @change=${(e) => { e.target.checked ? o.on.add(p.id) : o.on.delete(p.id); draw(); }} /><span>${str(p.title) || "Untitled"} <small>${plural(pagesOf(p.id).length, "section")}, ${plural(words(p.id), "word")}</small></span></label>`)}</fieldset>` : html`<p>There is no other project in this space.</p>`}
    <label class="f"><span>Title of the new project</span><input maxlength="120" .value=${live(o.title ?? str(main?.title))} @input=${(e) => { o.title = e.target.value; }} /></label>
    <p class="hint">This joins them for everyone in this space. You can move the sections around afterwards.</p>
    <div class="row end"><button type="button" class="b quiet" @click=${shut}>Cancel</button><button class="b main" ?disabled=${!on.length}>${on.length ? `Join ${on.length + 1} projects` : "Join"}</button></div></form></div>`;
};
