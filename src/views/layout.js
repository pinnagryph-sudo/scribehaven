/* The book layout of a project, with its pages next to the choices. The pages are set by the same code as the PDF. */
import { html, icon, btn, ib, pick, num, live } from "../ui.js";
import { sp, S, ui, draw, get, put, str, save } from "../store.js";
import { FONTS, ALL, fontCss } from "../fonts.js";
import { phone } from "../phone.js";
import { PAGES, OPENS, FIRSTS, TOPS, NUMS, LEADS, ROOMS, layOf, specOf, setPages } from "../press.js";
import { gather, photos, splitter, styleOf } from "../files.js";

export const openLayout = (id = ui.proj) => { ui.pop = ""; ui.edit = ""; ui.exp = null; ui.lay = id; made = null; at = -1; draw(); };
export const layLine = (p) => { const y = layOf(p); return `${PAGES[y.page][0]}, ${str(p.font) || "Literata"} ${y.pt}`; };

let made = null, at = -1, sig = "", busy = false, again = 0, pics = null, picKey = "", split = null, trouble = false;
const pen = document.createElement("canvas").getContext("2d"), css = (s, k = 1) => `${s.italic ? "italic " : ""}${s.bold ? "700" : "400"} ${s.size * k}px ${fontCss(s.font)}`;
/* letters are measured large, because small ones are rounded to whole dots on some devices */
const BIG = 100, measure = (t, s) => { pen.font = css({ ...s, size: BIG }); return (pen.measureText(t).width * s.size) / BIG; }, cap = (s) => { pen.font = css({ ...s, size: BIG }); return pen.measureText("H").actualBoundingBoxAscent / BIG || 0.68; };
async function make() {
  const id = ui.lay, b = gather(id), spec = specOf(b, "print"), key = JSON.stringify([id, b.cover, b.book.art, b.title, b.author, ...b.pages.map((p) => JSON.stringify(p.doc).match(/"type":"photo","attrs":\{"id":"[^"]+"/g))]);
  if (key !== picKey) { pics = await photos(b); for (const p of pics.values()) p.bmp = await createImageBitmap(new Blob([p.bytes], { type: "image/jpeg" })); picKey = key; split = await splitter(b); }
  const fonts = new Set([spec.font, spec.face].filter(Boolean)), see = (n) => { const f = n.type === "text" && styleOf(n).font; if (f && ALL.includes(f)) fonts.add(f); (n.content || []).forEach(see); }; b.pages.forEach((p) => see(p.doc));
  await Promise.all([...fonts].flatMap((f) => ["400", "700", "italic 400"].map((w) => document.fonts.load(`${w} 20px "${f}"`).catch(() => {}))));
  return { ...setPages(b, spec, { measure, cap, split, styleOf, pics, fonts: (f) => ALL.includes(f) }), id, by: b.author };
}
/* a change shows after a short moment, so typing stays quick */
const fresh = () => {
  const p = get(sp.projects, ui.lay), now = JSON.stringify([ui.lay, layOf(p), p.title, p.author, p.font, p.size, p.brk, p.cover, p.art, p.style, p.first, p.before, p.after]); if (now === sig && (made || busy || trouble)) return; sig = now; trouble = false;
  clearTimeout(again); again = setTimeout(async () => {
    if (busy) { sig = ""; return; } busy = true; const mine = sig;
    try { const m = await make(); if (ui.lay === m.id) { const was = made?.pages[at]; made = m; if (at < 0) at = m.chapters[0]?.at ?? 0; else if (was && was.kind !== "body") { const i = m.pages.findIndex((q) => q.kind === was.kind); at = i < 0 ? m.chapters[0]?.at ?? 0 : Math.min(at, m.pages.length - 1); } else if (was) at = was.open ? m.chapters[was.ch]?.at ?? 0 : Math.min(at, m.pages.length - 1); } } catch (e) { console.warn(e); trouble = true; }
    busy = false; if (sig !== mine) sig = ""; draw();
  }, made ? 160 : 0);
};
const paint = (c, i) => {
  const p = made?.pages[i]; if (!c) return; const box = c.clientWidth, r = Math.min(3, devicePixelRatio || 1); if (!made || !box) return; const k = (box * r) / made.W; c.width = Math.round(box * r); c.height = Math.round(made.H * k); const g = c.getContext("2d"); if (!p) return; g.fillStyle = "#fffefa"; g.fillRect(0, 0, c.width, c.height); g.scale(k, k); g.textBaseline = "alphabetic";
  for (const e of p.els) {
    const ink = e.s?.color ? "#" + e.s.color : "#161616";
    if (e.k === "img" || e.k === "cover") { const q = pics.get(e.id); if (!q?.bmp) continue; if (e.k === "img") g.drawImage(q.bmp, e.x, e.y, e.w, e.h); else { const z = Math.max(e.w / q.w, e.h / q.h); g.drawImage(q.bmp, (e.w - q.w * z) / 2, (e.h - q.h * z) / 2, q.w * z, q.h * z); } }
    else if (e.k === "rule") { g.fillStyle = ink; g.fillRect(e.x, e.y, e.w, e.h); }
    else if (e.k === "orn") { g.fillStyle = ink; g.font = css({ ...e.s, size: e.size }); g.fillText(e.t, e.x - g.measureText(e.t).width / 2, e.y); }
    else {
      const s = e.s; if (s.mark) { g.fillStyle = "#" + s.mark; g.fillRect(e.x, e.y - s.size * 0.86, e.w, s.size * 1.16); } g.fillStyle = ink; g.font = css(s); let x = e.x;
      if (s.ls) for (const ch of e.t) { g.fillText(ch, x, e.y); x += measure(ch, s) + s.ls + (ch === " " ? e.ws : 0); } else if (!e.ws) g.fillText(e.t, x, e.y); else { const gap = measure(" ", s) + e.ws; for (const w of e.t.split(" ")) { if (w) g.fillText(w, x, e.y); x += (w ? measure(w, s) : 0) + gap; } }
      if (s.under) g.fillRect(e.x, e.y + s.size * 0.12, e.w, s.size * 0.05); if (s.strike) g.fillRect(e.x, e.y - s.size * 0.27, e.w, s.size * 0.05);
    }
  }
};
/* two pages side by side like an open book, on a phone one at a time. The left one always has the even number */
const spread = () => { if (!made) return []; if (phone()) return [at]; const right = made.pages[at]?.right; return right ? [at - 1, at] : [at, at + 1]; };
const turn = (d) => { const n = made.pages.length, w = spread(); at = Math.min(n - 1, Math.max(0, phone() ? at + d : d > 0 ? w[1] + 1 : w[0] - 1)); draw(); };
const KIND = { cover: "Cover", title: "Title page", blank: "Blank page", front: "Before the story", back: "After the story" };
const whereNow = () => { const p = made.pages[at], c = made.chapters[p?.ch]; return p?.kind === "body" ? `${c?.title || "Untitled"}, page ${p.no}` : KIND[p?.kind] || ""; };

const gatherBy = (id) => (made?.id === id ? made.by : "");
export const layoutBox = () => {
  const p = ui.lay && get(sp.projects, ui.lay); if (!p) return "";
  const shut = () => { ui.lay = ""; made = null; draw(); }, y = layOf(p), set = (o) => put(sp.projects, p.id, o);
  fresh(); const show = spread(); requestAnimationFrame(() => document.querySelectorAll(".lay canvas").forEach((c) => paint(c, +c.dataset.i)));
  const tick = (k, on, label) => html`<label class="tick"><input type="checkbox" .checked=${on} @change=${(e) => set({ [k]: e.target.checked })} />${label}</label>`;
  const long = (k, label, ph, max = 3000) => html`<label class="f"><span>${label}</span><textarea rows="3" maxlength=${max} placeholder=${ph} .value=${live(str(p[k]))} @input=${(e) => set({ [k]: e.target.value })}></textarea></label>`;
  const ratio = `aspect-ratio:${PAGES[y.page][1]}/${PAGES[y.page][2]}`, end = made ? made.pages.length - 1 : 0;
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide lay" role="dialog" aria-modal="true" aria-label="Book layout"><header><h2>Book layout of “${p.title || "Untitled"}”</h2>${ib("x", "Close", shut)}</header>
    <div class="lay-in"><div class="lay-see"><div class=${"open-book" + (show.length === 1 ? " single" : "")} role="img" aria-label=${made ? `Preview: ${whereNow()}` : "Preview"}>${made ? show.map((i) => html`<canvas data-i=${i} class=${made.pages[i] ? "" : "none"} style=${ratio}></canvas>`) : html`<div class="lay-wait" style=${ratio}><p>${trouble ? "The preview didn't work. You can still change the layout and download the book." : "Setting the pages…"}</p></div>`}</div>
      ${made ? html`<div class="row mid lay-turn">${ib("caret-left", "Earlier pages", () => turn(-1), { off: show[0] <= 0 })}<span class="lay-at">${whereNow()}</span>${ib("caret-right", "Later pages", () => turn(1), { off: (show[1] ?? show[0]) >= end })}</div>
      ${pick("Go to", "", [["", "Go to…"], ["0", y.cover && made.pages[0].kind === "cover" ? "Cover" : "Title page"], ...made.chapters.map((c) => [String(c.at), c.title || "Untitled"])], (v) => { if (v) { at = +v; draw(); } }, { quiet: true })}<p class="hint">The printed book has ${num(made.last)} pages.</p>` : ""}</div>
    <div class="lay-set">
      <section><h3>Page</h3><div class="two-f">
        ${pick("Page size", y.page, Object.entries(PAGES).map(([k, [n]]) => [k, n]), (v) => set({ bkPage: v }))}
        ${pick("Letter size", String(y.pt), [9, 10, 10.5, 11, 11.5, 12, 13, 14, 16].map((n) => [String(n), String(n)]), (v) => set({ bkPt: +v }))}
        ${pick("Space between lines", String(y.lead), LEADS, (v) => set({ bkLead: v }))}
        ${pick("Margins", String(y.room), ROOMS, (v) => set({ bkRoom: v }))}</div>
        ${tick("bkEven", y.even, "Line up the text on both sides")}</section>
      <section><h3>Chapters</h3><div class="two-f wide-f">
        ${pick("How they open", y.open, OPENS, (v) => set({ bkOpen: v }))}
        ${pick("Font of the titles", y.face, [["", "Like the text"], ...Object.values(FONTS).flat().map((f) => [f, f])], (v) => set({ bkFace: v }))}
        ${pick("First words", y.start, FIRSTS, (v) => set({ bkStart: v }))}</div>
        ${tick("bkRight", y.right, "Always start on a right-hand page")}${tick("bkScenes", y.scenes, "Show the names of scenes")}</section>
      <section><h3>Top and bottom of the page</h3><div class="two-f wide-f">
        ${pick("At the top", y.top, TOPS, (v) => set({ bkTop: v }))}${pick("Page numbers", y.num, NUMS, (v) => set({ bkNum: v }))}</div></section>
      <section><h3>Before and after the story</h3>
        ${p.cover || p.art ? tick("bkCover", y.cover, "Put the cover in the file. Leave it out if you're having the book printed.") : ""}${tick("bkToc", y.toc, "List the chapters with their page numbers")}
        <label class="f"><span>By</span><input maxlength="200" placeholder=${gatherBy(p.id) || "The names on the title page"} .value=${live(str(p.author))} @input=${(e) => set({ author: e.target.value })} /></label><label class="f"><span>Subtitle</span><input maxlength="200" placeholder="For example: A novel" .value=${live(str(p.sub))} @input=${(e) => set({ sub: e.target.value })} /></label>
        ${long("dedic", "Dedication", "For someone who matters to you", 600)}
        ${long("rights", "Copyright page", "For example: © 2027, your names. All rights reserved.")}
        ${long("bio", "About the authors", "A few lines about you")}
        <p class="hint">If you leave one of these empty, the book won't have that page.</p></section>
      <p class="hint">The layout belongs to the story${S.spaces.find((x) => x.code === sp.code)?.open ? ", so everyone who writes in it can change it" : ""}. The font and the scene break come from the look of the page on the Write page.</p></div></div>
    <div class="row end">${btn("Done", shut, { k: "quiet" })}${btn("Download the book", () => { S.exp.look = "print"; save(); ui.proj = p.id; ui.lay = ""; made = null; ui.exp = {}; draw(); }, { k: "main", i: "download-simple" })}</div></div></div>`;
};
