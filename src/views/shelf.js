/* The bookcase in the library: every project stands on the shelf with its spine to the front. A tap pulls it out and turns it, so the cover shows. */
import { S, sp, ui, draw, get, str, go, pickProject, pickPage, openSpace } from "../store.js";
import { html, icon, btn, ib, plural, when, num, menu } from "../ui.js";
import { artOf, coverOf, picture } from "../covers.js";
import { blobOf } from "../media.js";

/* photos from other spaces aren't loaded by the space that is open, so they are read from this device */
const photos = new Map();
const photoOf = (id) => { if (!photos.has(id)) { photos.set(id, ""); blobOf(id).then((b) => { if (b) { photos.set(id, URL.createObjectURL(b)); draw(); } }).catch(() => {}); } return photos.get(id); };
const seed = (p) => [...str(p.id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const TONES = ["var(--frame)", "color-mix(in srgb,var(--frame) 80%,#000)", "color-mix(in srgb,var(--frame) 86%,#fff)"];
const look = (p) => {
  if (p.cover) { const u = p.s.code === sp.code ? coverOf(p) : null, a = u ? u.style : photoOf(p.cover) && `background-image:url(${photoOf(p.cover)})`; if (a) return { photo: true, face: a, cls: p.titled ? " photo titled" : " photo", titled: p.titled, back: `${a.replace("background-image:", "background-image:linear-gradient(#0007,#0007),")};background-size:auto,auto 100%;background-position:0 0,left center;color:#fff` }; }
  const a = artOf(p); if (a && !p.cover) { const c = coverOf(p); return { face: `background-image:url("${picture(a)}");${c.style.slice(c.style.indexOf("color:"))}`, cls: " drawn", titled: true, back: `background:${a.b};color:${a.c}` }; }
  const t = TONES[seed(p) % 3]; return { face: `background:${t}`, cls: "", titled: true, back: `background:${t};color:var(--frame-ink)` };
};

/* a long story makes a thick book. The heights differ a little, like on a real shelf */
const small = () => innerWidth < 600;
const sizeOf = (p) => ({ w: Math.round(42 + Math.min(40, Math.sqrt(p.words || 0) / 7)), h: (small() ? 186 : 204) + ((seed(p) >>> 3) % 5) * 7 });
let pen; const fits = new Map();
/* the title as big as it fits, on one line or on two, and shortened if even that isn't enough */
const fit = (title, w, h) => {
  const face = getComputedStyle(document.documentElement).getPropertyValue("--face").trim() || "serif", key = [title, w, h, face].join("|"); if (fits.has(key)) return fits.get(key);
  pen ||= document.createElement("canvas").getContext("2d"); pen.font = `700 100px ${face}`; const len = (t) => pen.measureText(t).width / 100, room = h - 74, words = title.split(/\s+/);
  let r; for (let s = Math.min(22, Math.round(w * 0.46)); s >= 14 && !r; s--) if (len(title) * s <= room) r = [s, [title]];
  for (let s = Math.min(17, Math.floor((w - 12) / 2.3)); s >= 11 && !r; s--) for (let i = words.length - 1; i > 0; i--) { const a = words.slice(0, i).join(" "), b = words.slice(i).join(" "); if (len(a) * s <= room && len(b) * s <= room && (!r || Math.abs(len(a) - len(b)) < r[2])) r = [s, [a, b], Math.abs(len(a) - len(b))]; }
  if (!r) { let i = words.length; while (i > 1 && len(words.slice(0, i).join(" ")) * 12 > room) i--; const cut = (t) => { if (len(t) * 12 <= room) return t; while (t.length > 1 && len(t + "…") * 12 > room) t = t.slice(0, -1).trimEnd(); return t + "…"; }; r = [12, [cut(words.slice(0, i).join(" ")), cut(words.slice(i).join(" "))].filter(Boolean)]; }
  if (fits.size > 600) fits.clear(); if (document.fonts.status === "loaded") fits.set(key, r); return r;
};
/* k: how much bigger it is than on the shelf */
const back = (p, l, k = 1) => { const { w, h } = sizeOf(p), [s, t] = fit(p.title || "Untitled", w, h), kind = seed(p) % 4; return html`<span class=${`back b${kind}`} style=${`${l.back};width:${w * k}px;height:${h * k}px;--k:${k}`}><i></i><b style=${`font-size:${s * k}px`}>${t.map((x) => html`<span>${x}</span>`)}</b><i></i></span>`; };

const open = async (p) => { ui.pulled = null; if (p.s.code !== sp.code) await openSpace(p.s.code); pickProject(p.id); pickPage(ui.page); go("write"); };
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const spot = (k) => document.querySelector(`.case [data-k="${k}"]`);
/* where the book has to be so that its spine covers the one on the shelf. Its left edge is the hinge it turns around */
const path = (from, box, p, k) => { const { h } = sizeOf(p), at = `translate(${from.right - box.left}px,${from.top + from.height / 2 - box.top - box.height / 2}px)`, s = from.height / (h * k); return [{ transform: `${at} scale(${s}) rotateY(90deg)`, easing: "ease-out" }, { transform: `${at} translateY(-22px) scale(${s * 1.08}) rotateY(90deg)`, offset: 0.26, easing: "cubic-bezier(.4,0,.2,1)" }, { transform: "translate(0,0) scale(1) rotateY(20deg)" }]; };
const pull = (p, k) => { const from = spot(k).getBoundingClientRect(); ui.pop = ""; ui.pulled = { k }; draw(); let n = 0; const go1 = () => { const t = document.querySelector(".tome"); if (!t) return n++ < 20 && requestAnimationFrame(go1); if (!calm()) t.animate(path(from, t.parentElement.getBoundingClientRect(), p, +t.dataset.z), { duration: 760, fill: "backwards" }); document.querySelector(".pulled .b.main")?.focus({ preventScroll: true }); }; requestAnimationFrame(go1); };
const putBack = async (p, k) => {
  const t = document.querySelector(".tome"), s = spot(k); if (ui.pulled?.going) return;
  if (t && s && !calm()) { ui.pulled.going = true; document.querySelector(".pulled")?.classList.add("going"); await t.animate(path(s.getBoundingClientRect(), t.parentElement.getBoundingClientRect(), p, +t.dataset.z), { duration: 460, direction: "reverse", fill: "forwards" }).finished.catch(() => {}); }
  ui.pulled = null; draw(); requestAnimationFrame(() => spot(k)?.focus({ preventScroll: true }));
};

const key = (p) => p.s.code + "." + p.id;
export const bookcase = (l, add) => html`<ul class="case">${l.map((p) => { const k = key(p); return html`<li><button type="button" class=${"spine" + (ui.pulled?.k === k ? " out" : "")} data-k=${k} aria-label=${`${p.title || "Untitled"}, ${plural(p.words, "word")}`} title=${p.title || "Untitled"} @click=${() => pull(p, k)}>${back(p, look(p))}</button></li>`; })}<li><button type="button" class="spine new" @click=${add}><span>${icon("plus")}<b>New project</b></span></button></li></ul>`;
export const pulledBox = (all, more) => {
  const p = ui.pulled && all.find((x) => key(x) === ui.pulled.k); if (!p) return "";
  const l = look(p), { h } = sizeOf(p), tall = small() ? Math.min(270, innerHeight * 0.38) : 344, z = tall / h, here = p.s.code === sp.code, full = here ? get(sp.projects, p.id) : null, about = str(full?.about).trim(), shut = () => putBack(p, key(p));
  return html`<div class="veil pulled" @click=${(e) => { if (!e.target.closest(".tells,.tome")) shut(); }}><div class="taken" role="dialog" aria-modal="true" aria-label=${p.title || "Untitled"}>
    <div class="stand" style=${`height:${tall}px;width:${tall * 0.75}px`}><div class="tome" data-z=${z}>${back(p, l, z)}<button type="button" tabindex="-1" class=${"cover" + l.cls} style=${l.face} aria-label="Open the project" @click=${() => open(p)}>${l.titled ? html`<span>${p.title || "Untitled"}</span>` : ""}</button></div></div>
    <div class="tells"><header><h2>${p.title || "Untitled"}</h2>${ib("x", "Put it back", shut)}</header>${p.author ? html`<p class="by">by ${p.author}</p>` : ""}
      <p class="where">${icon(p.s.open ? "users-three" : "lock-simple")}${[p.s.name, p.genre].filter(Boolean).join(" · ")}</p>${about ? html`<p class="about">${about}</p>` : ""}
      <p>${plural(p.words, "word")} in ${plural(p.n, "section")}, last changed ${when(p.edited)}</p>${p.goal ? html`<div class="meter" role="img" aria-label=${`${num(p.words)} of ${num(p.goal)} words`}><i style=${`width:${Math.min(100, (p.words / p.goal) * 100)}%`}></i></div>` : ""}
      <div class="row">${btn(p.words ? "Continue writing" : "Start writing", () => open(p), { k: "main", i: "pencil-line" })}${here ? menu("pull" + p.id, "More about " + p.title, more(full).filter(Boolean).map(([n, f, bad]) => [n, () => { ui.pulled = null; f(); }, bad])) : ""}</div></div></div></div>`;
};
