/* The page people write on together. */
import { nameWords, flat } from "./names.js";
import { Editor, Extension, Node, Mark } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import { Placeholder } from "@tiptap/extensions";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { yXmlFragmentToProsemirrorJSON, ySyncPluginKey, yUndoPluginKey, absolutePositionToRelativePosition as relOf, relativePositionToAbsolutePosition as absOf } from "@tiptap/y-tiptap";
import { remarks } from "./remarks.js";
import { diff } from "./diff.js";
import { newer } from "./since.js";
import * as Y from "yjs";
import { S, sp, ui, ask, save, list, get, put, draw, okColor, later, today, str, uid, addPage } from "./store.js";
import { aware, tell } from "./sync.js";
import { ready, urlOf, addFiles } from "./media.js";

import { LIMIT, css1, fit } from "./para.js";

/* space before and after, line spacing and indents of single paragraphs. Text pasted from elsewhere doesn't bring its own, so it looks like the rest of the story */
const Spacing = Extension.create({ name: "spacing", addGlobalAttributes: () => [{ types: ["paragraph", "heading"], attributes: Object.fromEntries(Object.keys(LIMIT).map((k) => [k, { default: null, parseHTML: (e) => fit(k, e.getAttribute("data-" + k)), renderHTML: (a) => { const v = fit(k, a[k]); return v === null ? {} : { ["data-" + k]: v, style: css1(k, v) }; } }])) }] });
export const NOSPACE = Object.fromEntries(Object.keys(LIMIT).map((k) => [k, null]));
/* the settings of the paragraph the cursor is in */
export const paraNow = () => { if (!ed) return NOSPACE; const n = ed.state.selection.$from; for (let d = n.depth; d > 0; d--) if (/^(paragraph|heading)$/.test(n.node(d).type.name)) return { ...NOSPACE, ...n.node(d).attrs }; return NOSPACE; };
const inAll = (c, o) => c.updateAttributes("paragraph", o).updateAttributes("heading", o);
/* o is a set of values, or a function that turns the old ones of each paragraph into new ones. The cursor stays in the field somebody is typing in */
export const setPara = (o) => { if (ed) { inAll(ed.chain(), o).run(); draw(); } };
/* takes away fonts, sizes and spacing that single words and paragraphs have of their own. Bold, italics, colors and alignment stay */
export const even = (id) => {
  const f = (e) => { const { from, to } = e.state.selection; inAll(e.chain().selectAll().unsetFontFamily().unsetFontSize(), NOSPACE).run(); e.commands.setTextSelection({ from, to }); };
  if (/fontFamily":"|fontSize":"|"(before|after|lh|first|left)":\d/.test(JSON.stringify(jsonOf(id)))) { version(id, "Before making it all match"); if (open === id && ed) f(ed); else { const e = new Editor({ element: document.createElement("div"), extensions: base([Collaboration.configure({ document: sp.doc, field: "page:" + id })]) }); f(e); e.destroy(); } return true; }
  return false;
};

