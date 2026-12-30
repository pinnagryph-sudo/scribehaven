/* Stories out of the app: Word (.docx and .doc), PDF, EPUB, web page, Markdown and text. */
import { zipSync, strToU8 } from "fflate";
import { sp, get, pagesOf, list, str, text } from "./store.js";
import { jsonOf, plain } from "./editor.js";
import { coverImage } from "./covers.js";
import { story, planned, linesOf, linesIn, whoIn, arcOf, stepOf } from "./plot.js";
import { blobOf, download } from "./media.js";
import { FILES, fontCss } from "./fonts.js";
import { storyPara, own, cssOf, roomy, LINE } from "./para.js";
import { setPages, specOf, layOf, chaptersOf, nameOf, writers, trimmed, PAGES } from "./press.js";

const x = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const hex = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ""); if (m) return m[1].toLowerCase(); const r = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ""); return r ? r.slice(1, 4).map((n) => (+n).toString(16).padStart(2, "0")).join("") : ""; };
const px = (s) => { const n = parseFloat(s); return n > 5 && n < 200 ? n : 0; };
const cssFont = (f) => str(f).split(",")[0].replace(/["']/g, "").trim();
export const styleOf = (n) => { const o = {}; for (const m of n.marks || []) { if (m.type === "textStyle") { o.color = hex(m.attrs?.color); o.font = cssFont(m.attrs?.fontFamily); o.size = px(m.attrs?.fontSize); } else if (m.type === "highlight") o.mark = hex(m.attrs?.color) || "ffe066"; else if (m.type === "link") o.href = /^https?:/.test(m.attrs?.href) ? m.attrs.href : ""; else o[m.type] = true; } return o; };

/* ---- what goes into the file ---- */
export function gather(proj, only) {
  const p = get(sp.projects, proj);
  const pages = pagesOf(proj).filter((g) => (only ? g.id === only : g.kind !== "notes" && !g.out)).map((g) => ({ title: g.title, kind: g.kind, doc: jsonOf(g.id) }));
  return { title: (only && pages[0]?.title) || p.title, author: str(p.author) || [...new Set(list(sp.people).filter((w) => w.wrote).map((w) => str(w.nick)))].slice(0, 6).join(" & ") || "", about: str(p.about), cover: p.cover || (p.art ? "~cover" : ""), book: p, pages, look: { font: p.font || "Literata", size: p.size || 18, line: p.line || 1.7, ...storyPara(p), brk: p.brk || "* * *" }, lay: { ...layOf(p), ...(only && { front: false, toc: false, cover: false }) } };
}
const P = (t, marks) => ({ type: "paragraph", content: t ? [{ type: "text", text: t, marks }] : [] });
/* characters, their realities and the world, as a book of their own */
export function bible(proj) {
  const H = (t) => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: t }] });
  const L = (k, v) => (v ? [{ type: "paragraph", content: [{ type: "text", text: k + ": ", marks: [{ type: "bold" }] }, { type: "text", text: v }] }] : []);
  const long = (id, k) => text(id, k).toString().split("\n").filter(Boolean).map((t) => P(t));
  const pic = (id) => (id ? [{ type: "photo", attrs: { id, size: 40, cap: "" } }] : []);
  const p = get(sp.projects, proj);
  const cast = list(sp.cast).filter((c) => !proj || get(sp.looks, `${c.id}|${proj}`)).map((c) => ({ title: c.name || "No name", kind: "chapter", doc: { type: "doc", content: [...pic(c.cover), ...["nicks", "pronouns", "age", "role", "species", "look", "personality", "voice", "wants", "fears", "secret", "flaw", "quirk"].flatMap((k) => L(LABEL[k], str(c[k]))), ...long(c.id, "notes"),
    ...list(sp.looks).filter((l) => l.char === c.id && (!proj || l.proj === proj)).flatMap((l) => [H(l.title || get(sp.projects, l.proj)?.title || "Another reality"), ...pic(l.cover), ...["alias", "role", "age", "look", "change"].flatMap((k) => L(LABEL[k], str(l[k]))), ...long(l.id, "notes")])] } }));
  const world = list(sp.world).filter((w) => !proj || !w.proj || w.proj === proj).map((w) => ({ title: w.name || "No name", kind: "chapter", doc: { type: "doc", content: [P(w.kind, [{ type: "italic" }]), ...pic(w.cover), ...Object.entries(w).filter(([k]) => k.startsWith("f:")).flatMap(([k, v]) => L(k.slice(2), str(v))), ...long(w.id, "notes")] } }));
  const times = list(sp.times).filter((t) => !proj || !t.proj || t.proj === proj), ages = times.length ? [{ title: "Timeline", kind: "chapter", doc: { type: "doc", content: times.flatMap((t) => [...L(str(t.when) || "Then", str(t.title) || "No name"), ...long(t.id, "notes")]) } }] : [];
  const secs = proj ? story(proj).filter(planned) : [], plan = secs.length ? [{ title: "Plot", kind: "chapter", doc: { type: "doc", content: [...linesOf(proj).flatMap((l) => [...L("Storyline", str(l.name)), ...long(l.id, "notes")]), ...secs.flatMap((s) => [H(str(s.title) || "Untitled"), ...L("Point of view", str(get(sp.cast, s.pov)?.name)), ...L("Where it happens", str(get(sp.world, s.place)?.name)), ...L("Who is there", whoIn(s).map((c) => str(c.name)).filter(Boolean).join(", ")), ...L("Storylines", linesIn(s).map((l) => str(l.name)).join(", ")), ...long(s.id, "notes")])] } }] : [];
  const bent = proj ? list(sp.cast).map((c) => { const a = arcOf(c.id, proj), l = story(proj).map((s) => [s, stepOf(c.id, s.id)]).filter(([, x]) => x.change || x.knows), top = [...L("At the start", str(a.from)), ...L("What changes them", str(a.turn)), ...L("At the end", str(a.to))]; return top.length || l.length ? [H(c.name || "No name"), ...top, ...l.flatMap(([s, x]) => [...L(str(s.title) || "Untitled", str(x.change) || " "), ...L("What they know now", str(x.knows))])] : []; }).flat() : []; if (bent.length) plan.push({ title: "Character arcs", kind: "chapter", doc: { type: "doc", content: bent } });
  return { title: `The world of ${p?.title || sp.meta.get("name")}`, author: "", about: "", pages: [...cast, ...world, ...plan, ...ages].map((g) => ({ ...g, doc: { ...g.doc, content: g.doc.content.length ? g.doc.content : [P("")] } })), look: { font: "Literata", size: 16, line: 1.5, first: 0, before: 0, after: 9, brk: "* * *" }, lay: { ...layOf(p || {}), sub: "", rights: "", dedic: "", bio: "", cover: false, start: "plain" } };
}
export const LABEL = { nicks: "Also called", pronouns: "Pronouns", age: "Age", role: "Role", species: "Kind", look: "Looks", personality: "Personality", voice: "Voice", wants: "Wants", fears: "Fears", secret: "Secret", flaw: "Flaw", quirk: "Habit", alias: "Goes by", change: "What is different here" };

/* photos in the text become JPEGs, which every reader can open */
export async function photos(b) {
  const ids = new Set(b.cover ? [b.cover] : []), out = new Map();
  const walk = (n) => { if (n.type === "photo") ids.add(n.attrs.id); (n.content || []).forEach(walk); };
  b.pages.forEach((p) => walk(p.doc));
  for (const id of ids) {
    try {
      const f = (b.book && id === b.cover && (await coverImage(b.book, b.book.cover ? await blobOf(id) : null, b.author))) || (await blobOf(id)), i = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement("canvas");
      c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
      const j = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.88));
      out.set(id, { name: `photo${out.size + 1}.jpg`, bytes: new Uint8Array(await j.arrayBuffer()), w: c.width, h: c.height });
    } catch {}
  }
  return out;
}

