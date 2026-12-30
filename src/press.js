/* Sets a story as pages, the way a printed book is set: lines of even length, words divided where they may be, no single lines left over, room for the binding.
   It only works out what goes where. The PDF and the pages on the screen are both drawn from its result, so they are the same. All measures are points. */
import { own, roomy } from "./para.js";
import { str } from "./store.js";

export const PAGES = { "5x8": ["5 × 8 in", 360, 576], "5.5x8.5": ["5.5 × 8.5 in", 396, 612], "6x9": ["6 × 9 in", 432, 648], a5: ["A5", 419.53, 595.28], letter: ["Letter", 612, 792], a4: ["A4", 595.28, 841.89] };
export const OPENS = [["classic", "Classic, with an ornament"], ["simple", "Simple"], ["modern", "Modern, on the left"], ["number", "Large number"]];
export const FIRSTS = [["plain", "Like the rest"], ["cap", "A large first letter"], ["caps", "First words in capitals"]];
export const TOPS = [["both", "Author left, title right"], ["chapter", "Title left, chapter right"], ["", "Nothing"]];
export const NUMS = [["mid", "Bottom, in the middle"], ["out", "Bottom, on the outside"], ["top", "Top, on the outside"], ["", "None"]];
export const LEADS = [["1.25", "Close"], ["1.38", "Normal"], ["1.55", "Airy"]];
export const ROOMS = [["0.85", "Narrow"], ["1", "Normal"], ["1.2", "Wide"]];
const one = (v, l, or) => (l.some(([k]) => k === v) ? v : or);

/* how the book of this project is laid out. What nobody has chosen follows the story */
export const layOf = (p) => ({
  page: PAGES[p.bkPage] ? p.bkPage : "5.5x8.5", pt: Math.min(16, Math.max(8, +p.bkPt || 11)), lead: +one(str(p.bkLead), LEADS, "1.38"), room: +one(str(p.bkRoom), ROOMS, "1"), even: p.bkEven !== false,
  open: one(p.bkOpen, OPENS, "classic"), face: str(p.bkFace), start: one(p.bkStart, FIRSTS, p.cap ? "cap" : "plain"), top: one(p.bkTop, TOPS, "both"), num: one(p.bkNum, NUMS, "mid"),
  right: !!p.bkRight, toc: p.bkToc !== false, scenes: !!p.bkScenes, cover: !!p.bkCover, sub: str(p.sub).trim(), rights: str(p.rights).trim(), dedic: str(p.dedic).trim(), bio: str(p.bio).trim(), front: true,
});
const NUMBER = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" "), TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const count = (w) => { const s = w.toLowerCase(); if (/^\d+$/.test(s)) return +s; const i = NUMBER.indexOf(s); if (i >= 0) return i; const [a, b] = s.split("-"); return TENS[a] ? TENS[a] + (b ? Math.max(0, NUMBER.indexOf(b)) : 0) : 0; };
/* "Chapter one: The storm" is a number and a name */
export const nameOf = (t) => { const s = str(t).trim(), m = /^((?:chapter|part|book|act)\s+([\w-]+))\s*(?:[:.–—]|\s-)\s*(\S.*)$/i.exec(s), n = /^(?:chapter\s+)?([\w-]+)$/i.exec(s); return m && (count(m[2]) || /^[ivxlc]+$/i.test(m[2])) ? { over: m[1], name: m[3], n: count(m[2]) } : { over: "", name: s, n: n ? count(n[1]) : 0 }; };
export const writers = (a) => (/&|,|\band\b/.test(a) ? "About the authors" : "About the author");
/* a chapter that only has a number so far and no text isn't part of the book yet. One that is called "Part two" may be a page of its own */
const waiting = (p) => { const { over, name, n } = nameOf(p.title); return !over && (!name || /^(untitled|new scene)$/i.test(name) || (n && /^(chapter\s+)?[\w-]+$/i.test(name))) && !trimmed(p.doc).length; };
/* a story in parts: chapters, and in each of them its scenes one after the other */
export const chaptersOf = (all, scenes = true) => { const l = [], some = scenes ? all.filter((p, i) => !waiting(p) || (p.kind !== "scene" && all[i + 1]?.kind === "scene" && !waiting(all[i + 1]))) : all, pages = some.length ? some : all; for (const p of pages) if (scenes && p.kind === "scene" && l.length) l.at(-1).parts.push(p); else l.push({ title: p.title, parts: [{ ...p, title: "" }] }); return l; };
const textOf = (n) => (n.type === "text" ? n.text : n.type === "hardBreak" ? "\n" : (n.content || []).map(textOf).join(""));
const blank = (n) => n.type === "paragraph" && !textOf(n).trim() && !(n.content || []).some((k) => k.type === "photo");
/* empty lines at the start and the end of a section aren't part of a book, and three stars somebody typed are a scene break */
export const trimmed = (doc) => { const l = [...(doc.content || [])]; while (l.length && blank(l[0])) l.shift(); while (l.length && blank(l.at(-1))) l.pop(); return l.map((n) => (n.type === "paragraph" && /^\s*(\*\s*){3,}$/.test(textOf(n)) ? { type: "horizontalRule" } : n)); };