export let ed = null;
let host = null, open = "";
/* a photo in the text. Only its name is part of the story, the picture itself comes from the photos of the space */
const Photo = Node.create({
  name: "photo", group: "block", atom: true, draggable: true,
  addAttributes: () => ({ id: { default: "" }, size: { default: 60 }, cap: { default: "" } }),
  parseHTML: () => [{ tag: "figure[data-photo]", getAttrs: (e) => ({ id: e.dataset.photo, size: +e.dataset.size || 60, cap: e.textContent }) }],
  renderHTML: ({ node: { attrs: a } }) => ["figure", { "data-photo": a.id, "data-size": a.size }, a.cap],
  addNodeView: () => ({ node, getPos, editor }) => {
    const dom = document.createElement("figure"), img = document.createElement("img"), cap = document.createElement("figcaption"), bar = document.createElement("div");
    let at = null;
    const set = (o) => editor.view.dispatch(editor.state.tr.setNodeMarkup(getPos(), null, { ...node.attrs, ...o }));
    bar.className = "photo-bar";
    for (const [n, f] of [["Small", () => set({ size: 35 })], ["Medium", () => set({ size: 60 })], ["Full", () => set({ size: 100 })], ["Caption", () => ask({ title: "Caption", input: node.attrs.cap, ok: "Save", done: (t) => set({ cap: t.slice(0, 300) }) })], ["Remove", () => editor.commands.deleteRange({ from: getPos(), to: getPos() + 1 })]]) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.onmousedown = (e) => e.preventDefault(); b.onclick = f; bar.append(b);
    }
    img.alt = "";
    dom.append(img, cap, bar);
    const show = (a) => {
      dom.style.width = Math.min(100, Math.max(15, a.size | 0)) + "%"; cap.textContent = a.cap; cap.hidden = !a.cap; img.alt = a.cap;
      if (a.id !== at) { at = a.id; dom.classList.add("waiting"); if (at) ready(at).then(() => { if (at === a.id) { img.src = urlOf(at) || ""; if (!img.src) setTimeout(() => (img.src = urlOf(at)), 300); dom.classList.remove("waiting"); } }); }
    };
    show(node.attrs);
    return { dom, update(n) { if (n.type.name !== "photo") return false; node = n; show(n.attrs); return true; }, selectNode: () => dom.classList.add("picked"), deselectNode: () => dom.classList.remove("picked"), ignoreMutation: () => true, stopEvent: (e) => bar.contains(e.target) };
  },
});
/* words that open a photo when they are tapped */
const PicLink = Mark.create({
  name: "pic", inclusive: false,
  addAttributes: () => ({ id: { default: "" } }),
  parseHTML: () => [{ tag: "span[data-pic]", getAttrs: (e) => ({ id: e.dataset.pic }) }],
  renderHTML: ({ mark }) => ["span", { "data-pic": mark.attrs.id, class: "pic" }, 0],
});
export const putPhoto = (id) => { if (!ed) return; const { empty } = ed.state.selection; if (empty) ed.chain().focus().insertContent([{ type: "photo", attrs: { id } }, { type: "paragraph" }]).run(); else ed.chain().focus().setMark("pic", { id }).run(); };
const fromFiles = (files) => { const l = [...(files || [])].filter((f) => /^image\//.test(f.type)); if (!l.length) return false; addFiles(l, { owner: open, proj: ui.proj, section: "In the text" }).then((ids) => { if (ids.length) ed?.chain().focus().insertContent(ids.map((id) => ({ type: "photo", attrs: { id } }))).run(); }); return true; };
const base = (more = []) => [
  StarterKit.configure({ undoRedo: false, link: { openOnClick: false }, codeBlock: false }),
  TextStyleKit, Spacing, Photo, PicLink, Highlight.configure({ multicolor: true }), TextAlign.configure({ types: ["heading", "paragraph"] }), ...more,
];
export const frag = (id) => sp.doc.getXmlFragment("page:" + id);
export const jsonOf = (id, doc = sp.doc) => yXmlFragmentToProsemirrorJSON(doc.getXmlFragment("page:" + id));
export const plain = (n) => (n.type === "text" ? n.text : (n.content || []).map(plain).join(n.type === "doc" || /List|quote/.test(n.type) ? "\n" : ""));
export const count = (t) => (t.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []).length;
/* writes finished text into a page that isn't open, in this space or another one */
export const pour = (id, content, doc = sp.doc) => {
  const e = new Editor({ element: document.createElement("div"), extensions: base([Collaboration.configure({ document: doc, field: "page:" + id })]) });
  e.commands.setContent(content);
  const n = count(e.state.doc.textBetween(0, e.state.doc.content.size, " "));
  e.destroy();
  return n;
};

/* ---- names of characters and places light up in the text ---- */
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
let known = new Map(), rx = null, sig = "", pairs = new Set();
export function learnNames() {
  const { own: m, pairs: p } = nameWords(), put1 = (n, v) => { n = flat(n); if (n.length > 1 && (!m.has(n) || m.get(n).kind === "house")) m.set(n, v); };
  for (const l of list(sp.looks)) if (l.char && (l.proj?.[0] === "~" || l.proj === ui.proj)) put1(l.alias, { kind: "cast", id: l.char });
  for (const w of list(sp.world)) { const n = flat(w.name); if (n.length > 1 && !m.has(n)) m.set(n, { kind: "world", id: w.id }); }
  const s = JSON.stringify([[...m], [...p]]);
  if (s === sig) return false;
  sig = s; known = m; pairs = p;
  const any = (l) => l.sort((a, b) => b.length - a.length).map((x) => esc(x).replace(/-/g, "[-\u2010\u2011\u2013]")).join("|"), two = any([...p]);
  rx = m.size ? new RegExp(`(?<![\\p{L}\\p{N}])(${two ? `(?:${two})[-\u2010\u2011\u2013](?:${two})|` : ""}${any([...m.keys()])})(?![\\p{L}\\p{N}])`, "giu") : null;
  return true;
}
/* two last names with a hyphen between them are a double name. Last names need their capital letter, so “a long way” isn't Mr Long */
const find = (word) => { const k = flat(word), i = k.indexOf("-"), v = known.get(k) || (i > 0 && [...k].some((c, j) => c === "-" && pairs.has(k.slice(0, j)) && pairs.has(k.slice(j + 1))) ? { kind: "house", id: word } : null); return v?.kind === "house" && word[0] !== word[0].toUpperCase() && v.id.replace("~", "")[0] === v.id.replace("~", "")[0].toUpperCase() ? null : v; };
export const whoIsIn = (id) => { const s = new Set(); if (rx && id) for (const m of plain(jsonOf(id)).matchAll(rx)) { const v = find(m[1]); if (v && v.kind !== "house") s.add(v.id); } return s; };
/* ---- comments: the words they are about are marked ---- */
const talkKey = new PluginKey("remarks"), bind = (st) => ySyncPluginKey.getState(st)?.binding;
/* where a comment is now. When its place got lost, because the text was put back or moved to another chapter, the same words are looked for */
const placeOf = (n, st, doc = st.doc) => {
  const b = bind(st), f = frag(open);
  try { if (n.a && b) { const [x, y] = [n.a, n.b].map((r) => absOf(sp.doc, f, Y.createRelativePositionFromJSON(JSON.parse(r)), b.mapping)); if (x !== null && y !== null && y > x && y <= doc.content.size) return [x, y]; } } catch {}
  const l = seekIn(doc, str(n.q).split("\n")[0]);
  /* a suggestion changes the text, so it has to be sure about the place */
  return n.kind === "edit" ? (l.length === 1 && !str(n.q).includes("\n") ? l[0] : null) : l[0] || null;
};
const between = (doc, a, b) => doc.textBetween(a, b, "\n", (x) => (x.type.name === "hardBreak" ? "\n" : "\ufffc"));
/* a suggested change: the words that would go are struck out, the new ones stand behind them. The new ones are only drawn, they aren't in the text */
const drawEdit = (n, [a, b], doc) => {
  const on = ui.talk === n.id ? " on" : "", d = [Decoration.inline(a, b, { class: "remark sug" + on, "data-note": n.id })]; let at = a;
  for (const [k, s] of diff(between(doc, a, b), str(n.fresh))) { if (k < 0) d.push(Decoration.inline(at, at + s.length, { class: "sug-out" })); if (k > 0) d.push(Decoration.widget(at, () => { const e = document.createElement("span"); e.className = "remark sug-in" + on; e.dataset.note = n.id; e.contentEditable = "false"; e.textContent = s; return e; }, { side: -1, key: n.id + at + s + on, ignoreSelection: true })); if (k < 1) at += s.length; }
  return d;
};
const talks = (st, doc) => DecorationSet.create(doc, remarks(open).flatMap((n) => { const p = placeOf(n, st, doc); return p && n.kind === "edit" ? drawEdit(n, p, doc) : p ? [Decoration.inline(p[0], p[1], { class: "remark" + (ui.talk === n.id ? " on" : ""), "data-note": n.id })] : []; }));
const Talk = Extension.create({ name: "remarks", addProseMirrorPlugins: () => [new Plugin({ key: talkKey, state: { init: () => DecorationSet.empty, apply: (tr, old, was, now) => { if (!tr.getMeta(talkKey) && !(tr.docChanged && tr.getMeta("y-sync$"))) return tr.docChanged ? old.map(tr.mapping, tr.doc) : old; try { return talks(was, tr.doc); } catch { return old.map(tr.mapping, tr.doc); } } }, props: { decorations: (s) => talkKey.getState(s) } })] });
export const paintTalk = later(() => { if (ed) ed.view.dispatch(ed.state.tr.setMeta(talkKey, true).setMeta("addToHistory", false)); }, 60);
/* the chosen words, as a place that stays right while others write */
export const placeNow = () => { if (!ed || ed.state.selection.empty) return null; const { from, to } = ed.state.selection, b = bind(ed.state), f = frag(open), r = (p) => JSON.stringify(Y.relativePositionToJSON(relOf(p, f, b.mapping))); return { page: open, q: ed.state.doc.textBetween(from, to, "\n", " ").trim().slice(0, 600), a: r(from), b: r(to) }; };
/* the chosen words for a suggestion: exactly as they are, without spaces at the ends, and inside one paragraph */
export const editNow = () => {
  if (!ed || ed.state.selection.empty) return null; let { from, to } = ed.state.selection; const doc = ed.state.doc, s = between(doc, from, to);
  if (!doc.resolve(from).sameParent(doc.resolve(to)) || !doc.resolve(from).parent.isTextblock) return { many: true };
  from += s.length - s.trimStart().length; to -= s.length - s.trimEnd().length; if (to <= from) return null; if (to - from > 3000) return { long: true };
  const b = bind(ed.state), f = frag(open), r = (p) => JSON.stringify(Y.relativePositionToJSON(relOf(p, f, b.mapping)));
  /* both ends hold on to a letter inside: places usually stick to the letter in front of them, so the start asks for the first letter itself. What somebody writes right before or behind doesn't become part of the suggestion */
  return { page: open, q: between(doc, from, to), a: JSON.stringify({ ...JSON.parse(r(from + 1)), assoc: 0 }), b: r(to) };
};
/* what a suggestion would change right now. Null when its words are gone or the section isn't open */
export const editOf = (n) => { if (!ed || n.page !== open) return null; const p = placeOf(n, ed.state); if (!p) return null; const now = between(ed.state.doc, ...p); return { p, now, d: diff(now, str(n.fresh)) }; };
/* puts a suggestion into the text. Words that stay aren't touched, so they keep their look and their comments. Returns how to take it back */
export const takeEdit = (n) => {
  const e = editOf(n); if (!e) return null; const undo = () => yUndoPluginKey.getState(ed.state)?.undoManager; undo()?.stopCapturing();
  const tr = ed.state.tr, { schema } = ed.state, l = []; let at = e.p[0];
  for (const [k, s] of e.d) { if (k < 0) { l.push([at, at + s.length, ""]); at += s.length; } else if (k > 0) { const z = l.at(-1); if (z && z[1] === at && !z[2]) z[2] = s; else l.push([at, at, s]); } else at += s.length; }
  for (const [a, b, s] of l.reverse()) { const marks = (b > a && tr.doc.nodeAt(a)?.marks) || tr.doc.resolve(a).marks(); const nodes = s.split(/(\n)/).filter(Boolean).map((x) => (x === "\n" ? schema.nodes.hardBreak.create() : schema.text(x, marks))); nodes.length ? tr.replaceWith(a, b, nodes) : tr.delete(a, b); }
  if (l.length) ed.view.dispatch(tr.setMeta("paste", true)); undo()?.stopCapturing();
  const was = ed, after = ed.state.doc; return () => { if (ed !== was || !ed.state.doc.eq(after)) return false; return !l.length || ed.commands.undo(); };
};
/* the comments of this section from top to bottom, each with whether its words are still there */
export const inOrder = (l) => l.map((n) => ({ n, p: ed && n.page === open ? placeOf(n, ed.state) : null })).sort((x, y) => (x.p?.[0] ?? 1e9) - (y.p?.[0] ?? 1e9) || x.n.at - y.n.at);

const nameKey = new PluginKey("names"), whoKey = new PluginKey("who");
const names = (doc) => {
  const d = [];
  if (rx && S.names) doc.descendants((n, pos) => { if (n.isText) for (const m of n.text.matchAll(rx)) { const v = find(m[1]); if (v) d.push(Decoration.inline(pos + m.index, pos + m.index + m[1].length, { class: "known", "data-kind": v.kind, "data-id": v.id })); } });
  return DecorationSet.create(doc, d);
};
const Names = Extension.create({ name: "names", addProseMirrorPlugins: () => [new Plugin({
  key: nameKey,
  state: { init: (_, s) => names(s.doc), apply: (tr, old) => (tr.getMeta(nameKey) ? names(tr.doc) : tr.docChanged ? old.map(tr.mapping, tr.doc) : old) },
  props: { decorations: (s) => nameKey.getState(s), handleClick: (_, __, e) => { const p = e.target.closest?.("[data-pic]"); if (p) { ui.shot = p.dataset.pic; draw(); return false; } const n = e.target.closest?.(".remark"); if (n) import("./views/talk.js").then((m) => m.tapped(n.dataset.note, e)); const k = e.target.closest?.(".known"); if (k) { ui.peek = { kind: k.dataset.kind, id: k.dataset.id }; S.side = true; S.sideTab = k.dataset.kind === "world" ? "world" : "cast"; save(); draw(); } return false; } },
  view: () => ({ update: (v, was) => { if (!v.state.doc.eq(was.doc)) refresh(); } }),
})] });
const refresh = later(() => ed && ed.view.dispatch(ed.state.tr.setMeta(nameKey, true).setMeta("addToHistory", false)), 350);

/* what a word in the text already stands for */
export const knownAs = (t) => { learnNames(); return find(t.trim()); };

/* ---- finding words in the text. Straight and curly quotes count as the same ---- */
export const fold = (s, caps) => { const l = caps ? s : s.toLowerCase(); return (l.length === s.length ? l : s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, " "); };
const times = (t, q) => { let n = 0; for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) n++; return n; };
const huntKey = new PluginKey("hunt"), NONE = { q: "", i: 0, l: [], d: DecorationSet.empty };
const mark = (doc, q, i, l) => ({ q, i, l, d: DecorationSet.create(doc, l.map(([a, b], k) => Decoration.inline(a, b, { class: k === i ? "hit now" : "hit" }))) });
const seekIn = (doc, q) => { const l = [], w = fold(q); if (w) doc.descendants((n, pos) => { if (!n.isTextblock) return true; let t = ""; n.forEach((c) => { t += c.isText ? c.text : "\ufffc".repeat(c.nodeSize); }); t = fold(t); for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + w.length)) l.push([pos + 1 + i, pos + 1 + i + w.length]); return false; }); return l; };
const Hunt = Extension.create({ name: "hunt", addProseMirrorPlugins: () => [new Plugin({ key: huntKey, state: { init: () => NONE, apply: (tr, old) => { const m = tr.getMeta(huntKey); if (m) return m; if (!tr.docChanged || !old.q) return old; const l = seekIn(tr.doc, old.q); return mark(tr.doc, old.q, Math.min(old.i, Math.max(0, l.length - 1)), l); } }, props: { decorations: (s) => huntKey.getState(s).d } })] });
export const hunted = () => (ed ? huntKey.getState(ed.state) : NONE) || NONE;
const showHit = (c = ".hit.now") => requestAnimationFrame(() => { const e = document.querySelector(".ink " + c), box = document.querySelector("#paper"); if (!e || !box) return; const r = e.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top + 60 || r.bottom > b.bottom - 90) box.scrollTop += r.top - b.top - b.height * 0.35; });
const setHunt = (s) => { ed.view.dispatch(ed.state.tr.setMeta(huntKey, s).setMeta("addToHistory", false)); showHit(); draw(); };
/* starts at the cursor, like everywhere else */
export const hunt = (q) => { if (!ed) return; const doc = ed.state.doc, l = seekIn(doc, q), at = l.findIndex(([, b]) => b >= ed.state.selection.from); setHunt(mark(doc, q, Math.max(0, at), l)); };
export const huntStep = (n) => { const h = hunted(); if (h.l.length) setHunt(mark(ed.state.doc, h.q, (h.i + n + h.l.length) % h.l.length, h.l)); };
/* afterwards the word that was found is the chosen one, so it can be changed right away */
export const huntEnd = (stay) => { if (!ed) return; const h = hunted(), at = h.l[h.i]; if (h.q) ed.view.dispatch(ed.state.tr.setMeta(huntKey, NONE).setMeta("addToHistory", false)); if (at && stay) { ed.commands.setTextSelection({ from: at[0], to: at[1] }); ed.view.focus(); } };
/* how often it is in the other sections */
export const huntOthers = (l, q) => { const w = fold(q); return w ? l.map((p) => [p, times(fold(plain(jsonOf(p.id))), w)]).filter(([, n]) => n) : []; };