/* for a book the scenes of a chapter follow each other, and its first words can be marked. "sc" are the capitals, "dropcap" is the large letter */
const begin = (nodes, start) => {
  const i = nodes.findIndex((n) => n.type === "paragraph" && plain(n).trim()), n = nodes[i], t = n?.content?.[0]; if (start === "plain" || i !== 0 || t?.type !== "text") return nodes;
  const cut = start === "cap" ? /^["“‘'«]?\p{L}/u.exec(t.text)?.[0].length || 0 : /^[^,;:.!?…—]{0,26}(?=[,;:.!?…—]|$)/.exec(t.text)?.[0].length || Math.max(0, t.text.slice(0, 26).lastIndexOf(" ")); if (!cut || (start === "cap" && (n.attrs?.textAlign === "center" || plain(n).length < 160))) return nodes;
  const a = { ...t, text: start === "cap" ? t.text.slice(0, cut) : t.text.slice(0, cut).toUpperCase(), marks: [...(t.marks || []), { type: start === "cap" ? "dropcap" : "sc" }] }, rest = t.text.slice(cut);
  return [{ ...n, content: [a, ...(rest ? [{ ...t, text: rest }] : []), ...n.content.slice(1)] }, ...nodes.slice(1)];
};
const partsOf = (b, look) => (look !== "print" ? b.pages : chaptersOf(b.pages).map((c) => {
  const l = []; for (const g of c.parts) { const n = trimmed(g.doc); if (!n.length) continue; if (l.length && !(b.lay.scenes && g.title)) l.push({ type: "horizontalRule" }); if (b.lay.scenes && g.title) l.push({ type: "heading", attrs: { level: 2, textAlign: b.lay.open === "modern" ? "left" : "center" }, content: [{ type: "text", text: g.title }] }); l.push(...n); }
  /* the first paragraph after a title or a break isn't moved in */
  const flat = l.map((n, i) => (n.type === "paragraph" && l[i - 1]?.type !== "paragraph" && own(n).first === null ? { ...n, attrs: { ...n.attrs, first: 0 } } : n));
  return { title: c.title, doc: { type: "doc", content: begin(flat, b.lay.start) } };
}));

/* ---- web page, and the inside of an EPUB ---- */
const TAG = { bold: "strong", italic: "em", underline: "u", strike: "s", code: "code" };
export function toHtml(n, o) {
  const kids = () => (n.content || []).map((k) => toHtml(k, o)).join("");
  const al0 = [n.attrs?.textAlign && n.attrs.textAlign !== "left" && `text-align:${x(n.attrs.textAlign)}`, n.attrs?.textAlign === "center" && own(n).first === null && "text-indent:0", /^(paragraph|heading)$/.test(n.type) && cssOf(n, roomy(o))].filter(Boolean).join(";"), al = al0 ? ` style="${al0}"` : "";
  switch (n.type) {
    case "text": {
      const s = styleOf(n), css = [s.color && `color:#${s.color}`, s.mark && `background-color:#${s.mark}`, s.size && `font-size:${(s.size / o.size).toFixed(2)}em`, s.font && `font-family:'${x(s.font)}',serif`].filter(Boolean).join(";");
      let t = x(n.text);
      for (const k in TAG) if (s[k]) t = o.xml && k === "underline" ? `<span style="text-decoration:underline">${t}</span>` : `<${TAG[k]}>${t}</${TAG[k]}>`;
      if (css) t = `<span style="${css}">${t}</span>`;
      if (s.sc || s.dropcap) t = `<span class="${s.sc ? "sc" : "cap1"}">${t}</span>`;
      return s.href ? `<a href="${x(s.href)}">${t}</a>` : t;
    }
    case "hardBreak": return "<br/>";
    case "horizontalRule": return `<p class="brk">${x(o.brk)}</p>`;
    case "paragraph": return `<p${al}>${kids() || "&#160;"}</p>\n`;
    case "heading": { const h = Math.min(6, (n.attrs?.level || 1) + 1); return `<h${h}${al}>${kids()}</h${h}>\n`; }
    case "blockquote": return `<blockquote>${kids()}</blockquote>\n`;
    case "bulletList": return `<ul>${kids()}</ul>\n`;
    case "orderedList": return `<ol>${kids()}</ol>\n`;
    case "listItem": return `<li>${kids()}</li>`;
    case "photo": { const p = o.pics?.get(n.attrs.id); return p ? `<div class="photo"><img src="${o.src(p)}" alt="${x(n.attrs.cap)}" style="width:${n.attrs.size | 0}%"/>${n.attrs.cap ? `<p class="cap">${x(n.attrs.cap)}</p>` : ""}</div>\n` : ""; }
    default: return kids();
  }
}
const css = (l, web) => `body{font-family:${web ? `'${l.font}',` : ""}Georgia,serif;line-height:${l.line};${web ? `font-size:${l.size}px;max-width:38em;margin:3em auto;padding:0 1.2em;` : "margin:0 5%;"}}
h1{text-align:center;font-weight:normal;margin:3em 0 2em;line-height:1.2}h2,h3{line-height:1.25;margin:1.6em 0 .6em}
p{margin:0 0 ${+(l.after * roomy(l)).toFixed(1)}pt;padding-top:${+(l.before * roomy(l)).toFixed(1)}pt}${l.first ? `p+p{text-indent:${l.first}em}li p+p{text-indent:0}` : ""}.brk{text-align:center;margin:1.4em 0;text-indent:0}.photo{text-align:center;margin:1.4em 0}.photo img{max-width:100%}.cap{font-size:.85em;font-style:italic;text-indent:0}blockquote{margin:1em 1.6em;font-style:italic}.by{text-align:center;text-indent:0}`;
const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
/* what a book has more of: how chapters open, and the pages before and after the story */
const bookCss = (y, l) => { const left = y.open === "modern", f = y.face ? `font-family:'${x(y.face)}',Georgia,serif;` : ""; return `h1{${f}margin:18% 0 .4em;text-align:${left ? "left" : "center"};${left ? "font-weight:bold;" : ""}}h1 .over{display:block;font:normal .5em Georgia,serif;letter-spacing:.14em;text-transform:uppercase;margin-bottom:.7em}h1 .no{display:block;font-size:2.4em;line-height:1.1}.orn{text-align:center;text-indent:0;margin:.4em 0 2em}.under{margin:0 0 2.2em;border:0;border-top:1.5px solid;width:3em}h2,h3{${f}}h3{font-weight:normal;font-style:italic}.sc{font-size:.86em;letter-spacing:.05em}.cap1{float:left;${f}font-size:3.5em;line-height:.8;padding:.06em .08em 0 0}${y.even ? "p{text-align:justify}h1,h2,h3,.brk,.orn,.by,.cap,.ded{text-align:" + (left ? "left" : "center") + "}.brk,.orn,.cap,.ded,.rights{text-align:center}.rights{text-align:left}" : ""}.sub{font-style:italic;text-indent:0;margin:0 0 1em;text-align:${left ? "left" : "center"}}.ded{font-style:italic;margin-top:30%;text-align:center;text-indent:0}.rights p{font-size:.85em;text-indent:0;text-align:left;margin:0 0 .3em}`; };
const heading = (t, y, l) => { const { over, name, n } = nameOf(t), num1 = y.open === "number" && n, bare = !over && /^(chapter\s+)?[\w-]+$/i.test(name); return `<h1>${num1 ? `<span class="no">${n}</span>${bare ? "" : x(name)}` : `${over ? `<span class="over">${x(over)}</span>` : ""}${x(name)}`}</h1>` + (y.open === "classic" || (y.open === "number" && !n) ? `<p class="orn">${x(l.brk)}</p>` : y.open === "modern" ? '<hr class="under"/>' : ""); };
const lines1 = (t, c = "") => t.split("\n").filter((q) => q.trim()).map((q) => `<p${c}>${x(q)}</p>`).join("");
const web = async (b, look) => {
  const pics = await photos(b), B = look === "print" ? specOf(b, look) : null, y = b.lay, l = B ? { ...b.look, before: b.look.before, brk: b.look.brk } : b.look, o = { ...l, pics, src: (p) => "data:image/jpeg;base64," + b64(p.bytes) }, cover = B?.cover && pics.get(b.cover), side = (a, z) => `margin:${B.margin.top}pt ${z}pt ${B.margin.bottom}pt ${a}pt`, no = B && { mid: ["@bottom-center", "@bottom-center"], out: ["@bottom-right", "@bottom-left"], top: ["@top-right", "@top-left"] }[y.num], num1 = "{content:counter(page);font:9pt Georgia,serif}";
  const page = B ? `@page{size:${B.W}pt ${B.H}pt}@page :right{${side(B.margin.inner, B.margin.outer)}${no ? `;${no[0]}${num1}` : ""}}@page :left{${side(B.margin.outer, B.margin.inner)}${no ? `;${no[1]}${num1}` : ""}}@page bare{@bottom-center{content:none}@bottom-left{content:none}@bottom-right{content:none}@top-left{content:none}@top-right{content:none}}.bare{page:bare;break-after:page}` : "", front = B && y.front;
  return new Blob([`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${x(b.title)}</title><style>${css(l, true)}${B ? bookCss(y, l) : ""}h1{break-before:${B && y.right ? "right" : "page"}}.t{break-before:auto}${page}@media print{body{margin:0;max-width:none;padding:0;font-size:${B ? B.pt + "pt;line-height:" + B.lead : "12pt"}${B ? ";hyphens:auto" : ""}}}</style></head><body>${cover ? `<div class="photo bare"><img src="${o.src(cover)}" alt=""/></div>` : ""}${!B || front ? `<div class="${B ? "bare" : ""}"><h1 class="t">${x(b.title)}</h1>${B && y.sub ? `<p class="sub">${x(y.sub)}</p>` : ""}<p class="by">${x(b.author)}</p></div>` : ""}${front && y.rights ? `<div class="rights bare">${lines1(y.rights)}</div>` : ""}${front && y.dedic ? `<div class="bare">${lines1(y.dedic, ' class="ded"')}</div>` : ""}${partsOf(b, look).map((p) => `${B ? heading(p.title, y, l) : `<h1>${x(p.title)}</h1>`}${toHtml(p.doc, o)}`).join("")}${front && y.bio ? `<h1>${writers(b.author)}</h1>${lines1(y.bio)}` : ""}</body></html>`], { type: "text/html" });
};

async function epub(b, look) {
  const B = look === "print", y = b.lay, front = B && y.front;
  const pics = await photos(b), o = { ...b.look, xml: true, pics, src: (p) => "img/" + p.name }, id = "urn:uuid:" + crypto.randomUUID(), lang = (navigator.language || "en").split("-")[0], cover = pics.get(b.cover);
  const doc = (t, body) => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}"><head><title>${x(t)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>${body}</body></html>`;
  const c = partsOf(b, look).map((p, i) => ({ f: `part${i + 1}.xhtml`, t: p.title || `Part ${i + 1}`, h: doc(p.title || `Part ${i + 1}`, `${B ? heading(p.title, y, b.look) : `<h1>${x(p.title)}</h1>`}${toHtml(p.doc, o)}`) })), more = [];
  if (front && y.bio) c.push({ f: "about.xhtml", t: writers(b.author), h: doc(writers(b.author), `<h1>${writers(b.author)}</h1>${lines1(y.bio)}`) });
  if (front && y.rights) more.push({ f: "rights.xhtml", h: doc("Copyright", `<div class="rights">${lines1(y.rights)}</div>`) });
  if (front && y.dedic) more.push({ f: "dedication.xhtml", h: doc("Dedication", lines1(y.dedic, ' class="ded"')) });
  const z = { mimetype: [strToU8("application/epub+zip"), { level: 0 }], "META-INF/container.xml": strToU8(`<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`) };
  z["OEBPS/style.css"] = strToU8(css(b.look) + (B ? bookCss(y, b.look) : ""));
  z["OEBPS/title.xhtml"] = strToU8(doc(b.title, `${cover ? `<div class="photo"><img src="img/${cover.name}" alt=""/></div>` : ""}<h1>${x(b.title)}</h1>${front && y.sub ? `<p class="sub">${x(y.sub)}</p>` : ""}<p class="by">${x(b.author)}</p>${b.about ? `<p>${x(b.about)}</p>` : ""}`));
  for (const p of [...more, ...c]) z["OEBPS/" + p.f] = strToU8(p.h);
  for (const p of pics.values()) z["OEBPS/img/" + p.name] = [p.bytes, { level: 0 }];
  z["OEBPS/nav.xhtml"] = strToU8(doc("Contents", `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${c.map((p) => `<li><a href="${p.f}">${x(p.t)}</a></li>`).join("")}</ol></nav>`));
  z["OEBPS/toc.ncx"] = strToU8(`<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${x(b.title)}</text></docTitle><navMap>${c.map((p, i) => `<navPoint id="n${i}" playOrder="${i + 1}"><navLabel><text>${x(p.t)}</text></navLabel><content src="${p.f}"/></navPoint>`).join("")}</navMap></ncx>`);
  z["OEBPS/book.opf"] = strToU8(`<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${id}</dc:identifier><dc:title>${x(b.title)}</dc:title><dc:language>${lang}</dc:language>${b.author ? `<dc:creator>${x(b.author)}</dc:creator>` : ""}${b.about ? `<dc:description>${x(b.about)}</dc:description>` : ""}<meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta>${cover ? `<meta name="cover" content="${cover.name.replace(".", "_")}"/>` : ""}</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="style.css" media-type="text/css"/><item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>${more.map((p, i) => `<item id="m${i}" href="${p.f}" media-type="application/xhtml+xml"/>`).join("")}${c.map((p, i) => `<item id="c${i}" href="${p.f}" media-type="application/xhtml+xml"/>`).join("")}${[...pics.values()].map((p) => `<item id="${p.name.replace(".", "_")}" href="img/${p.name}" media-type="image/jpeg"${p === cover ? ' properties="cover-image"' : ""}/>`).join("")}</manifest><spine toc="ncx"><itemref idref="title"/>${more.map((_, i) => `<itemref idref="m${i}"/>`).join("")}<itemref idref="nav"${B && !y.toc ? ' linear="no"' : ""}/>${c.map((_, i) => `<itemref idref="c${i}"/>`).join("")}</spine></package>`);
  return new Blob([zipSync(z)], { type: "application/epub+zip" });
}

