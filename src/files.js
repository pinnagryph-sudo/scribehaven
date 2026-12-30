/* Stories out of the app: Word (.docx and .doc), PDF, EPUB, web page, Markdown and text. */
import { zipSync, strToU8 } from "fflate";
import { sp, get, pagesOf, list, str, text } from "./store.js";
import { jsonOf, plain } from "./editor.js";
import { coverImage } from "./covers.js";
import { story, planned, linesOf, linesIn, whoIn, arcOf, stepOf } from "./plot.js";
import { blobOf, download } from "./media.js";
import { FILES } from "./fonts.js";
import { storyPara, own, cssOf, roomy, LINE } from "./para.js";

const x = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const hex = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ""); if (m) return m[1].toLowerCase(); const r = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ""); return r ? r.slice(1, 4).map((n) => (+n).toString(16).padStart(2, "0")).join("") : ""; };
const px = (s) => { const n = parseFloat(s); return n > 5 && n < 200 ? n : 0; };
const cssFont = (f) => str(f).split(",")[0].replace(/["']/g, "").trim();
const styleOf = (n) => { const o = {}; for (const m of n.marks || []) { if (m.type === "textStyle") { o.color = hex(m.attrs?.color); o.font = cssFont(m.attrs?.fontFamily); o.size = px(m.attrs?.fontSize); } else if (m.type === "highlight") o.mark = hex(m.attrs?.color) || "ffe066"; else if (m.type === "link") o.href = /^https?:/.test(m.attrs?.href) ? m.attrs.href : ""; else o[m.type] = true; } return o; };

/* ---- what goes into the file ---- */
export function gather(proj, only) {
  const p = get(sp.projects, proj);
  const pages = pagesOf(proj).filter((g) => (only ? g.id === only : g.kind !== "notes" && !g.out)).map((g) => ({ title: g.title, kind: g.kind, doc: jsonOf(g.id) }));
  return { title: (only && pages[0]?.title) || p.title, author: str(p.author) || [...new Set(list(sp.people).filter((w) => w.wrote).map((w) => str(w.nick)))].slice(0, 6).join(" & ") || "", about: str(p.about), cover: p.cover || (p.art ? "~cover" : ""), book: p, pages, look: { font: p.font || "Literata", size: p.size || 18, line: p.line || 1.7, ...storyPara(p), brk: p.brk || "* * *" } };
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
  return { title: `The world of ${p?.title || sp.meta.get("name")}`, author: "", about: "", pages: [...cast, ...world, ...plan, ...ages].map((g) => ({ ...g, doc: { ...g.doc, content: g.doc.content.length ? g.doc.content : [P("")] } })), look: { font: "Literata", size: 16, line: 1.5, first: 0, before: 0, after: 9, brk: "* * *" } };
}
export const LABEL = { nicks: "Also called", pronouns: "Pronouns", age: "Age", role: "Role", species: "Kind", look: "Looks", personality: "Personality", voice: "Voice", wants: "Wants", fears: "Fears", secret: "Secret", flaw: "Flaw", quirk: "Habit", alias: "Goes by", change: "What is different here" };

/* photos in the text become JPEGs, which every reader can open */
async function photos(b) {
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
const web = async (b) => { const pics = await photos(b), o = { ...b.look, pics, src: (p) => "data:image/jpeg;base64," + b64(p.bytes) }; return new Blob([`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${x(b.title)}</title><style>${css(b.look, true)}h1{break-before:page}.t{break-before:auto}@media print{body{margin:0;max-width:none;font-size:12pt}}</style></head><body><h1 class="t">${x(b.title)}</h1><p class="by">${x(b.author)}</p>${b.pages.map((p) => `<h1>${x(p.title)}</h1>${toHtml(p.doc, o)}`).join("")}</body></html>`], { type: "text/html" }); };

async function epub(b) {
  const pics = await photos(b), o = { ...b.look, xml: true, pics, src: (p) => "img/" + p.name }, id = "urn:uuid:" + crypto.randomUUID(), lang = (navigator.language || "en").split("-")[0], cover = pics.get(b.cover);
  const doc = (t, body) => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}"><head><title>${x(t)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>${body}</body></html>`;
  const c = b.pages.map((p, i) => ({ f: `part${i + 1}.xhtml`, t: p.title || `Part ${i + 1}`, h: doc(p.title, `<h1>${x(p.title)}</h1>${toHtml(p.doc, o)}`) }));
  const z = { mimetype: [strToU8("application/epub+zip"), { level: 0 }], "META-INF/container.xml": strToU8(`<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`) };
  z["OEBPS/style.css"] = strToU8(css(b.look));
  z["OEBPS/title.xhtml"] = strToU8(doc(b.title, `${cover ? `<div class="photo"><img src="img/${cover.name}" alt=""/></div>` : ""}<h1>${x(b.title)}</h1><p class="by">${x(b.author)}</p>${b.about ? `<p>${x(b.about)}</p>` : ""}`));
  for (const p of c) z["OEBPS/" + p.f] = strToU8(p.h);
  for (const p of pics.values()) z["OEBPS/img/" + p.name] = [p.bytes, { level: 0 }];
  z["OEBPS/nav.xhtml"] = strToU8(doc("Contents", `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${c.map((p) => `<li><a href="${p.f}">${x(p.t)}</a></li>`).join("")}</ol></nav>`));
  z["OEBPS/toc.ncx"] = strToU8(`<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${x(b.title)}</text></docTitle><navMap>${c.map((p, i) => `<navPoint id="n${i}" playOrder="${i + 1}"><navLabel><text>${x(p.t)}</text></navLabel><content src="${p.f}"/></navPoint>`).join("")}</navMap></ncx>`);
  z["OEBPS/book.opf"] = strToU8(`<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${id}</dc:identifier><dc:title>${x(b.title)}</dc:title><dc:language>${lang}</dc:language>${b.author ? `<dc:creator>${x(b.author)}</dc:creator>` : ""}${b.about ? `<dc:description>${x(b.about)}</dc:description>` : ""}<meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta>${cover ? `<meta name="cover" content="${cover.name.replace(".", "_")}"/>` : ""}</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="style.css" media-type="text/css"/><item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>${c.map((p, i) => `<item id="c${i}" href="${p.f}" media-type="application/xhtml+xml"/>`).join("")}${[...pics.values()].map((p) => `<item id="${p.name.replace(".", "_")}" href="img/${p.name}" media-type="image/jpeg"${p === cover ? ' properties="cover-image"' : ""}/>`).join("")}</manifest><spine toc="ncx"><itemref idref="title"/><itemref idref="nav"/>${c.map((_, i) => `<itemref idref="c${i}"/>`).join("")}</spine></package>`);
  return new Blob([zipSync(z)], { type: "application/epub+zip" });
}

/* ---- Word ---- */
async function docx(b, plainLook) {
  const l = plainLook ? { font: "Times New Roman", size: 16, line: 2, first: 1.5, before: 0, after: 0, brk: "#" } : b.look, pics = await photos(b), links = [], half = (s) => Math.round(s * 0.75 * 2);
  const run = (n) => {
    if (n.type === "hardBreak") return "<w:r><w:br/></w:r>";
    if (n.type !== "text") return "";
    const s = styleOf(n), f = plainLook ? "" : s.font;
    const r = `<w:r><w:rPr>${f ? `<w:rFonts w:ascii="${x(f)}" w:hAnsi="${x(f)}" w:cs="${x(f)}"/>` : ""}${s.bold ? "<w:b/>" : ""}${s.italic ? "<w:i/>" : ""}${s.strike ? "<w:strike/>" : ""}${s.color && !plainLook ? `<w:color w:val="${s.color}"/>` : ""}${s.size && !plainLook ? `<w:sz w:val="${half(s.size)}"/>` : ""}${s.underline || s.href ? '<w:u w:val="single"/>' : ""}${s.mark && !plainLook ? `<w:shd w:val="clear" w:color="auto" w:fill="${s.mark}"/>` : ""}</w:rPr><w:t xml:space="preserve">${x(n.text)}</w:t></w:r>`;
    if (!s.href) return r;
    links.push(s.href);
    return `<w:hyperlink r:id="link${links.length}">${r}</w:hyperlink>`;
  };
  /* spacing of single paragraphs, in twentieths of a point */
  const space = (n) => { const o = plainLook ? {} : own(n), T = (v) => Math.round(v * 20), sp1 = [o.before != null && `w:before="${T(o.before)}"`, o.after != null && `w:after="${T(o.after)}"`, o.lh != null && `w:line="${Math.round(240 * o.lh)}" w:lineRule="auto"`].filter(Boolean).join(" "), first = o.first ?? (n.attrs?.textAlign === "center" ? 0 : null), ind = [o.left != null && `w:left="${T(o.left * l.size * 1.5)}"`, first != null && `w:firstLine="${Math.round(first * 480)}"`].filter(Boolean).join(" "); return (sp1 ? `<w:spacing ${sp1}/>` : "") + (ind ? `<w:ind ${ind}/>` : ""); };
  const para = (n, st, more = "") => { const a = { center: "center", right: "right", justify: "both" }[n.attrs?.textAlign]; return `<w:p><w:pPr>${st ? `<w:pStyle w:val="${st}"/>` : ""}${more}${more ? "" : space(n)}${a ? `<w:jc w:val="${a}"/>` : ""}</w:pPr>${(n.content || []).map(run).join("")}</w:p>`; };
  let k = 0;
  const pic = (id, size, cap) => {
    const p = pics.get(id); if (!p) return "";
    k++; let w = (5943600 * Math.min(100, size)) / 100, h = (w * p.h) / p.w; if (h > 7300000) { w *= 7300000 / h; h = 7300000; } w |= 0; h |= 0;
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
  const body = para(P(b.title), "Title") + (b.author ? para(P(b.author), "Middle") : "") + (b.cover ? pic(b.cover, 60, "") : "") + b.pages.map((p) => para(P(p.title), "Heading1") + block(p.doc)).join("");
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const st = (id, name, ppr, rpr = "", on = "Normal") => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="${on}"/><w:next w:val="Normal"/><w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`, no = '<w:ind w:firstLine="0"/>', mid = '<w:jc w:val="center"/>', sz = half(l.size);
  const styles = `${H}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${l.font}" w:hAnsi="${l.font}" w:cs="${l.font}"/><w:sz w:val="${sz}"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:before="${Math.round(l.before * 20)}" w:after="${Math.round(l.after * 20)}" w:line="${Math.round(240 * (plainLook ? 2 : l.line * 0.8))}" w:lineRule="auto"/>${l.first ? `<w:ind w:firstLine="${Math.round(l.first * 480)}"/>` : ""}</w:pPr></w:style>${st("Title", "Title", `<w:spacing w:before="${plainLook ? 3600 : 2400}" w:after="240"/>${no}${mid}`, `<w:sz w:val="${plainLook ? sz : sz * 2}"/>`)}${st("Heading1", "heading 1", `<w:keepNext/><w:pageBreakBefore/><w:spacing w:before="1200" w:after="480"/>${no}${mid}<w:outlineLvl w:val="0"/>`, `<w:sz w:val="${plainLook ? sz : Math.round(sz * 1.5)}"/>`)}${st("Heading2", "heading 2", `<w:keepNext/><w:spacing w:before="320" w:after="120"/>${no}<w:outlineLvl w:val="1"/>`, `<w:b/><w:sz w:val="${plainLook ? sz : Math.round(sz * 1.25)}"/>`)}${st("Heading3", "heading 3", `<w:keepNext/><w:spacing w:before="240" w:after="80"/>${no}<w:outlineLvl w:val="2"/>`, "<w:b/>")}${st("Quote", "Quote", '<w:ind w:left="720" w:right="720" w:firstLine="0"/>', "<w:i/>")}${st("Middle", "Centered", `<w:spacing w:before="200" w:after="200"/>${no}${mid}`)}${st("Item", "List Paragraph", '<w:ind w:left="720" w:firstLine="0"/>')}</w:styles>`;
  const abs = (i, f, t) => `<w:abstractNum w:abstractNumId="${i}"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${f}"/><w:lvlText w:val="${t}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`;
  const z = {
    "[Content_Types].xml": `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    "_rels/.rels": `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="r2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    "docProps/core.xml": `${H}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${x(b.title)}</dc:title><dc:creator>${x(b.author)}</dc:creator></cp:coreProperties>`,
    "word/document.xml": `${H}<w:document ${NS}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="foot"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    "word/styles.xml": styles,
    "word/footer1.xml": `${H}<w:ftr ${NS}><w:p><w:pPr>${no}${mid}</w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>PAGE</w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
    "word/numbering.xml": `${H}<w:numbering ${NS}>${abs(0, "bullet", "•")}${abs(1, "decimal", "%1.")}<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${Array.from({ length: lists }, (_, i) => `<w:num w:numId="${i + 2}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join("")}</w:numbering>`,
    "word/_rels/document.xml.rels": `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="num" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="foot" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${[...pics.values()].map((p) => `<Relationship Id="${p.name.replace(".jpg", "")}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${p.name}"/>`).join("")}${links.map((u, i) => `<Relationship Id="link${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${x(u)}" TargetMode="External"/>`).join("")}</Relationships>`,
  };
  const zz = Object.fromEntries(Object.entries(z).map(([n, t]) => [n, strToU8(t)]));
  for (const p of pics.values()) zz["word/media/" + p.name] = p.bytes;
  return new Blob([zipSync(zz)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

/* the older Word format, for programs that don't know .docx. Inside it is rich text, which Word and everything like it opens */
async function doc(b, plainLook) {
  const l = plainLook ? { font: "Times New Roman", size: 16, line: 2, first: 1.5, before: 0, after: 0, brk: "#" } : b.look, pics = await photos(b), fonts = [l.font], cols = [];
  const t = (s) => [...String(s).replace(/[\u0000-\u0008\u000b-\u001f]/g, "")].map((c) => (/[\\{}]/.test(c) ? "\\" + c : c === "\n" ? "\\line " : c === "\t" ? "\\tab " : c < "\u0080" ? c : [...Array(c.length).keys()].map((i) => { const n = c.charCodeAt(i); return `\\u${n > 32767 ? n - 65536 : n}?`; }).join(""))).join("");
  const at = (list1, v) => { let i = list1.indexOf(v); if (i < 0) i = list1.push(v) - 1; return i; }, half = (s) => Math.round(s * 1.5);
  const run = (n) => { if (n.type === "hardBreak") return "\\line "; if (n.type !== "text") return ""; const s = styleOf(n); return `{${s.bold ? "\\b" : ""}${s.italic ? "\\i" : ""}${s.underline ? "\\ul" : ""}${s.strike ? "\\strike" : ""}${s.color && !plainLook ? `\\cf${at(cols, s.color) + 1}` : ""}${s.mark && !plainLook ? `\\chcbpat${at(cols, s.mark) + 1}` : ""}${s.font && !plainLook ? `\\f${at(fonts, s.font)}` : ""}${s.size && !plainLook ? `\\fs${half(s.size)}` : ""} ${t(n.text)}}`; };
  const para = (n, f = "") => { const o = plainLook ? {} : own(n), T = (v) => Math.round(v * 20); return `\\pard\\sl${Math.round(240 * (o.lh ?? (plainLook ? 2 : l.line / LINE)))}\\slmult1\\fi${Math.round((o.first ?? (n.attrs?.textAlign === "center" ? 0 : l.first)) * 480)}\\sb${T(o.before ?? l.before)}\\sa${T(o.after ?? l.after)}${o.left ? `\\li${T(o.left * l.size * 1.5)}` : ""}${{ center: "\\qc", right: "\\qr", justify: "\\qj" }[n.attrs?.textAlign] || ""}${f} ${(n.content || []).map(run).join("")}\\par\n`; };
  const pic = (id, size, cap) => { const p = pics.get(id); if (!p) return ""; const w = Math.round((9360 * size) / 100); let h = ""; for (const c of p.bytes) h += c.toString(16).padStart(2, "0"); return `\\pard\\qc{\\pict\\jpegblip\\picw${p.w}\\pich${p.h}\\picwgoal${w}\\pichgoal${Math.round((w * p.h) / p.w)} ${h}}\\par\n${cap ? para(P(cap, [{ type: "italic" }]), "\\qc\\fi0") : ""}`; };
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
  const body = `\\pard\\qc\\sb2400\\fs${half(l.size * 1.8)} ${t(b.title)}\\par\\pard\\qc\\fs${half(l.size)} ${t(b.author)}\\par\n` + b.pages.map((p) => `\\page\\pard\\qc\\sb800\\sa480{\\fs${half(l.size * 1.4)} ${t(p.title)}}\\par\n${block(p.doc)}`).join("");
  return new Blob([`{\\rtf1\\ansi\\ansicpg1252\\uc1\\deff0{\\fonttbl${fonts.map((f, i) => `{\\f${i} ${f};}`).join("")}}{\\colortbl;${cols.map((c) => `\\red${parseInt(c.slice(0, 2), 16)}\\green${parseInt(c.slice(2, 4), 16)}\\blue${parseInt(c.slice(4), 16)};`).join("")}}\\fs${half(l.size)}\n${body}}`], { type: "application/msword" });
}

/* ---- PDF ---- */
const LOCAL = import.meta.glob("../node_modules/@fontsource/*/files/*-latin-{400,700}-{normal,italic}.woff2", { query: "?url", import: "default" });
async function pdf(b, plainLook) {
  const l = plainLook ? { font: "Courier Prime", size: 16, line: 2, first: 1.5, before: 0, after: 0, brk: "#" } : b.look;
  const all = b.pages.map((p) => p.title + plain(p.doc)).join("") + b.title + b.author + b.about;
  /* the fonts that come with the app know western letters. Anything else is printed by the browser, which knows them all */
  if (/[^\u0000-\u00ff\u0131\u0152\u0153\u02c6\u02da\u02dc\u2000-\u206f\u20ac\u2122\u2191\u2193\u2212\u2215]/.test(all)) return printed(b);
  const [{ default: maker }, pics] = await Promise.all([import("pdfmake/build/pdfmake.js"), photos(b)]), { default: unpackFont } = await import("woff2-encoder/decompress");
  const used = new Set([l.font]);
  const see = (n) => { const f = n.type === "text" && !plainLook && styleOf(n).font; if (f && FILES[f]) used.add(f); (n.content || []).forEach(see); };
  b.pages.forEach((p) => see(p.doc));
  const vfs = {}, fonts = {};
  const load = async (f, w, s) => { const n = `${f}-latin-${w}-${s}`, dir = `../node_modules/@fontsource/${f}/files/${n}`, u = LOCAL[dir + ".woff2"]; if (!u) return null; vfs[n] ||= b64(new Uint8Array(await unpackFont(await (await fetch(await u())).arrayBuffer()))); return n; };
  for (const f of used) { const [d] = FILES[f] || FILES.Literata, n = (await load(d, 400, "normal")) || (await load(d, 700, "normal")), bo = (await load(d, 700, "normal")) || n, it = (await load(d, 400, "italic")) || n; fonts[f] = { normal: n, bold: bo, italics: it, bolditalics: (await load(d, 700, "italic")) || bo }; }
  const pt = l.size * 0.75, W = 612 - 144;
  const run = (n) => { if (n.type === "hardBreak") return "\n"; const s = styleOf(n); return { text: n.text || "", bold: s.bold, italics: s.italic, decoration: [s.underline && "underline", s.strike && "lineThrough"].filter(Boolean), ...(plainLook ? {} : { ...(s.color && { color: "#" + s.color }), ...(s.mark && { background: "#" + s.mark }), ...(FILES[s.font] && { font: s.font }), ...(s.size && { fontSize: s.size * 0.75 }) }), ...(s.href && { link: s.href }) }; };
  const block = (n, i, all1) => {
    const kids = () => (n.content || []).map(block).flat();
    const al = n.attrs?.textAlign || "left", o = plainLook ? {} : own(n), lh = o.lh ? { lineHeight: Math.max(0.9, o.lh) } : {}, side = (o.left || 0) * pt * 2;
    switch (n.type) {
      case "paragraph": return { text: n.content?.length ? n.content.map(run) : " ", alignment: al, leadingIndent: pt * (o.first ?? (i && al !== "center" && all1?.[i - 1]?.type === "paragraph" ? l.first : 0)), margin: [side, (o.before ?? l.before) * roomy(l), 0, (o.after ?? l.after) * roomy(l)], ...lh };
      case "heading": return { text: (n.content || []).map(run), alignment: al, fontSize: pt * [1.5, 1.3, 1.1][Math.min(2, (n.attrs?.level || 1) - 1)], bold: true, margin: [side, o.before ?? pt, 0, o.after ?? pt / 2], headlineLevel: 2, ...lh };
      case "horizontalRule": return { text: l.brk, alignment: "center", margin: [0, pt, 0, pt] };
      case "blockquote": return { stack: kids(), italics: true, margin: [28, 4, 28, pt] };
      case "bulletList": return { ul: (n.content || []).map((k) => ({ stack: (k.content || []).map(block) })), margin: [12, 0, 0, pt] };
      case "orderedList": return { ol: (n.content || []).map((k) => ({ stack: (k.content || []).map(block) })), margin: [12, 0, 0, pt] };
      case "photo": { const p = pics.get(n.attrs.id); return p ? { stack: [{ image: "data:image/jpeg;base64," + b64(p.bytes), fit: [(W * n.attrs.size) / 100, 480], alignment: "center" }, ...(n.attrs.cap ? [{ text: n.attrs.cap, italics: true, alignment: "center", fontSize: pt * 0.85, margin: [0, 4, 0, 0] }] : [])], margin: [0, pt, 0, pt] } : []; }
      default: return kids();
    }
  };
  const cover = pics.get(b.cover);
  const def = {
    info: { title: b.title, author: b.author }, pageSize: "LETTER", pageMargins: [72, 72, 72, 72],
    defaultStyle: { font: l.font, fontSize: pt, lineHeight: plainLook ? 1.8 : Math.max(1, l.line / LINE) },
    footer: (n) => (n === 1 ? "" : { text: String(n - 1), alignment: "center", fontSize: 9, margin: [0, 24, 0, 0] }),
    content: [...(cover ? [{ image: "data:image/jpeg;base64," + b64(cover.bytes), fit: [W, 380], alignment: "center" }] : []), { text: b.title, fontSize: pt * 2.4, alignment: "center", lineHeight: 1.1, margin: [0, cover ? 40 : 200, 0, 16] }, { text: b.author, alignment: "center" }, ...b.pages.flatMap((p) => [{ text: p.title || " ", fontSize: pt * 1.7, alignment: "center", lineHeight: 1.1, pageBreak: "before", margin: [0, 48, 0, 32], tocItem: false }, ...(p.doc.content || []).map(block).flat()])],
  };
  maker.addVirtualFileSystem ? maker.addVirtualFileSystem(vfs) : (maker.vfs = vfs);
  maker.fonts = fonts;
  const made = maker.createPdf(def);
  return await new Promise((ok, no) => { const r = made.getBlob(ok); r?.then?.(ok, no); });
}
async function printed(b) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0"; f.title = "Print";
  document.body.append(f);
  f.contentDocument.open(); f.contentDocument.write(await (await web(b)).text()); f.contentDocument.close();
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
export const make = (book, fmt, look) => FORMATS[fmt][2](book, look === "manuscript");
export async function out(book, fmt, look) { const b = await make(book, fmt, look); if (b) download(b, `${clean(book.title)}.${fmt}`); return !!b; }