/* ---- the editing check: the places it found are marked, and move along with the text ---- */
export const onText = new Set();
const checkKey = new PluginKey("check"), NIL = { l: [], i: 0, d: DecorationSet.empty };
const places = (doc, l, i) => { l = l.filter((s) => s.a < s.b && s.b <= doc.content.size); i = Math.max(0, Math.min(i, l.length - 1)); return { l, i, d: DecorationSet.create(doc, l.map((s, k) => Decoration.inline(s.a, s.b, { class: k === i ? "chk now" : "chk" }))) }; };
const Check = Extension.create({ name: "check", addProseMirrorPlugins: () => [new Plugin({ key: checkKey, state: { init: () => NIL, apply: (tr, old) => tr.getMeta(checkKey) || (tr.docChanged && old.l.length ? places(tr.doc, old.l.map((s) => ({ ...s, a: tr.mapping.map(s.a, 1), b: tr.mapping.map(s.b, -1) })), old.i) : old) }, props: { decorations: (s) => checkKey.getState(s).d } })] });
export const marked = () => (ed ? checkKey.getState(ed.state) : NIL) || NIL;
const setCheck = (s, go) => { ed.view.dispatch(ed.state.tr.setMeta(checkKey, s).setMeta("addToHistory", false)); if (go) showHit(".chk.now"); };
export const setMarks = (l, i, go) => { if (ed) setCheck(places(ed.state.doc, l, i), go); };
export const stepMarks = (n) => { const m = marked(); if (m.l.length) { setMarks(m.l, (m.i + n + m.l.length) % m.l.length, true); draw(); } };
export const endMarks = (stay) => { if (!ed) return; const m = marked(), s = m.l[m.i]; if (!m.l.length) return; setCheck(NIL); if (stay && s) { ed.commands.setTextSelection({ from: s.a, to: s.b }); ed.view.focus(); } };
/* only when the words are still the ones that were found */
export const fixMark = () => { const s = marked().l[marked().i]; if (s?.fix === undefined || between(ed.state.doc, s.a, s.b) !== s.was) return; const undo = () => yUndoPluginKey.getState(ed.state)?.undoManager; undo()?.stopCapturing(); ed.view.dispatch(ed.state.tr.insertText(s.fix, s.a, s.b)); undo()?.stopCapturing(); };
/* one of the suggestions takes the place of the marked words */
export const tryMark = (c) => { const s = marked().l[marked().i]; if (!s) return; const a = s.a - c.pre, b = s.b + c.post, d = ed.state.doc; if (a < 0 || b > d.content.size || between(d, a, b) !== c.was) return; const undo = () => yUndoPluginKey.getState(ed.state)?.undoManager; undo()?.stopCapturing(); ed.view.dispatch(c.to ? ed.state.tr.insertText(c.to, a, b) : ed.state.tr.delete(a, b)); undo()?.stopCapturing(); };
/* every paragraph with where it starts. Line breaks and photos count as one letter, so the places stay right */
export const blocksNow = () => { const l = []; ed.state.doc.descendants((n, pos) => { if (!n.isTextblock) return true; let t = ""; n.forEach((c) => { t += c.isText ? c.text : "\n".repeat(c.nodeSize); }); l.push({ t, from: pos + 1, head: n.type.name !== "paragraph" }); return false; }); return l; };
export const blocksOf = (id) => { const l = [], go = (n) => { if (/^(paragraph|heading|codeBlock)$/.test(n.type)) l.push({ t: (n.content || []).map((c) => (c.type === "text" ? c.text : "\n")).join(""), from: 0, id, head: n.type !== "paragraph" }); else (n.content || []).forEach(go); }; go(jsonOf(id)); return l; };
export const nameNow = (w) => !!known.get(flat(w));