/* b: the story. o: { measure(text, style), cap(style), split(word), styleOf(node), pics, fonts } */
export function setPages(b, spec, o) {
  const { W, H, pt, lead } = spec, m = spec.margin, wide = W - m.inner - m.outer, high = H - m.top - m.bottom, face = spec.face || spec.font, pages = [], chapters = [];
  const base = { font: spec.font, size: pt, bold: false, italic: false, color: "", mark: "", under: false, strike: false, href: "", ls: 0 };
  const key = (s) => s.k || (s.k = [s.font, s.size, s.bold, s.italic, s.color, s.mark, s.under, s.strike, s.href, s.ls].join("|")), widths = new Map();
  const width = (t, s) => { const k = key(s) + "\n" + t; let w = widths.get(k); if (w === undefined) widths.set(k, (w = o.measure(t, s) + (s.ls ? s.ls * [...t].length : 0))); return w; };
  const like = (s, more) => ({ ...s, ...more, k: "" });

  /* ---- words ---- */
  const runsOf = (l, s0) => (l || []).flatMap((n) => {
    if (n.type === "hardBreak") return [{ br: true, s: s0 }];
    if (n.type !== "text") return runsOf(n.content, s0);
    const s = o.styleOf(n);
    return [{ t: n.text, s: spec.plain ? like(s0, { bold: s0.bold || !!s.bold, italic: s0.italic || !!s.italic, under: !!s.underline, strike: !!s.strike }) : like(s0, { bold: s0.bold || !!s.bold, italic: s0.italic || !!s.italic, under: !!s.underline || !!s.href, strike: !!s.strike, color: s.color || s0.color, mark: s.mark || "", href: s.href || "", font: o.fonts(s.font) ? s.font : s0.font, size: s.size ? s.size * spec.scale : s0.size }) }];
  });
  const bits = (runs, room) => {
    const l = [], end = (k) => { if (l.length && !l.at(-1).after) l.at(-1).after = k; else if (k === "br") l.push({ t: "", w: 0, s: runs[0].s, after: "br" }); };
    for (const r of runs) {
      if (r.br) { end("br"); continue; }
      for (const w of r.t.match(/[ \t\n]+|[^ \t\n]+/g) || []) {
        if (/^[ \t\n]/.test(w)) { if (l.length && !l.at(-1).after) { l.at(-1).after = "sp"; l.at(-1).sp = r.s; } continue; }
        for (const piece of w.split(/(?<=[\p{L}\p{N}][-–—/]|—|…)(?=[\p{L}“‘"'])/u)) {
          const p = /^([^\p{L}]*)(\p{L}{6,})(.*)$/u.exec(piece), cut = p && spec.divide && p[2][0] === p[2][0].toLowerCase() ? o.split(p[2]) : null, parts = cut?.length > 1 ? cut.map((c, i) => (i ? "" : p[1]) + c + (i === cut.length - 1 ? p[3] : "")) : [piece];
          parts.forEach((t, i) => {
            const w1 = width(t, r.s);
            /* longer than a whole line: it's cut wherever the line ends */
            if (w1 > room) { let s = ""; for (const c of t) { if (width(s + c, r.s) > room * 0.98 && s) { l.push({ t: s, w: width(s, r.s), s: r.s, after: "join" }); s = ""; } s += c; } l.push({ t: s, w: width(s, r.s), s: r.s, after: "" }); return; }
            l.push({ t, w: w1, s: r.s, after: i < parts.length - 1 ? "hy" : "" });
          });
          l.at(-1).may = true;
        }
        /* between the pieces of one word a line may end, after its last one only at a space */
        let i = l.length - 1; l[i].may = false; while (--i >= 0 && l[i].may) { if (!l[i].after) l[i].after = "join"; l[i].may = false; }
      }
    }
    return l;
  };
  /* ---- lines: all the ways to break a paragraph are weighed, and the most even one is taken ---- */
  const breaks = (l, room, just) => {
    const best = Array.from({ length: l.length + 1 }, () => []), sp = l.map((a) => (a.after === "sp" ? width(" ", a.sp || a.s) : 0)); best[0][0] = { c: 0 };
    for (let j = 0; j < l.length; j++) {
      const a = l[j], last = j === l.length - 1; if (!a.after && !last) continue;
      const hy = a.after === "hy", end = last || a.after === "br"; let w = a.w + (hy ? width("-", a.s) : 0), gaps = 0, n = 0, any = false;
      for (let i = j; i >= 0; i--) {
        if (i < j) { if (l[i].after === "br") break; w += l[i].w + sp[i]; if (sp[i]) { gaps += sp[i]; n++; } }
        if (i && !l[i - 1].after) continue;
        const from = best[i]; let fits = false;
        for (let k = 0; k < 4; k++) {
          const f = from[k]; if (!f) continue;
          const free = room(k) - w; if (free < -(just ? gaps * 0.2 : 0) - 0.01) { if (any || w > a.w * 1.01 + 0.01) continue; } else fits = true;
          const r = just ? (free < 0 ? -free / (gaps * 0.2 || 1) : free / (gaps * 0.55 || pt / 2)) : free / (room(k) * 0.12), c0 = end && free >= 0 ? (last && i && w < pt * 2.2 ? 400 : 0) : (10 + 100 * Math.min(1e4, Math.abs(r) ** 3) + (hy ? 60 : 0)) ** 2 + (hy && f.hy ? 9e4 : 0) + (free < 0 ? 0 : 0);
          const c = f.c + c0, to = Math.min(3, k + 1), was = best[j + 1][to]; any = true;
          if (!was || c < was.c) best[j + 1][to] = { c, hy, i, k, f };
        }
        if (!fits && any && i < j) break;
      }
    }
    let at = best[l.length].reduce((x, y) => (!x || (y && y.c < x.c) ? y : x), null); const cuts = []; let j = l.length;
    while (at && at.f) { cuts.unshift([at.i, j - 1]); j = at.i; at = at.f; }
    return cuts;
  };
  /* one line: pieces of the same look are put together again, then the spaces take up what is left */
  const lineOf = (l, [i, j], x, room, align) => {
    const segs = [];
    for (let k = i; k <= j; k++) { const a = l[k], t = a.t + (k < j ? (a.after === "sp" ? " " : "") : a.after === "hy" ? "-" : ""), p = segs.at(-1); if (p && key(p.s) === key(a.s)) p.t += t; else segs.push({ t, s: a.s }); }
    let w = 0, n = 0; for (const g of segs) { g.w = width(g.t, g.s); w += g.w; n += (g.t.match(/ /g) || []).length; }
    const free = room - w, end = j === l.length - 1 || l[j].after === "br", ws = align === "justify" && !end && n && free < room * 0.5 ? free / n : 0; let at = x + (align === "center" ? free / 2 : align === "right" ? free : 0);
    const els = segs.filter((g) => g.t).map((g) => { const c = (g.t.match(/ /g) || []).length, e = { k: "text", t: g.t, x: at, w: g.w + c * ws, ws, s: g.s }; at += e.w; return e; });
    return { els, size: Math.max(...segs.map((g) => g.s.size)) };
  };
  let paras = 0;
  /* a paragraph as lines, each with its height. "drop": how many lines a large first letter takes */
  const para = (runs, q = {}) => {
    const { left = 0, right = 0, indent = 0, align = "left", ld = lead, before = 0, after = 0, drop = 0 } = q, id = ++paras, full = wide - left - right, s0 = runs[0]?.s || base; let big = null, cut = 0;
    if (drop && runs[0]?.t) {
      const f = /^(["“‘'«]?\p{L})/u.exec(runs[0].t);
      if (f) { const s = like(s0, { font: face, bold: false }), size = ((drop - 1) * pt * ld + pt * 0.68) / (o.cap(s) || 0.68), bs = like(s, { size }), w = width(f[1], bs); big = { k: "text", t: f[1], x: left, w, ws: 0, s: bs }; cut = w + pt * 0.18; runs = [{ ...runs[0], t: runs[0].t.slice(f[1].length) }, ...runs.slice(1)]; }
    }
    const x = (k) => left + (big && k < drop ? cut : k ? 0 : big ? 0 : indent), room = (k) => wide - right - x(k), l = bits(runs, Math.min(full, room(0)));
    if (!l.length) return [{ h: s0.size * ld, els: [], id, i: 0, n: 1, before, after }];
    const cuts = breaks(l, room, align === "justify");
    if (big && cuts.length < drop) return para([{ ...runs[0], t: big.t + runs[0].t }, ...runs.slice(1)], { ...q, drop: 0 });
    const out = cuts.map((c, k) => { const g = lineOf(l, c, x(k), room(k), align), h = Math.max(s0.size, g.size) * ld, y = h / 2 + Math.max(s0.size, g.size) * 0.32; g.els.forEach((e) => { e.y = y; }); return { h, els: g.els, id, i: k, n: cuts.length, before: k ? 0 : before, after: k === cuts.length - 1 ? after : 0 }; });
    if (big) { big.y = out[drop - 1].els[0].y + out.slice(0, drop - 1).reduce((n, g) => n + g.h, 0); out[0].els.unshift(big); for (let k = 0; k < drop - 1; k++) out[k].keep = true; }
    return out;
  };
  const plainRuns = (t, s) => String(t).split("\n").flatMap((x, i) => (i ? [{ br: true, s }, { t: x, s }] : [{ t: x, s }]));
  const words = (t, s, q) => para(plainRuns(t, s), q);
  const gap = (h) => ({ h, els: [], fix: true, keep: true });
  const orn = (q = {}) => { const h = pt * lead; return { h: h * (q.h || 1), els: [{ k: "orn", t: spec.brk, x: wide / 2, y: (h * (q.h || 1)) / 2 + pt * 0.32, size: pt * (q.big || 1.05), s: base }], before: q.gap ?? h * 0.6, after: q.gap ?? h * 0.6, keep: true }; };

  /* ---- what is in the text ---- */
  const by = roomy(spec.look), before = spec.before * by * spec.fit, after = spec.after * by * spec.fit;
  const flow = (nodes, c = {}) => {
    const out = []; let first = !!c.first, was = c.was || "";
    for (const n of nodes) {
      const w = spec.plain ? {} : own(n), al = n.attrs?.textAlign || "left", left = (c.left || 0) + (w.left || 0) * pt * 2, right = c.right || 0, s = like(base, { italic: !!c.italic }), align = al === "left" && spec.even ? "justify" : al;
      switch (n.type) {
        case "paragraph": {
          let runs = runsOf(n.content, s); const start = first && runs.length ? spec.start : ""; if (start === "caps") runs = capitals(runs);
          out.push(...para(runs, { left, right, align, indent: pt * (w.first ?? (was === "paragraph" && al !== "center" ? spec.first : 0)), ld: w.lh ? w.lh * (spec.book ? lead * 0.87 : 1.25) : lead, before: w.before != null ? w.before * by * spec.fit : before, after: w.after != null ? w.after * by * spec.fit : after, drop: start === "cap" && al !== "center" ? 3 : 0 })); if (runs.length) first = false; break;
        }
        case "heading": { const k = [1.45, 1.25, 1.1][Math.min(2, (n.attrs?.level || 1) - 1)], l = para(runsOf(n.content, like(s, { size: pt * k, bold: true, font: face })), { left, right, align: al, ld: 1.25, before: w.before ?? pt, after: w.after ?? pt * 0.5 }); l.forEach((g) => { g.keep = true; }); out.push(...l); break; }
        case "horizontalRule": out.push(orn()); break;
        case "blockquote": { const l = flow(n.content || [], { ...c, left: left + pt * 2, right: right + pt * 2, italic: true }); if (l.length) { l[0].before += pt * 0.6; l.at(-1).after += pt * 0.6; } out.push(...l); break; }
        case "bulletList": case "orderedList": (n.content || []).forEach((k, i) => { const l = flow(k.content || [], { ...c, left: left + pt * 1.8 }), t = n.type === "bulletList" ? "•" : `${(n.attrs?.start || 1) + i}.`; if (l[0]) l[0].els.unshift({ k: "text", t, x: left + pt * 1.3 - width(t, base), w: width(t, base), ws: 0, y: l[0].els[0]?.y ?? pt * lead * 0.82, s: base }); out.push(...l); }); break;
        case "photo": {
          const p = o.pics.get(n.attrs.id); if (!p) break; const room = wide - left - right, k = Math.min((room * n.attrs.size) / 100 / p.w, (high * 0.72) / p.h), pw = p.w * k, ph = p.h * k;
          out.push({ h: ph, els: [{ k: "img", id: n.attrs.id, x: left + (room - pw) / 2, y: 0, w: pw, h: ph }], before: pt, after: n.attrs.cap ? pt * 0.4 : pt, keep: !!n.attrs.cap }); if (n.attrs.cap) out.push(...words(n.attrs.cap, like(base, { size: pt * 0.86, italic: true }), { left, right, align: "center", ld: 1.3, after: pt })); break;
        }
        default: out.push(...flow(n.content || [], { ...c, left, right }));
      }
      was = n.type;
    }
    return out;
  };
  const capitals = (runs) => {
    const all = runs.map((r) => (r.br ? "\n" : r.t)).join(""), stop = /^[^\n]{0,26}?(?=[,;:.!?…—\n]|$)/.exec(all)?.[0].length || 0; let n = stop || Math.max(0, all.slice(0, 26).lastIndexOf(" ")); if (n > 26) n = 26;
    const out = []; for (const r of runs) { if (r.br || n <= 0) { out.push(r); n -= r.br ? 1 : 0; continue; } out.push({ t: r.t.slice(0, n).toUpperCase(), s: like(r.s, { size: r.s.size * 0.86, ls: r.s.size * 0.05 }) }); if (r.t.length > n) out.push({ t: r.t.slice(n), s: r.s }); n -= r.t.length; }
    return out;
  };

  /* ---- pages ---- */
  const page = (kind, ch = -1) => { const p = { kind, ch, open: false, els: [] }; pages.push(p); return p; };
  const skip = () => (spec.cover ? 2 : 0), isRight = (i) => (i - skip()) % 2 === 0;
  const toRight = () => { if (!isRight(pages.length)) page("blank"); };
  const at = (i) => (spec.mirror && !isRight(i) ? m.outer : m.inner);
  const putIn = (p, l, y) => { const x = at(pages.indexOf(p)); for (const g of l) { for (const e of g.els) p.els.push({ ...e, x: e.x + x, y: e.y + y }); y += g.h; } return y; };
  const mayPart = (a, z) => !a.keep && !(a.id && a.id === z.id && (z.i < 2 || z.n - z.i < 2));
  const fill = (l, kind, ch, open) => {
    let i = 0, firstPage = true;
    while (i < l.length) {
      const p = page(kind, ch); p.open = open && firstPage; let y = 0, j = i; const ys = [];
      for (; j < l.length; j++) { const g = l[j], top = j === i, sp = top ? 0 : Math.max(g.before || 0, l[j - 1].after || 0); if (y + sp + g.h > high + 0.01 && !top) break; y += sp; ys.push(y); y += g.h; }
      if (j < l.length) { let k = j; while (k > i + 1 && !mayPart(l[k - 1], l[k])) k--; if (k > i + 1 || mayPart(l[k - 1], l[k])) j = k; }
      const x = at(pages.length - 1); for (let k = i; k < j; k++) for (const e of l[k].els) p.els.push({ ...e, x: e.x + x, y: e.y + ys[k - i] + m.top });
      i = j; firstPage = false;
    }
  };
  const tall = (l) => l.reduce((n, g, i) => n + g.h + (i ? Math.max(g.before || 0, l[i - 1].after || 0) : 0), 0);
  /* a line that has to fit: the letters get smaller until the longest word does */
  const fitting = (t, s) => { const w = Math.max(1, ...String(t).split(/\s+/).map((x) => width(x, s))); return w > wide ? like(s, { size: s.size * (wide / w) * 0.98 }) : s; };
  const small = like(base, { size: pt * 0.8, ls: pt * 0.8 * 0.14 }), over = (t, align) => words(t.toUpperCase(), small, { align, ld: 1.5, after: pt * 0.5 });
  const opener = (title) => {
    const { over: k, name, n } = nameOf(title), l = [gap(high * (spec.book ? 0.13 : 0.075))];
    if (!spec.book) return [...l, ...words(name && k ? `${title}` : name || " ", like(base, { size: spec.plain ? pt : pt * 1.7 }), { align: "center", ld: 1.2 }), gap(pt * 2.2)];
    const big = (more) => fitting(name, like(base, { font: face, size: pt * 1.75, ...more }));
    if (spec.open === "modern") l.push(...(k ? over(k, "left") : []), ...words(name || " ", big({ size: pt * 1.95, bold: true }), { ld: 1.15 }), { h: pt * 1.6, els: [{ k: "rule", x: 0, y: pt * 0.9, w: pt * 3.4, h: 1.2, s: base }], keep: true }, gap(pt * 1.6));
    else if (spec.open === "number" && n) l.push(...words(String(n), like(base, { font: face, size: pt * 4.4 }), { align: "center", ld: 1.05 }), ...(k || !/^(chapter\s+)?[\w-]+$/i.test(name) ? words(name, big({ size: pt * 1.35 }), { align: "center", ld: 1.2, before: pt * 0.6 }) : []), gap(pt * 2.6));
    else l.push(...(k ? over(k, "center") : []), ...words(name || " ", big(), { align: "center", ld: 1.2 }), ...(spec.open === "simple" ? [gap(pt * 2.4)] : [orn({ h: 1.6, gap: pt * 0.3, big: 1.1 }), gap(pt * 1.2)]));
    l.forEach((g) => { g.keep = true; }); return l;
  };
  const titlePage = () => {
    const p = page("title");
    if (!spec.book) { const c = o.pics.get(b.cover); let y = m.top; if (c) { const k = Math.min(wide / c.w, 380 / c.h); p.els.push({ k: "img", id: b.cover, x: (W - c.w * k) / 2, y, w: c.w * k, h: c.h * k }); y += c.h * k + 40; } else y += 170; y = putIn(p, words(b.title, fitting(b.title, like(base, { size: spec.plain ? pt : pt * 2.4 })), { align: "center", ld: 1.15 }), y); putIn(p, words(b.author, base, { align: "center" }), y + pt); return; }
    const al = spec.open === "modern" ? "left" : "center"; let y = putIn(p, words(b.title, fitting(b.title, like(base, { font: face, size: pt * 2.7, bold: spec.open === "modern" })), { align: al, ld: 1.15 }), H * 0.24);
    if (spec.sub) y = putIn(p, words(spec.sub, like(base, { size: pt * 1.15, italic: true }), { align: al, ld: 1.35 }), y + pt * 0.9);
    if (al === "left") putIn(p, [{ h: 2, els: [{ k: "rule", x: 0, y: 0, w: pt * 3.4, h: 1.2, s: base }] }], y + pt * 1.6); else putIn(p, [orn({ h: 2, big: 1.3 })], y + pt * 1.4);
    const a = words(b.author, like(base, { size: pt * 1.2 }), { align: al, ld: 1.4 }); if (b.author) putIn(p, a, Math.max(y + pt * 7, H - m.bottom - tall(a) - pt));
  };
  const listPages = (rows) => { const l = [gap(high * 0.08), ...words("Contents", like(base, { font: face, size: pt * 1.5, bold: spec.open === "modern" }), { align: spec.open === "modern" ? "left" : "center" }), gap(pt * 1.8)]; for (const r of rows) { const t = words(r.title || "Untitled", base, { right: pt * 3, left: 0, before: pt * 0.35, ld: 1.35 }), n = String(r.no), last = t.at(-1); t.forEach((g) => g.els.forEach((e) => { e.go = r.at; })); last.els.push({ k: "text", t: n, x: wide - width(n, base), w: width(n, base), ws: 0, y: last.els[0]?.y ?? pt, s: base, go: r.at }); l.push(...t); } return l; };

  if (spec.cover) { page("cover").els.push({ k: "cover", id: b.cover, x: 0, y: 0, w: W, h: H }); page("blank"); }
  if (spec.front) {
    titlePage();
    if (spec.rights) { const p = page("front"), l = spec.rights.split("\n").flatMap((t) => words(t, like(base, { size: pt * 0.8 }), { ld: 1.45, align: "left" })); putIn(p, l, Math.max(m.top, H - m.bottom - tall(l))); }
    if (spec.dedic) { toRight(); const p = page("front"); putIn(p, words(spec.dedic, like(base, { italic: true, size: pt * 1.05 }), { align: "center", left: pt * 2, right: pt * 2, ld: 1.5 }), H * 0.3); }
  }
  const all = chaptersOf(b.pages, spec.book && !spec.sections); let toc = -1, room = 0;
  if (spec.toc && all.length > 1) { toRight(); toc = pages.length; const l = listPages(all.map((c) => ({ title: c.title, no: 888, at: 0 }))); fill(l, "front"); room = pages.length - toc; }
  if (spec.book && spec.front) toRight();
  all.forEach((c, i) => {
    if (spec.right) toRight();
    const l = opener(c.title); let begun = false;
    c.parts.forEach((g) => {
      const nodes = trimmed(g.doc); if (!nodes.length) return;
      if (begun) l.push(spec.scenes && g.title ? { h: pt * lead, els: [] } : orn());
      if (spec.scenes && g.title) { const h = words(g.title, like(base, { font: face, size: pt * 1.12, italic: true }), { align: spec.open === "modern" ? "left" : "center", before: pt * 0.5, after: pt * 0.7 }); h.forEach((x) => { x.keep = true; }); l.push(...h); }
      const f = flow(nodes, { first: spec.book && !begun }); l.push(...f); begun = begun || f.length > 0;
    });
    chapters.push({ title: c.title, at: pages.length }); fill(l, "body", i, true);
  });
  if (spec.front && spec.bio) { toRight(); const l = [gap(high * 0.1), ...words(writers(b.author), like(base, { font: face, size: pt * 1.5, bold: spec.open === "modern" }), { align: spec.open === "modern" ? "left" : "center" }), gap(pt * 1.8), ...spec.bio.split("\n").filter((t) => t.trim()).flatMap((t) => words(t, base, { align: spec.even ? "justify" : "left", after: pt * 0.6 }))]; fill(l, "back"); }

  /* numbers count from the title page, as in a printed book. The cover isn't one of its pages */
  pages.forEach((p, i) => { p.no = i - skip() + 1; p.right = isRight(i); });
  if (toc >= 0) { const keep = pages.splice(0); pages.push(...keep.slice(0, toc)); fill(listPages(chapters.map((c) => ({ title: c.title, no: keep[c.at].no, at: c.at }))), "front"); const made = pages.splice(toc); keep.splice(toc, room, ...made.slice(0, room)); pages.splice(0, pages.length, ...keep); for (let i = toc; i < toc + room; i++) { pages[i].no = i - skip() + 1; pages[i].right = isRight(i); } }
  const line = like(base, { size: pt * 0.74, ls: pt * 0.74 * 0.12 }), no = like(base, { size: spec.book ? pt * 0.86 : 9 });
  const short = (t, s, max) => { let x = t; while (x && width(x, s) > max) x = x.slice(0, -1); return x === t ? t : x.trimEnd() + "…"; };
  pages.forEach((p, i) => {
    if (p.kind !== "body" && !(p.kind === "back" && spec.book)) return; const x0 = at(i), x1 = x0 + wide, add = (t, s, x, y) => p.els.push({ k: "text", t, x, y, w: width(t, s), ws: 0, s }), right = p.right || !spec.mirror;
    const n = String(spec.book ? p.no : p.no - (spec.front ? 1 : 0)), w = width(n, no), side = right ? x1 - w : x0, foot = H - m.bottom * (spec.book ? 0.46 : 0.5), head = m.top * 0.62, up = spec.num === "top" && !p.open;
    if (spec.num) add(n, no, up || spec.num === "out" ? side : x0 + (wide - w) / 2, up ? head : foot);
    if (!spec.top || p.open || p.kind !== "body") return;
    const t = (spec.top === "both" ? (p.right ? b.title : b.author || b.title) : p.right ? nameOf(chapters[p.ch]?.title).name : b.title).toUpperCase(); if (!t) return; const s = short(t, line, wide * 0.78);
    add(s, line, up ? (right ? x0 : x1 - width(s, line)) : x0 + (wide - width(s, line)) / 2, head);
  });
  return { W, H, pages, chapters, last: pages.reduce((n, p) => (p.kind === "blank" || p.kind === "cover" ? n : p.no), 0) };
}

/* the measures of the three looks a file can have */
export const specOf = (b, look) => {
  const l = b.look, y = b.lay;
  if (look === "manuscript") return { W: 612, H: 792, margin: { top: 72, bottom: 72, inner: 72, outer: 72 }, plain: true, font: "Courier Prime", face: "", pt: 12, lead: 2, first: 3, before: 0, after: 0, fit: 1, scale: 0.75, look: { size: 16, line: 2 }, brk: "#", num: "mid", front: true, sections: true };
  if (look !== "print") { const pt = l.size * 0.75; return { W: 612, H: 792, margin: { top: 72, bottom: 72, inner: 72, outer: 72 }, font: l.font, face: "", pt, lead: Math.max(1.1, l.line), first: l.first, before: l.before, after: l.after, fit: 1, scale: 0.75, look: l, brk: l.brk, num: "mid", front: true, sections: true }; }
  const [, W, H] = PAGES[y.page], k = y.room, side = Math.min(1.25, W / 396);
  return { ...y, W, H, book: true, mirror: true, divide: true, margin: { inner: 56 * k * side, outer: 44 * k * side, top: 58 * Math.min(1.2, k), bottom: 60 * Math.min(1.2, k) }, font: l.font, first: l.first, before: l.before, after: l.after, fit: y.pt / (l.size * 0.75), scale: y.pt / l.size, look: { size: 16, line: 1 }, brk: l.brk, cover: y.cover && !!b.cover && y.front };
};
