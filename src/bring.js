/* Files into the app: stories to go on with, and whole spaces from a backup. */
import * as Y from "yjs";
import { unzipSync, strFromU8 } from "fflate";
import { S, sp, info, add, addPage, put, list, pickProject, pickPage, save, toast, openSpace, newSpace, ask, str, ui, today } from "./store.js";
import { readText, pour } from "./editor.js";
import { blobOf, keep, addFiles, download } from "./media.js";
import { Net } from "./net.js";
import { clean } from "./files.js";

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const dom = (h, t = "text/html") => new DOMParser().parseFromString(h, t);
/* cuts a web page at its big headings, and turns its pictures into photos of this space */
async function cut(html, name, file = () => null, same = true) {
  const d = typeof html === "string" ? dom(html) : html, parts = [];
  d.querySelectorAll("script,style,head,nav").forEach((e) => e.remove());
  for (const i of d.querySelectorAll("img,image")) {
    const src = i.getAttribute("src") || i.getAttribute("href") || i.getAttribute("xlink:href") || "";
    let b = null;
    try { b = /^data:image\//.test(src) ? await (await fetch(src)).blob() : file(src); } catch {}
    const [id] = b ? await addFiles([new File([b], "Photo from " + name, { type: b.type })], { owner: "import", section: "In the text" }) : [];
    if (id) { const f = d.createElement("figure"); f.dataset.photo = id; const p = i.closest("p"); (p || i).before(f); }
    i.remove();
  }
  for (const c of ["center", "right"]) d.querySelectorAll(".side-" + c).forEach((e) => { e.style.textAlign = c; });
  if (same) { d.querySelectorAll("[style]").forEach((e) => { for (const k of [...e.style]) if (LOOKS.test(k)) e.style.removeProperty(k); }); d.querySelectorAll("font").forEach((e) => e.replaceWith(...e.childNodes)); }
  /* a line with only stars or dashes is a scene break, and looks like all the others in the story */
  d.querySelectorAll("p").forEach((e) => { if (/^\s*(([*•~⁂#]\s*){1,5}|[-–—]{3,})\s*$/.test(e.textContent) && !e.querySelector("img,figure") && !e.closest("li")) e.replaceWith(d.createElement("hr")); });
  /* many people just type "Chapter 3" instead of making it a heading */
  if (!d.querySelector("h1,h2")) d.querySelectorAll("p").forEach((e) => { if (/^\s*(chapter\s+(\d+|[ivxlc]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty)\b[^.!?]{0,60}|prologue|epilogue)\s*$/i.test(e.textContent)) { const h = d.createElement("h1"); h.textContent = e.textContent.trim(); e.replaceWith(h); } });
  const heads = ["h1", "h2"].find((h) => d.querySelectorAll(h).length > 1) || "h1";
  let cur = null;
  const walk = (n) => { for (const k of [...n.childNodes]) { if (k.nodeType === 1 && k.matches(heads)) { parts.push((cur = { title: k.textContent.trim(), html: "" })); } else if (k.nodeType === 1 && k.querySelector(heads)) walk(k); else { const h = k.nodeType === 1 ? k.outerHTML : k.nodeType === 3 && k.textContent.trim() ? `<p>${k.textContent.replace(/[&<]/g, (c) => (c === "&" ? "&amp;" : "&lt;"))}</p>` : ""; if (h) { if (!cur) parts.push((cur = { title: "", html: "" })); cur.html += h; } } } };
  walk(d.body || d.documentElement);
  return parts.filter((p) => p.title || p.html.trim()).map((p) => ({ title: p.title, content: p.html || "<p></p>" }));
}
async function book(f, same) {
  const z = unzipSync(new Uint8Array(await f.arrayBuffer())), read = (n) => (z[n] ? strFromU8(z[n]) : "");
  const opf = dom(read("META-INF/container.xml"), "text/xml").querySelector("rootfile")?.getAttribute("full-path"), o = dom(read(opf), "text/xml"), dir = opf.replace(/[^/]*$/, ""), out = [];
  const path = (from, to) => { const p = (from + decodeURIComponent(to.split("#")[0])).split("/"), r = []; for (const s of p) s === ".." ? r.pop() : s && s !== "." && r.push(s); return r.join("/"); };
  const items = new Map([...o.getElementsByTagNameNS("*", "item")].map((i) => [i.getAttribute("id"), i]));
  for (const r of o.getElementsByTagNameNS("*", "itemref")) {
    const i = items.get(r.getAttribute("idref")), n = i && path(dir, i.getAttribute("href"));
    if (!n || !z[n] || /nav/.test(i.getAttribute("properties") || "")) continue;
    out.push(...(await cut(read(n), f.name, (src) => { const p = path(n.replace(/[^/]*$/, ""), src), t = /\.(png|jpe?g|webp|gif)$/i.exec(p)?.[1].toLowerCase(); return z[p] && t ? new Blob([z[p]], { type: "image/" + (t === "jpg" ? "jpeg" : t) }) : null; }, same)));
  }
  return { title: o.getElementsByTagNameNS("*", "title")[0]?.textContent, parts: out };
}
export const TAKES = ".docx,.epub,.txt,.md,.markdown,.html,.htm,.haven,.duology,.json";
const LOOKS = /^(font-family|font-size|line-height|color|background(-color)?|margin.*|padding.*|text-indent)$/;
/* a story file as a title and its parts. same: without fonts, sizes and colors of its own, so it takes on the look of the project */
export async function readFile(f, { same = true } = {}) {
  const ext = /\.(\w+)$/.exec(f.name)?.[1].toLowerCase(), name = f.name.replace(/\.\w+$/, "");
  let title = name, parts;
  if (ext === "docx") {
    const { default: m } = await import("mammoth/mammoth.browser.js");
    /* centered and right-aligned lines keep their place */
    const side = m.transforms.paragraph((p) => (/^(center|right)$/.test(p.alignment) && (!p.styleName || p.styleName === "Normal") && !p.numbering ? { ...p, styleId: "Side" + p.alignment, styleName: "Side" + p.alignment } : p));
    const r = await m.convertToHtml({ arrayBuffer: await f.arrayBuffer() }, { transformDocument: side, styleMap: ["p[style-name='Title'] => p:fresh", "p[style-name='Sidecenter'] => p.side-center:fresh", "p[style-name='Sideright'] => p.side-right:fresh", "u => u", "strike => s"] }); parts = await cut(r.value, name, undefined, same);
  }
  else if (ext === "epub") { const b = await book(f, same); title = b.title || name; parts = b.parts; }
  else if (/^html?$/.test(ext)) parts = await cut(await f.text(), name, undefined, same);
  else if (/^(txt|md|markdown)$/.test(ext)) parts = readText(await f.text());
  else return { why: ext === "doc" || ext === "pdf" ? `Files ending in .${ext} can't be opened here. Save it as .docx first, then bring it in.` : `${f.name} can't be opened here. Use Word, EPUB, text, Markdown or HTML.` };
  if (parts?.length > 1 && typeof parts[0].content === "string") {
    /* a title page is not a chapter */
    const t = `${parts[0].title} ${dom(parts[0].content).body.textContent}`.trim();
    if (!/data-photo/.test(parts[0].content) && t.toLowerCase().startsWith(title.toLowerCase()) && t.length < title.length + 90) parts.shift();
  }
  return { title, parts };
}
/* cutAt "file": everything in one section, the chapter headings stay in the text */
export function putParts(proj, parts, name, cutAt = "heads") {
  let l = parts;
  if (cutAt === "file" && parts.length) {
    const e = (t) => t.replace(/[&<]/g, (c) => (c === "&" ? "&amp;" : "&lt;")), rest = parts.length > 1 || (parts[0].title && parts[0].title !== name);
    l = [{ title: name, content: typeof parts[0].content === "string" ? parts.map((p) => (rest && p.title ? `<h1>${e(p.title)}</h1>` : "") + p.content).join("") : { type: "doc", content: parts.flatMap((p) => [...(rest && p.title ? [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: p.title }] }] : []), ...p.content.content]) } }];
  }
  /* a file with one heading is about that heading. One without any is called like the file */
  return l.map((p) => { const id = addPage(proj, p.title.slice(0, 160) || (l.length > 1 ? (l[0] === p ? name : "Opening") : name)); put(sp.pages, id, { state: "draft", words: pour(id, p.content) }); return id; });
}
/* where: "" for a new project, or the project that gets new sections */
export async function bring(files, where = "") {
  for (const f of files) {
    const ext = /\.(\w+)$/.exec(f.name)?.[1].toLowerCase(), name = f.name.replace(/\.\w+$/, "");
    try {
      if (ext === "haven" || ext === "duology") { await unpack(f); continue; }
      if (ext === "json") {
        const { fromScriptorium } = await import("./scriptorium.js"), n = await fromScriptorium(await f.text());
        if (n.first) { pickProject(n.first); ui.view = "library"; }
        toast(`Imported from Scriptorium: ${plural(n.stories, "project")}, ${plural(n.people, "character")} and ${plural(n.world, "world entry").replace("entrys", "entries")}.`); continue;
      }
      const r = await readFile(f);
      if (r.why) { toast(r.why); continue; }
      if (!r.parts?.length) { toast(`There is no text in ${f.name}.`); continue; }
      const proj = where || add(sp.projects, { title: r.title.slice(0, 120), genre: "", about: "" }), ids = putParts(proj, r.parts, name);
      pickProject(proj); pickPage(ids[0]); ui.view = "write";
      toast(`Imported ${f.name}. ${ids.length === 1 ? "It has one section." : `It has ${ids.length} sections.`}`);
    } catch (e) { console.warn(e); toast(`${f.name} couldn't be opened. It may be damaged or locked with a password.`); }
  }
}

/* ---- a whole space in one file: everything written, all photos, all sounds ---- */
/* these files began under an earlier name, and those still open */
const MAGIC = "DUOLOGY1";
export async function pack(s = { code: sp.code, doc: sp.doc, name: info().name, open: info().open }) {
  const files = [], blobs = [];
  for (const m of list(s.doc.getMap("media"))) { const b = await blobOf(m.id); if (b) { files.push({ id: m.id, size: b.size, type: b.type }); blobs.push(b); } }
  const u = Y.encodeStateAsUpdate(s.doc), head = new TextEncoder().encode(JSON.stringify({ code: s.code, name: s.name, open: s.open, doc: u.length, files }));
  const n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, head.length);
  return new Blob([MAGIC, n, head, u, ...blobs]);
}
export const backup = async () => { download(await pack(), `${clean(info().name)} ${today()}.haven`); S.backed = { ...S.backed, [sp.code]: Date.now() }; save(); };
async function unpack(f) {
  if ((await f.slice(0, 8).text()) !== MAGIC) throw Error("Not a backup");
  const n = new DataView(await f.slice(8, 12).arrayBuffer()).getUint32(0), h = JSON.parse(await f.slice(12, 12 + n).text());
  if (!Net.okCode(h.code)) throw Error("Not a backup");
  /* what was deleted since then stays deleted when a backup is added to its own space. As a separate space, everything is there again */
  let apart = false; const day = /(\d{4}-\d\d-\d\d)[^/]*$/.exec(f.name)?.[1] || "backup";
  if (S.spaces.some((s) => s.code === h.code)) {
    const how = await new Promise((ok) => ask({ title: `Open the backup of “${str(h.name)}”`, line: "You already have this space on this device.", choose: [["apart", "Open it as a separate space, exactly as it was then"], ["into", "Add it to the space I have. Anything deleted since then stays deleted."]], ok: "Open it", done: ok, off: () => ok("") }));
    if (!how) return; apart = how === "apart";
  }
  if (!apart && !S.spaces.some((s) => s.code === h.code)) S.spaces.push({ code: h.code, name: String(h.name).slice(0, 80), open: false, at: Date.now() });
  let at = 12 + n;
  const u = new Uint8Array(await f.slice(at, (at += h.doc)).arrayBuffer());
  for (const x of h.files) { const t = /^(image\/(png|jpeg|webp|gif)|audio\/[\w.+-]+)$/.test(x.type) ? x.type : "application/octet-stream"; await keep(x.id, f.slice(at, (at += x.size), t)); }
  /* a backup is merged with what is there, so nothing newer gets lost */
  const name = apart ? `${str(h.name)} (${day})`.slice(0, 80) : str(h.name);
  if (apart) await newSpace(name, false, "none"); else await openSpace(h.code);
  Y.applyUpdate(sp.doc, u); if (apart) sp.meta.set("name", name);
  const p = list(sp.projects)[0]; if (p) pickProject(p.id);
  toast(apart ? `“${name}” is open as a separate space. Only you can see it.` : `${name} is restored.`);
}