/* ---- who wrote what. Yjs already remembers it for every letter, so nothing has to be added to the text ---- */
function authors() {
  const f = ed && frag(open), d = [];
  if ((!S.who && !ui.news) || !f) return DecorationSet.empty;
  const size = ed.state.doc.content.size, colorOf = new Map([[S.pid, S.color]]);
  for (const p of list(sp.people)) if (!colorOf.has(p.id)) colorOf.set(p.id, okColor(p.color));
  let pos = 0;
  const walk = (t) => {
    for (let it = t._start; it; it = it.right) {
      if (it.deleted) continue;
      const c = it.content;
      if (c instanceof Y.ContentType) { pos++; const leaf = c.type instanceof Y.XmlElement && /^(horizontalRule|hardBreak|photo)$/.test(c.type.nodeName); if (c.type instanceof Y.XmlText) { pos--; walk(c.type); } else if (!leaf) { walk(c.type); pos++; } }
      else if (c instanceof Y.ContentString) { const n = c.str.length, late = ui.news && newer(it); if (late && pos + n <= size + 1) d.push(Decoration.inline(pos + late[1], pos + n, { class: "newer" })); const pid = sp.writers.get(String(it.id.client)), col = colorOf.get(pid); if (S.who && col && pos + n <= size + 1) d.push(Decoration.inline(pos, pos + n, { style: `background:color-mix(in srgb, ${col} 24%, transparent)` })); pos += n; }
    }
  };
  walk(f);
  return DecorationSet.create(ed.state.doc, d);
}
const Who = Extension.create({ name: "who", addProseMirrorPlugins: () => [new Plugin({ key: whoKey, state: { init: () => DecorationSet.empty, apply: (tr, old) => tr.getMeta(whoKey) || (tr.docChanged ? old.map(tr.mapping, tr.doc) : old) }, props: { decorations: (s) => whoKey.getState(s) } })] });
export const paintWho = later(() => { if (ed) ed.view.dispatch(ed.state.tr.setMeta(whoKey, authors()).setMeta("addToHistory", false)); }, 250);
export const repaint = () => { refresh(); paintWho(); };