/* ---- Word ---- */
async function docx(b, look) {
  const plainLook = look === "manuscript", B = look === "print" ? specOf(b, look) : null, y = b.lay, left = B && y.open === "modern";
  const l = plainLook ? { font: "Times New Roman", size: 16, line: 2, first: 1.5, before: 0, after: 0, brk: "#" } : B ? { font: B.font, size: B.pt / 0.75, line: B.lead, first: B.first, before: B.before * B.fit, after: B.after * B.fit, brk: B.brk } : b.look, pics = await photos(b), links = [], more = {}, half = (s) => Math.round(s * 0.75 * 2);
  const run = (n) => {
    if (n.type === "hardBreak") return "<w:r><w:br/></w:r>";
    if (n.type !== "text") return "";
    const s = styleOf(n), f = plainLook ? "" : s.font; if (B && s.size) s.size *= B.scale / 0.75; if (s.sc) s.size = (s.size || l.size) * 0.86;
    if (s.dropcap) return "";
    const r = `<w:r><w:rPr>${f ? `<w:rFonts w:ascii="${x(f)}" w:hAnsi="${x(f)}" w:cs="${x(f)}"/>` : ""}${s.bold ? "<w:b/>" : ""}${s.italic ? "<w:i/>" : ""}${s.strike ? "<w:strike/>" : ""}${s.color && !plainLook ? `<w:color w:val="${s.color}"/>` : ""}${s.sc ? `<w:spacing w:val="${Math.round(B.pt)}"/>` : ""}${s.size && !plainLook ? `<w:sz w:val="${half(s.size)}"/>` : ""}${s.underline || s.href ? '<w:u w:val="single"/>' : ""}${s.mark && !plainLook ? `<w:shd w:val="clear" w:color="auto" w:fill="${s.mark}"/>` : ""}</w:rPr><w:t xml:space="preserve">${x(n.text)}</w:t></w:r>`;
    if (!s.href) return r;
    links.push(s.href);
    return `<w:hyperlink r:id="link${links.length}">${r}</w:hyperlink>`;
  };
  /* spacing of single paragraphs, in twentieths of a point */
  const space = (n) => { const o = plainLook ? {} : own(n), T = (v) => Math.round(v * 20), sp1 = [o.before != null && `w:before="${T(o.before)}"`, o.after != null && `w:after="${T(o.after)}"`, o.lh != null && `w:line="${Math.round(240 * o.lh)}" w:lineRule="auto"`].filter(Boolean).join(" "), first = o.first ?? (n.attrs?.textAlign === "center" ? 0 : null), ind = [o.left != null && `w:left="${T(o.left * l.size * 1.5)}"`, first != null && `w:firstLine="${Math.round(first * 480)}"`].filter(Boolean).join(" "); return (sp1 ? `<w:spacing ${sp1}/>` : "") + (ind ? `<w:ind ${ind}/>` : ""); };
  const para = (n, st, more = "") => { const drop = n.content?.[0]?.marks?.some((m) => m.type === "dropcap") ? n.content[0].text : "", a = { center: "center", right: "right", justify: "both" }[n.attrs?.textAlign]; return (drop ? dropcap(drop) : "") + `<w:p><w:pPr>${st ? `<w:pStyle w:val="${st}"/>` : ""}${more}${more ? "" : space(n)}${a ? `<w:jc w:val="${a}"/>` : ""}</w:pPr>${(n.content || []).map(run).join("")}</w:p>`; };
  /* a large first letter is a small frame three lines high */
  const dropcap = (t) => { const h = Math.round(3 * B.pt * B.lead * 20), f = x(B.face || B.font); return `<w:p><w:pPr><w:keepNext/><w:framePr w:dropCap="drop" w:lines="3" w:hSpace="40" w:wrap="around" w:vAnchor="text" w:hAnchor="text"/><w:spacing w:before="0" w:after="0" w:line="${h}" w:lineRule="exact"/><w:ind w:firstLine="0"/><w:jc w:val="left"/><w:textAlignment w:val="baseline"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/><w:position w:val="${-Math.round(B.pt * 0.6)}"/><w:sz w:val="${Math.round(((2 * B.pt * B.lead + B.pt * 0.68) / 0.68) * 2)}"/></w:rPr><w:t>${x(t)}</w:t></w:r></w:p>`; };
  const wide = B ? (B.W - B.margin.inner - B.margin.outer) * 12700 : 5943600, tall = B ? B.H * 12700 * 0.6 : 7300000;
  let k = 0;
  const pic = (id, size, cap) => {
    const p = pics.get(id); if (!p) return "";
    k++; let w = (wide * Math.min(100, size)) / 100, h = (w * p.h) / p.w; if (h > tall) { w *= tall / h; h = tall; } w |= 0; h |= 0;
    return `<w:p><w:pPr><w:ind w:firstLine="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${k}" name="Photo ${k}" descr="${x(cap)}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${k}" name="${p.name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${p.name.replace(".jpg", "")}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>${cap ? para(P(cap, [{ type: "italic" }]), "Middle") : ""}`;
  };
  let lists = 0;
  const block = (n, st, more) => {
    const kids = (s, m) => (n.content || []).map((q) => block(q, s, m)).join("");
    switch (n.type) {
      case "paragraph": return para(n, st, more);
      case "heading": return para(n, "Heading" + Math.min(3, (n.attrs?.level || 1) + 1));
      case "horizontalRule": return para(P(l.brk), "Middle");
      case "blockquote": return kids("Quote");
      case "bulletList": return kids("Item", '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>');
      case "orderedList": lists++; return kids("Item", `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${lists + 1}"/></w:numPr>`);
      case "listItem": return (n.content || []).map((q, i) => block(q, "Item", i ? "" : more)).join("");
      case "photo": return pic(n.attrs.id, n.attrs.size, n.attrs.cap);
      default: return kids(st, more);
    }
  };
  /* a book is made of sections: each chapter is one, so its first page can be without a line at the top */
  const T = (v) => Math.round(v * 20), sect = (o = {}) => `<w:sectPr>${o.refs || ""}<w:type w:val="${o.right ? "oddPage" : "nextPage"}"/><w:pgSz w:w="${T(B.W)}" w:h="${T(B.H)}"/><w:pgMar w:top="${T(B.margin.top)}" w:right="${T(B.margin.outer)}" w:bottom="${T(B.margin.bottom)}" w:left="${T(B.margin.inner)}" w:header="${T(B.margin.top * 0.45)}" w:footer="${T(B.margin.bottom * 0.4)}" w:gutter="0"/>${o.low ? '<w:vAlign w:val="bottom"/>' : ""}${o.refs ? "<w:titlePg/>" : ""}</w:sectPr>`;
  const close = (xml, sec) => { const i = xml.lastIndexOf("<w:p><w:pPr>"), j = xml.indexOf("</w:pPr>", i); return xml.slice(0, j) + sec + xml.slice(j); };
  /* space at the top of a page is an empty line of that height, because some programs leave out the space before a title there */
  const air = (h) => `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${T(h)}" w:lineRule="exact"/><w:ind w:firstLine="0"/></w:pPr></w:p>`;
  const bookBody = () => {
    const front = [], W = T(B.W - B.margin.inner - B.margin.outer), field = '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>', jc = (v) => `<w:pPr><w:tabs><w:tab w:val="right" w:pos="${W}"/></w:tabs><w:spacing w:before="0" w:after="0"/><w:ind w:firstLine="0"/><w:jc w:val="${v}"/></w:pPr>`, up = y.num === "top";
    const say = (t) => (t ? `<w:r><w:rPr><w:caps/><w:spacing w:val="20"/><w:sz w:val="${Math.round(B.pt * 1.48)}"/></w:rPr><w:t xml:space="preserve">${x(t.length > 48 ? t.slice(0, 47).trimEnd() + "…" : t)}</w:t></w:r>` : ""), tab = "<w:r><w:tab/></w:r>", file = (n, kind, inside) => { more[n] = [kind, inside]; return n; };
    const headL = y.top === "both" ? b.author || b.title : y.top ? b.title : "", foot = (side) => (y.num && !up ? `<w:p>${jc(y.num === "mid" ? "center" : side)}${field}</w:p>` : `<w:p>${jc("center")}</w:p>`);
    file("fRight", "ftr", foot("right")); file("fLeft", "ftr", foot("left")); file("fFirst", "ftr", y.num ? `<w:p>${jc(y.num === "out" ? "right" : "center")}${field}</w:p>` : `<w:p>${jc("center")}</w:p>`); file("hFirst", "hdr", `<w:p>${jc("center")}</w:p>`); file("hLeft", "hdr", `<w:p>${up ? jc("left") + field + tab + say(headL) : jc("center") + say(headL)}</w:p>`);
    const ref = (k, n, t) => `<w:${k}Reference w:type="${t}" r:id="${n}"/>`;
    if (B.cover && pics.get(b.cover)) front.push([pic(b.cover, 100, "")]);
    if (y.front) {
      front.push([air(B.H * 0.15) + para(P(b.title), "Title") + (y.sub ? para(P(y.sub, [{ type: "italic" }]), left ? "Flush" : "Middle") : "") + (left ? "" : para(P(l.brk), "Middle")) + (b.author ? para(P(b.author), left ? "Flush" : "Middle") : ""), { right: front.length > 0 }]);
      if (y.rights) front.push([y.rights.split("\n").map((t) => para(P(t), "Small")).join(""), { low: true }]);
      if (y.dedic) front.push([air(B.H * 0.22) + y.dedic.split("\n").map((t) => para(P(t, [{ type: "italic" }]), "Middle")).join(""), { right: true }]);
    }
    const chs = partsOf(b, look);
    if (y.toc && chs.length > 1) front.push([air(B.H * 0.06) + para(P("Contents"), "Front") + chs.map((c, i) => `<w:p><w:pPr><w:pStyle w:val="Toc"/><w:tabs><w:tab w:val="right" w:pos="${W}"/></w:tabs></w:pPr>${i ? "" : '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-1" \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>'}<w:hyperlink w:anchor="ch${i}"><w:r><w:t xml:space="preserve">${x(c.title || "Untitled")}</w:t></w:r></w:hyperlink>${i === chs.length - 1 ? '<w:r><w:fldChar w:fldCharType="end"/></w:r>' : ""}</w:p>`).join(""), { right: true }]);
    const body = chs.map((c, i) => {
      const { over, name, n } = nameOf(c.title), big = y.open === "number" && n, bare = !over && /^(chapter\s+)?[\w-]+$/i.test(name), r1 = (t, rp = "") => `<w:r>${rp ? `<w:rPr>${rp}</w:rPr>` : ""}<w:t xml:space="preserve">${x(t)}</w:t></w:r>`, br = "<w:r><w:br/></w:r>";
      const head = big ? r1(String(n), `<w:sz w:val="${Math.round(B.pt * 8.8)}"/>`) + (bare ? "" : br + r1(name, `<w:sz w:val="${Math.round(B.pt * 2.7)}"/>`)) : (over ? r1(over, `<w:rFonts w:ascii="${x(B.font)}" w:hAnsi="${x(B.font)}"/><w:b w:val="0"/><w:caps/><w:spacing w:val="30"/><w:sz w:val="${Math.round(B.pt * 1.6)}"/>`) + br : "") + r1(name);
      const xml = air(B.H * 0.1) + `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:bookmarkStart w:id="${i + 10}" w:name="ch${i}"/>${head}<w:bookmarkEnd w:id="${i + 10}"/></w:p>` + (y.open === "classic" || (y.open === "number" && !n) ? para(P(l.brk), "Ornament") : "") + block(c.doc);
      const t = y.top === "both" ? b.title : y.top ? name : "", h = file("hRight" + i, "hdr", `<w:p>${up ? jc("left") + say(t) + tab + field : jc("center") + say(t)}</w:p>`);
      return [xml + (c.doc.content?.length ? "" : para(P(""))), { right: y.right || (!i && y.front), refs: ref("header", "hLeft", "even") + ref("header", h, "default") + ref("header", "hFirst", "first") + ref("footer", "fLeft", "even") + ref("footer", "fRight", "default") + ref("footer", "fFirst", "first") }];
    });
    const all = [...front, ...body]; if (y.front && y.bio) all.push([air(B.H * 0.06) + para(P(writers(b.author)), "Front") + y.bio.split("\n").filter((t) => t.trim()).map((t) => para(P(t))).join(""), { right: true }]);
    return all.map(([xml, o], i) => (i < all.length - 1 ? close(xml, sect(o)) : xml + sect(o))).join("");
  };
  const body = B ? bookBody() : para(P(b.title), "Title") + (b.author ? para(P(b.author), "Middle") : "") + (b.cover ? pic(b.cover, 60, "") : "") + b.pages.map((p) => para(P(p.title), "Heading1") + block(p.doc)).join("");
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const st = (id, name, ppr, rpr = "", on = "Normal") => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="${on}"/><w:next w:val="Normal"/><w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`, no = '<w:ind w:firstLine="0"/>', mid = '<w:jc w:val="center"/>', sz = half(l.size);
  const faceR = B?.face ? `<w:rFonts w:ascii="${x(B.face)}" w:hAnsi="${x(B.face)}" w:cs="${x(B.face)}"/>` : "", at = left ? '<w:jc w:val="left"/>' : mid, flat = '<w:jc w:val="left"/>';
  const bookStyles = () => st("Title", "Title", `<w:spacing w:before="0" w:after="240" w:line="264" w:lineRule="auto"/>${no}${at}`, `${faceR}${left ? "<w:b/>" : ""}<w:sz w:val="${Math.round(B.pt * 5.4)}"/>`) + st("Heading1", "heading 1", `<w:keepNext/><w:spacing w:before="0" w:after="${T(B.pt * (y.open === "classic" ? 0.6 : 2.2))}" w:line="276" w:lineRule="auto"/>${no}${at}<w:outlineLvl w:val="0"/>`, `${faceR}${left ? "<w:b/>" : ""}<w:sz w:val="${Math.round(B.pt * 3.5)}"/>`) + st("Front", "Front heading", `<w:keepNext/><w:spacing w:before="0" w:after="${T(B.pt * 1.8)}"/>${no}${at}`, `${faceR}<w:sz w:val="${Math.round(B.pt * 3)}"/>`) + st("Ornament", "Ornament", `<w:keepNext/><w:spacing w:before="0" w:after="${T(B.pt * 1.8)}"/>${no}${mid}`) + st("Toc", "toc 1", `<w:spacing w:before="0" w:after="${T(B.pt * 0.35)}"/>${no}${flat}`) + st("Small", "Copyright", `<w:spacing w:before="0" w:after="0"/>${no}${flat}`, `<w:sz w:val="${Math.round(B.pt * 1.6)}"/>`) + st("Flush", "Flush left", `<w:spacing w:before="120" w:after="120"/>${no}${flat}`);
  const styles = `${H}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${l.font}" w:hAnsi="${l.font}" w:cs="${l.font}"/><w:sz w:val="${sz}"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:before="${Math.round(l.before * 20)}" w:after="${Math.round(l.after * 20)}" w:line="${Math.round(240 * (plainLook ? 2 : l.line * 0.8))}" w:lineRule="auto"/>${l.first ? `<w:ind w:firstLine="${B ? T(l.first * B.pt) : Math.round(l.first * 480)}"/>` : ""}${B && y.even ? '<w:jc w:val="both"/>' : ""}</w:pPr></w:style>${B ? bookStyles() : `${st("Title", "Title", `<w:spacing w:before="${plainLook ? 3600 : 2400}" w:after="240"/>${no}${mid}`, `<w:sz w:val="${plainLook ? sz : sz * 2}"/>`)}${st("Heading1", "heading 1", `<w:keepNext/><w:pageBreakBefore/><w:spacing w:before="1200" w:after="480"/>${no}${mid}<w:outlineLvl w:val="0"/>`, `<w:sz w:val="${plainLook ? sz : Math.round(sz * 1.5)}"/>`)}`}${st("Heading2", "heading 2", `<w:keepNext/><w:spacing w:before="320" w:after="120"/>${no}${B ? at : ""}<w:outlineLvl w:val="1"/>`, `<w:b/><w:sz w:val="${plainLook ? sz : Math.round(sz * 1.25)}"/>`)}${st("Heading3", "heading 3", `<w:keepNext/><w:spacing w:before="240" w:after="80"/>${no}${B ? flat : ""}<w:outlineLvl w:val="2"/>`, "<w:b/>")}${st("Quote", "Quote", '<w:ind w:left="720" w:right="720" w:firstLine="0"/>', "<w:i/>")}${st("Middle", "Centered", `<w:spacing w:before="200" w:after="200"/>${no}${mid}`)}${st("Item", "List Paragraph", '<w:ind w:left="720" w:firstLine="0"/>')}</w:styles>`;
  const abs = (i, f, t) => `<w:abstractNum w:abstractNumId="${i}"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${f}"/><w:lvlText w:val="${t}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`;
  const z = {
    "[Content_Types].xml": `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>${Object.entries(more).map(([n, [t]]) => `<Override PartName="/word/${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${t === "hdr" ? "header" : "footer"}+xml"/>`).join("")}${B ? '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' : ""}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    "_rels/.rels": `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="r2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    "docProps/core.xml": `${H}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${x(b.title)}</dc:title><dc:creator>${x(b.author)}</dc:creator></cp:coreProperties>`,
    "word/document.xml": `${H}<w:document ${NS}><w:body>${body}${B ? "" : `<w:sectPr><w:footerReference w:type="default" r:id="foot"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>`}</w:body></w:document>`,
    "word/styles.xml": styles,
    "word/footer1.xml": `${H}<w:ftr ${NS}><w:p><w:pPr>${no}${mid}</w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>PAGE</w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
    "word/numbering.xml": `${H}<w:numbering ${NS}>${abs(0, "bullet", "•")}${abs(1, "decimal", "%1.")}<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${Array.from({ length: lists }, (_, i) => `<w:num w:numId="${i + 2}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join("")}</w:numbering>`,
    "word/_rels/document.xml.rels": `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="num" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="foot" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${Object.entries(more).map(([n, [t]]) => `<Relationship Id="${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${t === "hdr" ? "header" : "footer"}" Target="${n}.xml"/>`).join("")}${B ? '<Relationship Id="fonts" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/><Relationship Id="settings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>' : ""}${[...pics.values()].map((p) => `<Relationship Id="${p.name.replace(".jpg", "")}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${p.name}"/>`).join("")}${links.map((u, i) => `<Relationship Id="link${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${x(u)}" TargetMode="External"/>`).join("")}</Relationships>`,
  };
  for (const [n, [t, inside]] of Object.entries(more)) z[`word/${n}.xml`] = `${H}<w:${t} ${NS}>${inside}</w:${t}>`;
  if (B) z["word/settings.xml"] = `${H}<w:settings ${NS}><w:embedTrueTypeFonts/><w:mirrorMargins/><w:autoHyphenation/><w:consecutiveHyphenLimit w:val="2"/><w:doNotHyphenateCaps/><w:evenAndOddHeaders/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;
  /* the fonts of the book come along in the file, so it looks the same on a computer that doesn't have them. Word wants the first 32 bytes mixed with a key */
  const inside = {};
  if (B) {
    const l = []; for (const f of new Set([B.font, B.face].filter((f) => FILES[f]))) { const kinds = []; for (const [tag, w, s] of [["Regular", 400, "normal"], ["Bold", 700, "normal"], ["Italic", 400, "italic"], ["BoldItalic", 700, "italic"]]) { const t = await ttf(`${FILES[f][0]}-latin-${w}-${s}`).catch(() => null); if (!t) continue; const key = crypto.randomUUID().toUpperCase(), k = key.replace(/-/g, "").match(/../g).map((h) => parseInt(h, 16)).reverse(), u = t.slice(); for (let i = 0; i < 32; i++) u[i] ^= k[i % 16]; const n = `font${Object.keys(inside).length + 1}`; inside[n] = u; kinds.push(`<w:embed${tag} r:id="${n}" w:fontKey="{${key}}"/>`); } if (kinds.length) l.push(`<w:font w:name="${x(f)}">${kinds.join("")}</w:font>`); }
    z["word/fontTable.xml"] = `${H}<w:fonts ${NS}>${l.join("")}</w:fonts>`; z["word/_rels/fontTable.xml.rels"] = `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${Object.keys(inside).map((n) => `<Relationship Id="${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/${n}.odttf"/>`).join("")}</Relationships>`;
  }
  const zz = Object.fromEntries(Object.entries(z).map(([n, t]) => [n, strToU8(t)])); for (const n in inside) zz[`word/fonts/${n}.odttf`] = inside[n];
  for (const p of pics.values()) zz["word/media/" + p.name] = p.bytes;
  return new Blob([zipSync(zz)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

/* the older Word format, for programs that don't know .docx. Inside it is rich text, which Word and everything like it opens */
async function doc(b, look) {
  const plainLook = look === "manuscript", B = look === "print" ? specOf(b, look) : null, y = b.lay;
  const l = plainLook ? { font: "Times New Roman", size: 16, line: 2, first: 1.5, before: 0, after: 0, brk: "#" } : B ? { font: B.font, size: B.pt / 0.75, line: B.lead, first: B.first, before: B.before * B.fit, after: B.after * B.fit, brk: B.brk } : b.look, pics = await photos(b), fonts = [l.font], cols = [];
  const t = (s) => [...String(s).replace(/[\u0000-\u0008\u000b-\u001f]/g, "")].map((c) => (/[\\{}]/.test(c) ? "\\" + c : c === "\n" ? "\\line " : c === "\t" ? "\\tab " : c < "\u0080" ? c : [...Array(c.length).keys()].map((i) => { const n = c.charCodeAt(i); return `\\u${n > 32767 ? n - 65536 : n}?`; }).join(""))).join("");
  const at = (list1, v) => { let i = list1.indexOf(v); if (i < 0) i = list1.push(v) - 1; return i; }, half = (s) => Math.round(s * 1.5);
  const run = (n) => { if (n.type === "hardBreak") return "\\line "; if (n.type !== "text") return ""; const s = styleOf(n); if (B && s.size) s.size *= B.scale / 0.75; if (s.sc) s.size = (s.size || l.size) * 0.86; /* the space ends the last command. Without a command it would be a space in the text */ const cmd = `${s.bold ? "\\b" : ""}${s.italic ? "\\i" : ""}${s.underline ? "\\ul" : ""}${s.strike ? "\\strike" : ""}${s.color && !plainLook ? `\\cf${at(cols, s.color) + 1}` : ""}${s.mark && !plainLook ? `\\chcbpat${at(cols, s.mark) + 1}` : ""}${s.font && !plainLook ? `\\f${at(fonts, s.font)}` : ""}${s.size && !plainLook ? `\\fs${half(s.size)}` : ""}`; return cmd ? `{${cmd} ${t(n.text)}}` : t(n.text); };
  const para = (n, f = "") => { const o = plainLook ? {} : own(n), T = (v) => Math.round(v * 20); return `\\pard\\sl${Math.round(240 * (o.lh ?? (plainLook ? 2 : l.line / LINE)))}\\slmult1\\fi${Math.round((o.first ?? (n.attrs?.textAlign === "center" ? 0 : l.first)) * 480)}\\sb${T(o.before ?? l.before)}\\sa${T(o.after ?? l.after)}${o.left ? `\\li${T(o.left * l.size * 1.5)}` : ""}${{ center: "\\qc", right: "\\qr", justify: "\\qj" }[n.attrs?.textAlign] || (B && y.even ? "\\qj" : "")}${f} ${(n.content || []).map(run).join("")}\\par\n`; };
  const pic = (id, size, cap) => { const p = pics.get(id); if (!p) return ""; const w = Math.round(((B ? (B.W - B.margin.inner - B.margin.outer) * 20 : 9360) * size) / 100); let h = ""; for (const c of p.bytes) h += c.toString(16).padStart(2, "0"); return `\\pard\\qc{\\pict\\jpegblip\\picw${p.w}\\pich${p.h}\\picwgoal${w}\\pichgoal${Math.round((w * p.h) / p.w)} ${h}}\\par\n${cap ? para(P(cap, [{ type: "italic" }]), "\\qc\\fi0") : ""}`; };
  const block = (n, f = "", i = 0) => {
    const kids = (g) => (n.content || []).map((k, j) => block(k, g, j)).join("");
    switch (n.type) {
      case "paragraph": return para(n, f);
      case "heading": return para(n, `\\fi0\\sb240\\sa120\\b\\fs${half(l.size * 1.2)}`).replace(/\\par\n$/, "\\b0\\par\n").replace(/^/, "{") + "}";
      case "horizontalRule": return para(P(l.brk), "\\qc\\fi0\\sb200\\sa200");
      case "blockquote": return `{\\i ${kids("\\li720\\ri720\\fi0")}}`;
      case "bulletList": return (n.content || []).map((k) => para({ content: [{ type: "text", text: "•\t" }, ...(k.content?.[0]?.content || [])] }, "\\li720\\fi-360")).join("");
      case "orderedList": return (n.content || []).map((k, j) => para({ content: [{ type: "text", text: `${j + 1}.\t` }, ...(k.content?.[0]?.content || [])] }, "\\li720\\fi-360")).join("");
      case "photo": return pic(n.attrs.id, n.attrs.size, n.attrs.cap);
      default: return kids(f);
    }
  };
  const body = `\\pard\\qc\\sb2400\\fs${half(l.size * 1.8)} ${t(b.title)}\\par${B && y.front && y.sub ? `\\pard\\qc\\sb120\\fs${half(l.size)}{\\i ${t(y.sub)}}\\par` : ""}\\pard\\qc\\sb${B ? 480 : 0}\\fs${half(l.size)} ${t(b.author)}\\par\n` + (B && y.front ? (y.rights ? `\\page${y.rights.split("\n").map((q) => `\\pard\\ql{\\fs${half(l.size * 0.85)} ${t(q)}}\\par\n`).join("")}` : "") + (y.dedic ? `\\page\\pard\\qc\\sb2400{\\i ${t(y.dedic)}}\\par\n` : "") : "") + partsOf(b, look).map((p) => `\\page\\pard\\qc\\sb800\\sa480{\\fs${half(l.size * 1.4)} ${t(p.title)}}\\par\n${block(p.doc)}`).join("") + (B && y.front && y.bio ? `\\page\\pard\\qc\\sb800\\sa480{\\fs${half(l.size * 1.4)} ${writers(b.author)}}\\par\n${y.bio.split("\n").filter((q) => q.trim()).map((q) => para(P(q))).join("")}` : "");
  const paper = B ? `\\paperw${Math.round(B.W * 20)}\\paperh${Math.round(B.H * 20)}\\margl${Math.round(B.margin.inner * 20)}\\margr${Math.round(B.margin.outer * 20)}\\margt${Math.round(B.margin.top * 20)}\\margb${Math.round(B.margin.bottom * 20)}\\margmirror\\hyphauto1\\titlepg${y.num ? "{\\footer\\pard\\qc\\chpgn\\par}" : ""}` : "";
  return new Blob([`{\\rtf1\\ansi\\ansicpg1252\\uc1\\deff0{\\fonttbl${fonts.map((f, i) => `{\\f${i} ${f};}`).join("")}}{\\colortbl;${cols.map((c) => `\\red${parseInt(c.slice(0, 2), 16)}\\green${parseInt(c.slice(2, 4), 16)}\\blue${parseInt(c.slice(4), 16)};`).join("")}}${paper}\\fs${half(l.size)}\n${body}}`], { type: "application/msword" });
}

/* ---- PDF ---- */
const LOCAL = import.meta.glob("../node_modules/@fontsource/*/files/*-latin-{400,700}-{normal,italic}.woff2", { query: "?url", import: "default" });
/* one of the fonts that come with the app, unpacked */
const ttf = async (n) => { const [, f] = /^(.*)-latin-\d/.exec(n), u = LOCAL[`../node_modules/@fontsource/${f}/files/${n}.woff2`]; if (!u) return null; const { default: unpackFont } = await import("woff2-encoder/decompress"); return new Uint8Array(await unpackFont(await (await fetch(await u())).arrayBuffer())); };
/* words are only divided in English, because that's the language whose rules come along */
const english = (t) => { const l = t.toLowerCase().match(/\p{L}+/gu) || []; return l.length > 0 && l.filter((w) => /^(the|and|of|to|in|he|she|was|it|that|you|her|his|with|for)$/.test(w)).length / l.length > 0.12; };
export async function splitter(b) { if (!english(b.pages.slice(0, 6).map((p) => plain(p.doc)).join(" ").slice(0, 20000))) return (w) => [w]; const m = await import("hyphen/en-us"), f = m.hyphenateSync || m.default.hyphenateSync, was = new Map(); return (w) => { let l = was.get(w); if (!l) { l = f(w, { hyphenChar: "\u00ad" }).split("\u00ad"); while (l.length > 1 && l[0].length < 2) l.splice(0, 2, l[0] + l[1]); while (l.length > 1 && l.at(-1).length < 3) l.splice(-2, 2, l.at(-2) + l.at(-1)); was.set(w, l); } return l; }; }
/* the fonts that come with the app know western letters */
const FOREIGN = /[^\u0000-\u00ff\u0131\u0152\u0153\u02c6\u02da\u02dc\u2000-\u206f\u20ac\u2122\u2191\u2193\u2212\u2215]/;
/* an ornament the font doesn't have becomes a small picture, drawn the way it looks on the page */
const ornament = async (t, font) => { const c = document.createElement("canvas"), k = 160, f = `${k}px ${fontCss(font)}`; let g = c.getContext("2d"); g.font = f; c.width = Math.ceil(g.measureText(t).width) + 40; c.height = k * 1.6; g = c.getContext("2d"); g.font = f; g.fillText(t, 20, k * 1.15); const p = await new Promise((r) => c.toBlob(r, "image/png")); return { bytes: new Uint8Array(await p.arrayBuffer()), w: c.width / k, h: 1.6, up: 1.15 }; };
async function pdf(b, look) {
  const spec = specOf(b, look), y = spec.book ? b.lay : {};
  /* anything else is printed by the browser, which knows them all */
  if (FOREIGN.test(b.pages.map((p) => p.title + plain(p.doc)).join("") + [b.title, b.author, y.sub, y.rights, y.dedic, y.bio].join(""))) return printed(b, look);
  const [{ default: PDFDocument }, pics, split] = await Promise.all([import("pdfkit"), photos(b), splitter(b)]);
  const known = (f) => !!FILES[f], used = new Set([spec.font, ...(spec.face ? [spec.face] : [])]), see = (n) => { const f = n.type === "text" && !spec.plain && styleOf(n).font; if (known(f)) used.add(f); (n.content || []).forEach(see); }; b.pages.forEach((p) => see(p.doc));
  const doc = new PDFDocument({ autoFirstPage: false, margin: 0, font: null, compress: true, info: { Title: b.title, Author: b.author } }), parts = [], names = {}, caps = {};
  const done = new Promise((ok, no) => { doc.on("data", (c) => parts.push(c)); doc.on("end", () => ok(new Blob(parts, { type: "application/pdf" }))); doc.on("error", no); });
  const load = async (f, w, s) => { const n = `${f}-latin-${w}-${s}`; if (names[n] === undefined) { const t = await ttf(n); names[n] = !!t; if (t) doc.registerFont(n, t); } return names[n] ? n : null; };
  const faces = {}; for (const f of used) { const [d] = FILES[f] || FILES.Literata, n = (await load(d, 400, "normal")) || (await load(d, 700, "normal")), bo = (await load(d, 700, "normal")) || n, it = (await load(d, 400, "italic")) || n; faces[f] = [n, bo, it, (await load(d, 700, "italic")) || bo]; }
  const fontOf = (s) => (faces[s.font] || faces[spec.font])[(s.bold ? 1 : 0) + (s.italic ? 2 : 0)];
  const cap = (s) => { const n = fontOf(s); return (caps[n] ??= (() => { const f = doc.font(n)._font; return (f.capHeight || 680) / 1000; })()); };
  const book = setPages(b, spec, { measure: (t, s) => doc.font(fontOf(s)).fontSize(s.size).widthOfString(t), cap, split, styleOf, pics, fonts: (f) => known(f) && !!faces[f] });
  const image = new Map(), jpg = (id) => { let i = image.get(id); if (!i) { const p = pics.get(id); if (!p) return null; image.set(id, (i = doc.openImage(p.bytes))); } return i; };
  const own1 = /[^\u0020-\u00ff\u2010-\u2026]/.test(spec.brk) ? await ornament(spec.brk, spec.font) : null, orn = own1 && doc.openImage(own1.bytes), black = "#161616";
  book.pages.forEach((p, i) => {
    doc.addPage({ size: [book.W, book.H], margin: 0 }); doc.addNamedDestination("p" + i);
    for (const e of p.els) {
      if (e.k === "cover") { const q = pics.get(e.id), k = Math.max(e.w / q.w, e.h / q.h); doc.save().rect(0, 0, e.w, e.h).clip().image(jpg(e.id), (e.w - q.w * k) / 2, (e.h - q.h * k) / 2, { width: q.w * k, height: q.h * k }).restore(); }
      else if (e.k === "img") { const im = jpg(e.id); if (im) doc.image(im, e.x, e.y, { width: e.w, height: e.h }); }
      else if (e.k === "rule") doc.rect(e.x, e.y, e.w, e.h).fill(black);
      else if (e.k === "orn") { if (orn) doc.image(orn, e.x - (own1.w * e.size) / 2, e.y - own1.up * e.size, { width: own1.w * e.size, height: own1.h * e.size }); else { doc.font(fontOf(e.s)).fontSize(e.size).fillColor(black); doc.text(e.t, e.x - doc.widthOfString(e.t) / 2, e.y, { lineBreak: false, baseline: "alphabetic" }); } }
      else { const s = e.s, c = s.color ? "#" + s.color : black; if (s.mark) doc.rect(e.x, e.y - s.size * 0.86, e.w, s.size * 1.16).fill("#" + s.mark); doc.font(fontOf(s)).fontSize(s.size).fillColor(c).text(e.t, e.x, e.y, { lineBreak: false, baseline: "alphabetic", wordSpacing: e.ws || 0, characterSpacing: s.ls || 0 });
        if (s.under) doc.rect(e.x, e.y + s.size * 0.12, e.w, s.size * 0.05).fill(c); if (s.strike) doc.rect(e.x, e.y - s.size * 0.27, e.w, s.size * 0.05).fill(c); if (s.href) doc.link(e.x, e.y - s.size, e.w, s.size * 1.3, s.href); if (e.go !== undefined) doc.goTo(e.x, e.y - s.size, e.w, s.size * 1.4, "p" + e.go); }
    }
    const ch = book.chapters.find((c) => c.at === i); if (ch && book.chapters.length > 1) doc.outline.addItem(ch.title || "Untitled");
  });
  doc.end(); return done;
}
async function printed(b, look) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0"; f.title = "Print";
  document.body.append(f);
  f.contentDocument.open(); f.contentDocument.write(await (await web(b, look)).text()); f.contentDocument.close();
  await new Promise((r) => setTimeout(r, 500));
  f.contentWindow.focus(); f.contentWindow.print();
  setTimeout(() => f.remove(), 60000);
  return null;
}

/* ---- Markdown and text ---- */
const md = (n, i = 0, up) => {
  const kids = (j = "") => (n.content || []).map((k, q) => md(k, q, n)).join(j);
  switch (n.type) {
    case "text": { const s = styleOf(n); let t = n.text.replace(/([\\*_`])/g, "\\$1"); const w = /^(\s*)([\s\S]*?)(\s*)$/.exec(t); t = w[2]; if (!t) return n.text; if (s.bold) t = `**${t}**`; if (s.italic) t = `_${t}_`; if (s.strike) t = `~~${t}~~`; if (s.href) t = `[${t}](${s.href})`; return w[1] + t + w[3]; }
    case "hardBreak": return "  \n";
    case "horizontalRule": return "* * *\n\n";
    case "paragraph": return kids() + "\n\n";
    case "heading": return "#".repeat((n.attrs?.level || 1) + 2) + " " + kids() + "\n\n";
    case "blockquote": return kids().trim().replace(/^/gm, "> ") + "\n\n";
    case "listItem": return (up.type === "orderedList" ? `${i + 1}. ` : "- ") + kids().trim().replace(/\n+/g, "\n  ") + "\n";
    case "bulletList": case "orderedList": return kids() + "\n";
    case "photo": return n.attrs.cap ? `_${n.attrs.cap}_\n\n` : "";
    default: return kids();
  }
};
const lines = (n) => (/^(paragraph|heading)$/.test(n.type) ? plain(n) + "\n\n" : n.type === "horizontalRule" ? "* * *\n\n" : (n.content || []).map(lines).join(""));

export const FORMATS = {
  docx: ["Word (.docx)", "Opens in Word, Google Docs and Pages", docx], pdf: ["PDF", "For reading, printing and sending", pdf], epub: ["EPUB", "For e-readers, Apple Books and Kindle", epub], doc: ["Word, older (.doc)", "For programs that don't know .docx", doc],
  html: ["Web page", "Opens in any browser", web], md: ["Markdown", "Plain text that keeps bold and headings", (b) => new Blob([`# ${b.title}\n\n${b.pages.map((p) => `## ${p.title}\n\n${md(p.doc)}`).join("")}`], { type: "text/markdown" })], txt: ["Text", "Only the words", (b) => new Blob([`${b.title}\n\n\n${b.pages.map((p) => `${p.title}\n\n${lines(p.doc)}`).join("\n")}`], { type: "text/plain" })],
};
export const clean = (s) => (s || "Story").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim().slice(0, 80) || "Story";
export const make = (book, fmt, look) => FORMATS[fmt][2](book, look);
export async function out(book, fmt, look) { const b = await make(book, fmt, look); if (b) download(b, `${clean(book.title)}.${fmt}`); return !!b; }