/* ---- open and close ---- */
let unsaved = false;
const measure = (id, e) => {
  unsaved = false;
  if (e.isDestroyed || !get(sp?.pages, id)) return;
  const n = count(e.state.doc.textBetween(0, e.state.doc.content.size, " "));
  put(sp.pages, id, { words: n, edited: Date.now() });
  put(sp.projects, get(sp.pages, id).proj, { edited: Date.now() });
};
const typed = later(measure, 900);
/* everything after the cursor becomes a chapter of its own. Without anything after it, the new chapter starts empty */
export function nextChapter(title) {
  const g = get(sp.pages, open); if (!g) return;
  let rest = null, moved = [];
  if (ed) {
    const { $to } = ed.state.selection, doc = ed.state.doc, at = $to.pos;
    if (doc.textBetween(at, doc.content.size, " ").trim()) {
      version(open, "Before the new chapter");
      /* a cursor at the start of a line takes that whole line along */
      const from = $to.parentOffset === 0 && $to.depth === 1 ? $to.before() : at;
      rest = { type: "doc", content: doc.slice(from, doc.content.size).content.toJSON() };
      moved = remarks(open).filter((n) => (placeOf(n, ed.state)?.[0] ?? -1) >= from - 1);
      ed.commands.deleteRange({ from, to: doc.content.size });
    }
  }
  const id = addPage(g.proj, title, "chapter", open);
  moved.forEach((n) => put(sp.notes, n.id, { page: id, a: "", b: "" }));
  if (rest) put(sp.pages, id, { words: pour(id, rest), state: g.state, edited: Date.now() });
  if (ed) put(sp.pages, open, { words: count(ed.state.doc.textBetween(0, ed.state.doc.content.size, " ")) });
  return id;
}
/* words this person added today: letters typed here only, not what arrives from the others */
let mineNow = 0;
export const sessionWords = () => mineNow;
const tally = (tr) => {
  if (!tr.docChanged || tr.getMeta("y-sync$") || tr.getMeta("paste")) return;
  let n = 0;
  tr.steps.forEach((s, i) => s.getMap().forEach((a, b, c, d) => {
    const was = count(tr.docs[i].textBetween(Math.max(0, a - 40), Math.min(tr.docs[i].content.size, b + 40), " ")), after = tr.docs[i + 1] || tr.doc;
    n += count(after.textBetween(Math.max(0, c - 40), Math.min(after.content.size, d + 40), " ")) - was;
  }));
  if (!n) return;
  const t = today();
  S.days[t] = Math.max(0, (S.days[t] || 0) + n); mineNow = Math.max(0, mineNow + n);
  if (!get(sp.people, S.pid)?.wrote) put(sp.people, S.pid, { wrote: true });
  save(); toldWords();
};
const toldWords = later(() => tell({ words: mineNow }), 700);
/* the cursor would vanish for the others as soon as somebody clicks into the chat or another window. This keeps it where it was until the page is closed */
const staying = (a) => {
  const w = Object.create(a), last = () => a.getLocalState()?.cursor ?? null;
  w.setLocalState = (s) => a.setLocalState(s && s.cursor === null ? { ...s, cursor: last() } : s);
  w.setLocalStateField = (k, v) => { if (k !== "cursor" || v !== null) a.setLocalStateField(k, v); };
  return w;
};
export function mount(el, id) {
  if (!el) return;
  if (host === el && open === id && ed) return;
  close();
  host = el; open = id;
  learnNames();
  const me = () => ({ name: S.nick || "Someone", color: S.color, id: aware.clientID });
  ed = new Editor({
    element: el, autofocus: false,
    editorProps: { /* the line somebody types on never sticks to the lower edge */ scrollThreshold: { top: 30, bottom: 70, left: 0, right: 0 }, scrollMargin: { top: 50, bottom: 110, left: 0, right: 0 }, handlePaste: (_, e) => !e.clipboardData?.getData("text/html") && fromFiles(e.clipboardData?.files), handleDrop: (_, e, __, moved) => !moved && fromFiles(e.dataTransfer?.files), attributes: { class: "ink", spellcheck: "true", "aria-label": "Your text", role: "textbox", "aria-multiline": "true" } },
    extensions: base([
      Placeholder.configure({ placeholder: "Start writing" }),
      Collaboration.configure({ document: sp.doc, field: "page:" + id }),
      CollaborationCaret.configure({ provider: { awareness: staying(aware) }, user: me(), render: (u) => {
        const c = document.createElement("span"), l = document.createElement("span"), col = okColor(u.color);
        c.className = "caret fresh"; c.dataset.id = u.id; c.style.borderColor = col; c.style.setProperty("--c", col); l.className = "caret-name"; l.style.background = col; l.textContent = str(u.name, "Someone").slice(0, 30); c.append(l); return c;
      }, selectionRender: (u) => ({ style: `background:color-mix(in srgb, ${okColor(u.color)} 28%, transparent)` }) }),
      Names, Who, Hunt, Check, Talk,
    ]),
    onSelectionUpdate: draw,
    onTransaction: ({ transaction: t }) => { if (t.docChanged || t.storedMarksSet) draw(); tally(t); if (t.docChanged && (S.who || ui.news)) paintWho(); if (t.docChanged) for (const f of onText) f(); },
    onUpdate: ({ editor, transaction: t }) => { if (!t.getMeta("y-sync$")) { unsaved = true; typed(id, editor); } },
  });
  tell({ page: id });
  /* the text is put in before anything can notice it, so the names in it are looked for once more */
  refresh();
  if (S.who || ui.news) paintWho();
  paintTalk();
  if (ui.hunt?.q) hunt(ui.hunt.q);
  for (const f of onText) f();
}
/* the story keeps older versions of itself: one when a page is opened, then every ten minutes of writing */
export const version = (id, why) => {
  const l = list(sp.snaps).filter((x) => x.page === id), text = JSON.stringify(jsonOf(id));
  if (text.length < 60 || l.some((x) => x.text === text)) return false;
  const old = l.filter((x) => x.auto).sort((a, b) => a.at - b.at);
  if (why === "auto" && old.length > 11) sp.snaps.delete(old[0].id);
  const k = uid(); put(sp.snaps, k, { page: id, at: Date.now(), auto: why === "auto", by: S.nick, name: why === "auto" ? "" : why, text });
  return true;
};
export const restore = (snap) => { version(snap.page, "Before going back"); const c = JSON.parse(snap.text); if (open === snap.page && ed) ed.commands.setContent(c); else put(sp.pages, snap.page, { words: pour(snap.page, c) }); };
let kept = 0;
setInterval(() => { if (open && sp && ed && kept !== S.days[today()] && Date.now() - (list(sp.snaps).filter((x) => x.page === open).reduce((m, x) => Math.max(m, x.at), 0)) > 600000) { kept = S.days[today()]; version(open, "auto"); } }, 60000);
export function close() { if (ed && unsaved) measure(open, ed); ed?.destroy(); ed = host = null; open = ""; aware?.setLocalStateField("cursor", null); }
export const renamed = () => ed?.commands.updateUser({ name: S.nick || "Someone", color: S.color, id: aware.clientID });
export const cmd = (f) => { if (ed) { f(ed.chain().focus()).run(); draw(); } };
/* text -> pages: a new page for every heading */
export const readText = (t) => {
  const out = []; let cur = null;
  const inline = (s) => { const r = []; let last = 0; for (const m of s.matchAll(/(\*\*|__)(.+?)\1|(\*|_)(.+?)\3/g)) { if (m.index > last) r.push({ type: "text", text: s.slice(last, m.index) }); r.push({ type: "text", text: m[2] || m[4], marks: [{ type: m[2] ? "bold" : "italic" }] }); last = m.index + m[0].length; } if (last < s.length) r.push({ type: "text", text: s.slice(last) }); return r; };
  for (const b of t.replace(/\r/g, "").split(/\n\s*\n|\n(?=#)/)) {
    const h = /^#{1,2}\s+(.+)/.exec(b);
    if (h) { out.push((cur = { title: h[1].trim(), doc: [] })); const rest = b.slice(h[0].length).trim(); if (rest) cur.doc.push({ type: "paragraph", content: inline(rest) }); continue; }
    if (!b.trim()) continue;
    if (!cur) out.push((cur = { title: "", doc: [] }));
    cur.doc.push(/^\s*(\*\s*\*\s*\*|---+|#)\s*$/.test(b) ? { type: "horizontalRule" } : { type: "paragraph", content: inline(b.trim().replace(/\n/g, " ")) });
  }
  return out.map((p) => ({ title: p.title, content: { type: "doc", content: p.doc.length ? p.doc : [{ type: "paragraph" }] } }));
};
