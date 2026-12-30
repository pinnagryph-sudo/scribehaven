/* Who belongs to whom. The family tree draws itself and can show one family alone; the map next to it has every kind of relationship and is arranged by hand. */
import { html, icon, btn, ib, face, pick, live, empty, seg } from "../ui.js";
import { svg } from "lit-html";
import { S, sp, ui, draw, save, go, list, get, put, add, str, ask, hue } from "../store.js";
import { newChar } from "./cast.js";
import { lastOf } from "../names.js";
import { offer, isPrivate, inTree } from "./give.js";
import { layout, families, line, kinship, FAMILY, W, H } from "../tree.js";
/* i: its icon. as: what the second person is to the first, and the first to the second when that is something else */
export const TYPES = {
  parent: { name: "Parent of", back: "Child of", as: ["Child", "Parent"], i: "baby", c: "#2b8a3e" }, adopted: { name: "Adoptive parent of", back: "Adopted child of", as: ["Adopted child", "Adoptive parent"], i: "house-line", c: "#2b8a3e", dash: 1 },
  sibling: { name: "Sibling of", as: ["Sibling"], i: "users", c: "#0b7285" }, twin: { name: "Twin of", as: ["Twin"], i: "dna", c: "#0b7285" }, half: { name: "Half sibling of", as: ["Half sibling"], i: "users-three", c: "#0b7285", dash: 1 }, step: { name: "Step sibling of", as: ["Step sibling"], i: "users-four", c: "#0b7285", dash: 1 }, cousin: { name: "Cousin of", as: ["Cousin"], i: "tree", c: "#2f7d32" },
  married: { name: "Married to", as: ["Married"], i: "heart", c: "#c2255c" }, engaged: { name: "Engaged to", as: ["Engaged"], i: "diamond", c: "#c2255c" }, partner: { name: "Together with", as: ["Together"], i: "hand-heart", c: "#e64980" }, ex: { name: "Used to be with", as: ["Ex"], i: "heart-break", c: "#c2255c", dash: 1 }, affair: { name: "Has an affair with", as: ["Affair"], i: "flame", c: "#d9480f" },
  crush: { name: "Secretly loves", back: "Is secretly loved by", as: ["Secret love", "Secret admirer"], i: "heart-half", c: "#f06595", dash: 1, arrow: 1 },
  best: { name: "Best friend of", as: ["Best friend"], i: "star", c: "#1c7ed6" }, friend: { name: "Friend of", as: ["Friend"], i: "smiley", c: "#1c7ed6" }, exfriend: { name: "Used to be friends with", as: ["Former friend"], i: "link-break", c: "#1c7ed6", dash: 1 }, ally: { name: "Ally of", as: ["Ally"], i: "handshake", c: "#0b7285" }, work: { name: "Works with", as: ["Colleague"], i: "briefcase", c: "#5c5f66" },
  mentor: { name: "Teaches", back: "Learns from", as: ["Student", "Teacher"], i: "graduation-cap", c: "#8a6100", arrow: 1 }, guard: { name: "Looks after", back: "Is looked after by", as: ["Ward", "Guardian"], i: "shield", c: "#8a6100", arrow: 1 }, sworn: { name: "Sworn to", back: "Holds the oath of", as: ["Holds their oath", "Sworn to them"], i: "scroll", c: "#7048e8", arrow: 1 },
  rival: { name: "Rival of", as: ["Rival"], i: "lightning", c: "#e8590c" }, enemy: { name: "Enemy of", as: ["Enemy"], i: "skull", c: "#c92a2a" }, owes: { name: "Owes something to", back: "Is owed by", as: ["Is owed something", "Owes them"], i: "coins", c: "#5c5f66", arrow: 1 }, other: { name: "Something else", as: ["Something else"], i: "question", c: "#5c5f66" },
};
const GROUPS = [["Family", ["parent", "adopted", "sibling", "twin", "half", "step", "cousin"]], ["Love", ["married", "engaged", "partner", "ex", "affair", "crush"]], ["Friends and others", ["best", "friend", "exfriend", "ally", "work", "mentor", "guard", "sworn"]], ["Trouble", ["rival", "enemy", "owes", "other"]]];
/* shown on the card itself in the family tree: everything that has no line or heart there */
const LINED = /^(parent|adopted|married|engaged|partner|ex)$/;
let zoom = 1, pan = { x: 0, y: 0 };
const key = (id) => `${ui.tree || ui.map || "all"}|${id}`;
const members = () => (ui.tree ? inTree(ui.tree) : list(sp.cast).filter((c) => !ui.map || get(sp.looks, `${c.id}|${ui.map}`)));
const ties = (on) => list(sp.ties).filter((t) => on.has(t.a) && on.has(t.b) && (!ui.map || !t.proj || t.proj === ui.map));
const spot = (c, i) => { const s = get(sp.spots, key(c.id)); return s && Number.isFinite(s.x) && Number.isFinite(s.y) ? s : { x: 40 + (i % 5) * (W + 60), y: 40 + ((i / 5) | 0) * (H + 80) }; };
/* the map takes over the order of the family tree, with more room for the labels */
const arrange = () => { const m = members(), l = layout(m.map((c) => c.id), ties(new Set(m.map((c) => c.id)))); sp.doc.transact(() => l.at.forEach((p, id) => put(sp.spots, key(id), { x: Math.round(40 + p.x * 1.55), y: Math.round(40 + p.y * 1.25) }))); held = false; draw(); };

/* ---- families ----
   They are found by themselves. One that was named or changed by hand is kept as a record: where it starts, and who was put in or taken out. */
const called = (ids, roots) => {
  const n = new Map(); for (const i of ids) { const l = lastOf(get(sp.cast, i)); if (l) n.set(l, (n.get(l) || 0) + 1); }
  const [best] = [...n].sort((a, b) => b[1] - a[1]); if (best?.[1] > 1) return `The ${best[0]} family`;
  const who = roots.map((i) => str(get(sp.cast, i)?.name) || "No name"); return who.length > 2 ? `${who[0]} and family` : who.join(" and ");
};
const clans = (m, t) => {
  const ids = m.map((c) => c.id), on = new Set(ids), found = families(ids, t), k = kinship(ids, t), kept = list(sp.families);
  const own = kept.map((f) => { const root = f.root && on.has(f.root) ? found.find((x) => x.roots.includes(f.root))?.ids || line(k, [f.root]) : []; return { id: f.id, name: str(f.name).trim() || called(root, root.slice(0, 2)), root: f.root || "", auto: root, kept: true, ids: ids.filter((i) => f["in:" + i] ?? root.includes(i)) }; }).filter((f) => f.ids.length || !ui.map);
  return [...found.filter((x) => !kept.some((f) => x.roots.includes(f.root))).map((x) => ({ id: "~" + x.roots[0], name: called(x.ids, x.roots), root: x.roots[0], auto: x.ids, ids: x.ids })), ...own].sort((a, b) => a.name.localeCompare(b.name));
};
/* the first change turns a family that was found into one that is kept */
const keepFam = (f) => { if (f.kept) return f.id; const id = add(sp.families, { name: f.name, root: f.root }); if (ui.fam === f.id) ui.fam = id; if (ui.kin === f.id) ui.kin = id; return id; };
const newFam = () => ask({ title: "What is the family called?", line: "You can choose who belongs to it in the next step.", input: "", ph: "The Ashmere family", ok: "Next", done: (n) => { const id = add(sp.families, { name: n.trim() || "New family", root: "" }); Object.assign(ui, { fam: id, kin: id, tie: null }); held = false; draw(); } });
const famBox = (l, m) => {
  const f = l.find((x) => x.id === ui.kin); if (!f) return "";
  const shut = () => { ui.kin = ""; held = false; draw(); }, inn = new Set(f.ids);
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><form class="dlg" role="dialog" aria-modal="true" aria-label="Edit family" @submit=${(e) => { e.preventDefault(); shut(); }}><header><h2>Edit family</h2>${ib("x", "Close", shut)}</header>
    <label class="f"><span>Name</span><input class="first" maxlength="80" .value=${live(f.name)} @change=${(e) => put(sp.families, keepFam(f), { name: e.target.value.trim() })} /></label>
    <fieldset class="along"><legend>Who belongs to it</legend>${m.map((c) => html`<label class="tick"><input type="checkbox" .checked=${live(inn.has(c.id))} @change=${(e) => put(sp.families, keepFam(f), { ["in:" + c.id]: e.target.checked })} />${c.name || "No name"}</label>`)}</fieldset>
    ${f.root ? html`<p class="hint">Any children and partners you add later are included automatically.</p>` : ""}
    <div class="row end">${f.kept ? html`<button type="button" class="b quiet bad" @click=${() => { sp.families.delete(f.id); ui.fam = f.root ? "~" + f.root : ""; shut(); }}>${f.root ? "Undo my changes" : "Delete this family"}</button><span class="gap"></span>` : ""}<button class="b main">Done</button></div></form></div>`;
};
const drag = (c, i) => (e) => {
  if (e.button) return;
  const el = e.currentTarget, s = { ...spot(c, i) }, x = e.clientX, y = e.clientY; let moved = false, due = 0, p;
  e.stopPropagation(); el.setPointerCapture(e.pointerId);
  const mv = (v) => { if (fingers) return; const dx = (v.clientX - x) / zoom, dy = (v.clientY - y) / zoom; if (!moved && Math.hypot(dx, dy) < 5) return; moved = true; p = { x: Math.round(s.x + dx), y: Math.round(s.y + dy) }; if (!due) due = requestAnimationFrame(() => { due = 0; put(sp.spots, key(c.id), p); }); };
  const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); if (due) { cancelAnimationFrame(due); due = 0; put(sp.spots, key(c.id), p); } if (!moved) tap(c.id); };
  el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
};
const tap = (id) => {
  const t = ui.tie;
  if (t?.from && t.from !== id) { const tree = !S.web, was = tree && list(sp.ties).find((x) => FAMILY.has(x.type) && ((x.a === t.from && x.b === id) || (x.a === id && x.b === t.from))); ui.tie = was ? { edge: was.id } : { pair: [t.from, id] }; }
  else ui.tie = { sel: id };
  draw();
};
/* dragging the board. In the tree a card may be where the drag starts, because cards have fixed places there */
const move = (e) => {
  if (e.button || e.target.closest(S.web ? ".node,.tag" : ".knot,.bond")) return;
  const el = e.currentTarget, card = e.target.closest(".node"), sx = e.clientX, sy = e.clientY, x = sx - pan.x, y = sy - pan.y; let on = false;
  const mv = (v) => { if (fingers) return; if (!on) { if (Math.hypot(v.clientX - sx, v.clientY - sy) < 6) return; on = true; el.setPointerCapture(e.pointerId); } held = true; pan = { x: v.clientX - x, y: v.clientY - y }; draw(); };
  const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); if (!on && !card && !ui.tie?.from) { ui.tie = null; draw(); } };
  addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
};
/* two fingers zoom around the point between them */
let fingers = null;
const pair = (e, el) => { const [a, b] = e.touches, r = el.getBoundingClientRect(); return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top }; };
const pinch = (e) => {
  if (e.touches.length !== 2) { if (e.type !== "touchmove" && !e.touches.length) fingers = null; return; }
  const p = pair(e, e.currentTarget);
  if (e.type === "touchstart") { fingers = { ...p, zoom, wx: (p.x - pan.x) / zoom, wy: (p.y - pan.y) / zoom }; return; }
  if (!fingers) return;
  held = true; zoom = Math.min(1.6, Math.max(0.2, (fingers.zoom * p.d) / fingers.d)); pan = { x: p.x - fingers.wx * zoom, y: p.y - fingers.wy * zoom }; draw();
};
/* larger and smaller around the middle of what is visible */
const scale = (k, at) => { const b = document.querySelector(".board")?.getBoundingClientRect(), x = at ? at.x - b.left : (b?.width || 0) / 2, y = at ? at.y - b.top : (b?.height || 0) / 2, z = Math.min(1.6, Math.max(0.2, zoom * k)); pan = { x: x - ((x - pan.x) * z) / zoom, y: y - ((y - pan.y) * z) / zoom }; zoom = z; held = true; draw(); };
/* everything in view, until somebody moves the board themselves */
let held = false, shown = "", size = null, fitted = "", seenSel = "";
const fit = () => {
  const b = document.querySelector(".board"); if (!b || !size) return;
  /* the bar below takes some room when somebody is chosen. The tree stays where it is, only a card that would be covered moves into view */
  const on = ui.tie?.sel && ui.tie.sel !== seenSel && b.querySelector(".node.on"); seenSel = ui.tie?.sel || "";
  if (on && (held || fitted)) { const r = on.getBoundingClientRect(), q = b.getBoundingClientRect(), dx = Math.max(0, q.left + 10 - r.left) - Math.max(0, r.right + 10 - q.right), dy = Math.max(0, q.top + 10 - r.top) - Math.max(0, r.bottom + 10 - q.bottom); if (dx || dy) { pan = { x: pan.x + dx, y: pan.y + dy }; draw(); } }
  if (held) return;
  const k = [b.clientWidth, size.x, size.y, size.w, size.h].join(); if (k === fitted) return; fitted = k;
  const pad = b.clientWidth < 700 ? 14 : 36; zoom = Math.max(b.clientWidth < 700 ? 0.42 : 0.3, Math.min(1.1, (b.clientWidth - 2 * pad) / size.w, (b.clientHeight - 2 * pad) / size.h));
  /* too large for the window: the top of it, from the middle or the left edge */
  const w = size.w * zoom, h = size.h * zoom; pan = { x: Math.max(pad, (b.clientWidth - w) / 2) - size.x * zoom, y: Math.max(pad, Math.min(90, (b.clientHeight - h) / 2)) - size.y * zoom }; draw();
};
addEventListener("resize", () => { fitted = ""; });
let memo = { k: "" };
const drawn = (ids, t) => { const k = JSON.stringify([ids, t.map((x) => [x.id, x.a, x.b, x.type, x.ok])]); if (memo.k !== k) memo = { k, v: { ...layout(ids, t), ids } }; return memo.v; };
export const map = () => {
  if (ui.tree && !sp.given.has(ui.tree)) ui.tree = "";
  const every = members(), tree = !S.web, all = ties(new Set(every.map((c) => c.id))), fams = tree ? clans(every, all.filter((t) => FAMILY.has(t.type))) : [];
  /* the couple a family starts with can get parents of their own: then it is part of theirs */
  let fam = tree ? fams.find((f) => f.id === ui.fam) || (ui.fam[0] === "~" && fams.find((f) => f.ids.includes(ui.fam.slice(1)))) || null : null; if (tree && ui.fam && ui.fam !== (fam?.id || "")) ui.fam = fam?.id || "";
  const m = fam ? every.filter((c) => fam.ids.includes(c.id)) : every, on = new Set(m.map((c) => c.id)), t = all.filter((x) => on.has(x.a) && on.has(x.b) && (!tree || FAMILY.has(x.type)));
  const sel = get(sp.cast, ui.tie?.sel), edge = get(sp.ties, ui.tie?.edge), from = get(sp.cast, ui.tie?.from), name = (id) => get(sp.cast, id)?.name || "No name", type = (e) => TYPES[e.type] || TYPES.other;
  const real = new Map(); for (const l of list(sp.looks)) real.set(l.proj, str(l.title) || get(sp.projects, l.proj)?.title || "Another reality");
  const L = tree ? drawn(m.map((c) => c.id), t) : null, at = tree ? L.at : new Map(m.map((c, i) => [c.id, spot(c, i)])), web = tree ? [] : wires(t, at);
  const now = [tree, ui.tree, ui.map, ui.fam].join("|"); if (shown !== now) { shown = now; held = false; fitted = ""; }
  { const p = [...at.values()], x = Math.min(...p.map((q) => q.x)), y = tree ? 0 : Math.min(...p.map((q) => q.y)); size = p.length ? { x, y, w: Math.max(...p.map((q) => q.x)) + W - x, h: Math.max(...p.map((q) => q.y)) + H - y } : null; requestAnimationFrame(fit); }
  const trees = list(sp.given).filter((x) => x.kind === "tree"), pickFam = (id) => { Object.assign(ui, { fam: id, tie: null }); draw(); };
  const card = (c, i) => { const s = at.get(c.id), k = ui.map ? get(sp.looks, `${c.id}|${ui.map}`) : null, keys = (e) => { const v = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (v) { e.preventDefault(); put(sp.spots, key(c.id), { x: s.x + v[0], y: s.y + v[1] }); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(c.id); } }; return html`<button type="button" class=${"node" + (sel?.id === c.id || from?.id === c.id ? " on" : "") + (tree ? " still" : "")} style=${`left:${s.x}px;top:${s.y}px;width:${W}px;height:${H}px`} @pointerdown=${tree ? null : drag(c, i)} @keydown=${tree ? null : keys} @click=${tree ? () => tap(c.id) : null}>${face(k?.cover || c.cover, c.name, "l", hue(c.id))}<strong>${k?.alias || c.name || "No name"}</strong></button>`; };
  /* friends, rivals and the like: small marks on the corner of the card */
  const bonds = (c) => { const l = all.filter((x) => (x.a === c.id || x.b === c.id) && !LINED.test(x.type)); if (!l.length) return ""; const s = at.get(c.id), n = l.length > 3 ? 2 : l.length, o = (x) => (x.a === c.id ? x.b : x.a);
    return html`<span class="bonds" style=${`left:${s.x + W}px;top:${s.y}px`}>${l.slice(0, n).map((x) => { const w = `${x.a === c.id ? str(x.label) || type(x).name : str(x.label) || type(x).back || type(x).name} ${name(o(x))}`; return html`<button type="button" class="bond" style=${"--c:" + type(x).c} title=${w} aria-label=${`${c.name || "No name"}: ${w}`} @click=${() => { ui.tie = { edge: x.id }; draw(); }}>${icon(type(x).i)}</button>`; })}${l.length > n ? html`<button type="button" class="bond more" aria-label=${`All connections of ${c.name || "No name"}`} @click=${() => { ui.tie = { sel: c.id }; draw(); }}>+${l.length - n}</button>` : ""}</span>`; };
  const board = tree ? html`<svg aria-hidden="true">${L.paths.map((p) => svg`<path transform=${`translate(${p.x} ${p.y})`} d=${p.d} style=${`stroke:${p.c}`} stroke-dasharray=${p.dash ? "7 6" : "none"}></path>`)}</svg>
      ${L.looseY === null ? "" : html`<p class="loose" style=${`top:${L.looseY}px`}>Not connected to a family yet</p>`}${m.map(card)}
      ${L.knots.map((k) => { const e = get(sp.ties, k.id); return html`<button type="button" class=${`knot ${k.type}${edge?.id === k.id ? " on" : ""}`} style=${`left:${k.x}px;top:${k.y}px`} title=${str(e?.label) || type(k).name} aria-label=${e ? `${name(e.a)}: ${str(e.label) || type(k).name} ${name(e.b)}` : ""} @click=${() => { ui.tie = { edge: k.id }; draw(); }}>${icon(type(k).i)}</button>`; })}${m.map(bonds)}`
    : html`<svg aria-hidden="true">${web.map(({ d, k, e }) => svg`<path d=${d} style=${`stroke:${k.c}`} stroke-dasharray=${k.dash ? "7 6" : "none"} class=${edge?.id === e.id ? "on" : ""}></path>`)}</svg>${m.map(card)}
      ${web.map(({ mx, my, k, e, tiny }) => html`<button type="button" class=${tiny ? "tag tiny" : "tag"} title=${str(e.label) || k.name} style=${`left:${mx}px;top:${my}px;--c:${k.c}`} @click=${() => { ui.tie = { edge: e.id }; draw(); }}>${icon(k.i)}<span class=${tiny ? "sr" : ""}>${str(e.label) || k.name}</span>${k.arrow || k.back ? html`<span class="sr"> from ${name(e.a)} to ${name(e.b)}</span>` : ""}</button>`)}`;
  const kinds = new Set(tree ? all.filter((x) => on.has(x.a) || on.has(x.b)).map((x) => x.type) : []), home = sel && tree && !fam ? fams.find((f) => f.ids.includes(sel.id)) : null;
  const mine = sel ? all.filter((x) => (x.a === sel.id || x.b === sel.id)) : [], mates = sel ? [...new Set([...mine.filter((x) => TWO.test(x.type)).map((x) => (x.a === sel.id ? x.b : x.a)), ...all.filter((x) => x.a === sel.id && /parent|adopted/.test(x.type)).flatMap((x) => all.filter((y) => y.b === x.b && y.a !== sel.id && /parent|adopted/.test(y.type)).map((y) => y.a))])] : [];
  return html`<div class="ties"><header class="bar"><h1>Relationships</h1>${seg("What is shown", tree ? "tree" : "map", [["tree", "Family tree"], ["map", "All relationships"]], (v) => { S.web = v === "map"; ui.tie = null; save(); draw(); })}
      ${tree && every.length ? pick("Family", fam?.id || "", [["", "All families"], ...fams.map((f) => [f.id, f.name]), ["+", "New family…"]], (v) => { if (v === "+") { draw(); newFam(); } else pickFam(v); }, { quiet: true }) : ""}${fam ? btn("Edit family", () => { ui.kin = fam.id; draw(); }, { i: "pencil-line", k: "quiet" }) : ""}
      ${real.size || trees.length ? pick("Which reality", ui.tree ? "=" + ui.tree : ui.map || "", [["", "Every reality"], ...[...real].map(([k, n]) => [k, n]), ...trees.map((x) => ["=" + x.id, `${x.t}, from ${str(x.n, "someone")}`])], (v) => { ui.tree = v[0] === "=" ? v.slice(1) : ""; ui.map = v[0] === "=" ? "" : v; ui.fam = ""; ui.tie = null; draw(); }, { quiet: true }) : ""}<span class="gap"></span>
      ${m.length ? html`${isPrivate() ? btn("Share a copy", () => offer("tree", ui.map || "", false, fam), { i: "users-three", k: "quiet" }) : ""}${tree ? "" : btn("Tidy up", arrange, { i: "tree-structure", k: "quiet", tip: "Puts everyone in the order of the family tree" })}` : ""}${every.length ? btn("Character", () => newChar("", ui.tree ? { from: ui.tree } : {}), { i: "plus", k: "quiet" }) : ""}${m.length ? html`${ib("minus", "Smaller", () => scale(0.85))}${ib("plus", "Larger", () => scale(1.18))}${ib("frame-corners", "Show everything", () => { held = false; fitted = ""; draw(); })}` : ""}</header>
    ${m.length ? html`<div class="board" @pointerdown=${move} @touchstart=${pinch} @touchmove=${pinch} @touchend=${pinch} @touchcancel=${pinch} @wheel=${(e) => { e.preventDefault(); if (e.ctrlKey || e.metaKey) scale(e.deltaY < 0 ? 1.08 : 0.93, { x: e.clientX, y: e.clientY }); else { held = true; pan = { x: pan.x - e.deltaX, y: pan.y - e.deltaY }; draw(); } }}><div class="canvas" style=${`transform:translate(${pan.x}px,${pan.y}px) scale(${zoom})`}>${board}</div>
        ${[...kinds].some((k) => k !== "parent" && k !== "sibling") ? html`<ul class="key">${Object.entries(TYPES).filter(([k]) => kinds.has(k) && !/^(parent|adopted)$/.test(k)).map(([k, v]) => html`<li><span class=${LINED.test(k) ? "knot " + k : "bond"} style=${"--c:" + v.c}>${icon(v.i)}</span>${v.as[0]}${v.as[1] ? html` / ${v.as[1].toLowerCase()}` : ""}</li>`)}${kinds.has("adopted") ? html`<li><i></i>Adopted</li>` : ""}</ul>` : ""}</div>`
      : fam ? empty("Nobody is in this family yet", "Choose who belongs to it.", btn("Edit family", () => { ui.kin = fam.id; draw(); }, { k: "main", i: "pencil-line" }), "tree") : empty("No characters yet", ui.map ? "No character appears in this reality. Open a character and add it there." : "Add characters, then connect them as family, partners, rivals and so on.", btn("New character", () => newChar(), { k: "main", i: "plus" }), "tree")}
    ${tree && m.length ? oddBox(L, t, name) : ""}
    ${ui.tie?.pair ? html`<div class="tray roles" role="group" aria-label="Relationship"><p>Who is <strong>${name(ui.tie.pair[1])}</strong> to <strong>${name(ui.tie.pair[0])}</strong>?</p>${btn("Never mind", () => { ui.tie = null; draw(); }, { k: "quiet" })}${GROUPS.map(([g, l]) => html`<section><h3>${g}</h3><div>${l.flatMap((k) => TYPES[k].as.map((n, i) => html`<button type="button" class="role" style=${"--c:" + TYPES[k].c} @click=${() => join(...ui.tie.pair, (i ? "<" : "") + k)}>${icon(TYPES[k].i)}${n}</button>`))}</div></section>`)}</div>` : from ? html`<div class="tray" role="status"><p>Now tap the other person, to connect them with <strong>${from.name || "No name"}</strong>.</p>${btn("Never mind", () => { ui.tie = null; draw(); })}</div>`
      : sel ? html`<div class="tray"><strong>${sel.name || "No name"}</strong>${tree ? html`${btn("Parent", () => kin(sel.id, "parent"), { i: "plus" })}${btn("Partner", () => kin(sel.id, "partner"), { i: "plus" })}${mates.map((x) => btn(`Children with ${name(x)}`, () => { ui.tie = { kids: [sel.id, x] }; draw(); }, { i: "users-three" }))}${btn(mates.length ? "Child alone" : "Child", () => kin(sel.id, "child"), { i: "plus" })}${btn("Sibling", () => kin(sel.id, "sibling"), { i: "plus" })}` : ""}${btn("Connect to someone", () => { ui.tie = { from: sel.id }; draw(); }, { k: tree ? "" : "main", i: "line-segments" })}${home ? btn("Only their family", () => pickFam(home.id), { i: "tree-structure" }) : ""}${btn("Open", () => go("cast", { char: sel.id, look: ui.map ? `${sel.id}|${ui.map}` : "" }), { i: "book-open" })}
          ${mine.length ? html`<div class="kin">${mine.map((x) => html`<button type="button" @click=${() => { ui.tie = { edge: x.id }; draw(); }}>${icon(type(x).i)}${str(x.label) || x.a === sel.id ? str(x.label) || type(x).name : type(x).back || type(x).name} ${name(x.a === sel.id ? x.b : x.a)}</button>`)}</div>` : ""}</div>`
      : edge ? html`<div class="tray form"><span class="bond" style=${"--c:" + type(edge).c}>${icon(type(edge).i)}</span><strong>${name(edge.a)}</strong>${pick("Relationship", edge.type, Object.entries(TYPES).flatMap(([k, v]) => [[k, v.name], ...(v.back ? [["<" + k, v.back]] : [])]), (v) => put(sp.ties, edge.id, v[0] === "<" ? { type: v.slice(1), a: edge.b, b: edge.a, ok: false } : { type: v, ok: false }), { quiet: true })}<strong>${name(edge.b)}</strong>${tree && TWO.test(edge.type) ? btn("Their children", () => { ui.tie = { kids: [edge.a, edge.b] }; draw(); }, { i: "users-three" }) : ""}<input aria-label="In your own words" placeholder="In your own words" maxlength="60" .value=${live(str(edge.label))} @input=${(e) => put(sp.ties, edge.id, { label: e.target.value })} />${real.size ? pick("True in", edge.proj || "", [["", "Every reality"], ...[...real].map(([k, n]) => [k, "Only " + n])], (v) => put(sp.ties, edge.id, { proj: v }), { quiet: true }) : ""}${ib("trash", "Remove this connection", () => { sp.ties.delete(edge.id); ui.tie = null; })}${btn("Done", () => { ui.tie = null; draw(); }, { k: "main" })}</div>`
      : tree && every.length && !t.length ? html`<div class="tray"><p>Tap someone to add their parents, partner or children.</p></div>` : ""}${famBox(fams, every)}${tree ? kidsBox() : ""}</div>`;
};
/* the map: straight lines, with each label where it covers neither a card nor another label */
const wires = (t, at) => {
  const taken = [...at.values()].map((s) => [s.x, s.y, s.x + W, s.y + H]);
  return t.map((e) => {
    const a = at.get(e.a), b = at.get(e.b), k = TYPES[e.type] || TYPES.other, pairs = t.filter((o) => (o.a === e.a && o.b === e.b) || (o.a === e.b && o.b === e.a)), off = (pairs.findIndex((o) => o.id === e.id) - (pairs.length - 1) / 2) * 34 * (e.a < e.b ? 1 : -1);
    const ax = a.x + W / 2, ay = a.y + H / 2, bx = b.x + W / 2, by = b.y + H / 2, l = Math.hypot(bx - ax, by - ay) || 1, cx = (ax + bx) / 2 - ((by - ay) / l) * off * 2, cy = (ay + by) / 2 + ((bx - ax) / l) * off * 2;
    let w = (str(e.label) || k.name).length * 3.9 + 23; const on = (q) => [(1 - q) ** 2 * ax + 2 * q * (1 - q) * cx + q * q * bx, (1 - q) ** 2 * ay + 2 * q * (1 - q) * cy + q * q * by];
    const hit = ([x, y]) => taken.reduce((s, r) => s + Math.max(0, Math.min(x + w, r[2]) - Math.max(x - w, r[0])) * Math.max(0, Math.min(y + 14, r[3]) - Math.max(y - 14, r[1])), 0);
    const find = () => { let best = null; for (const q of [0.5, 0.42, 0.58, 0.35, 0.65, 0.28, 0.72, 0.22, 0.78]) { const p = on(q), h = hit(p); if (!best || h < best.h - 1) best = { p, h }; if (!h) break; } return best; };
    /* no room for the words: only the icon */
    let best = find(); const tiny = best.h > 0; if (tiny) { w = 15; best = find(); }
    const [mx, my] = best.p; taken.push([mx - w, my - 14, mx + w, my + 14]);
    return { d: `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`, mx, my, k, e, tiny };
  });
};
/* somebody new in the family, or somebody who is already in the cast */
const UP = /^(parent|adopted)$/, TWO = /^(married|engaged|partner|ex)$/;
const here = (t) => !ui.map || !t.proj || t.proj === ui.map;
const upOf = (id) => list(sp.ties).filter((t) => t.b === id && UP.test(t.type) && here(t));
/* says who the second person is to the first. Nothing is saved before that, so nobody ends up as their child's child by accident */
const join = (a, b, role) => {
  const turn = role[0] === "<", [x, y] = turn ? [b, a] : [a, b], type = turn ? role.slice(1) : role, id = add(sp.ties, { a: x, b: y, type, label: "", proj: ui.map || "" });
  if (sp.families.has(ui.fam)) put(sp.families, ui.fam, { ["in:" + b]: true });
  if (TWO.test(type) && type !== "ex" && single(a, b).length) ui.tie = { kids: [a, b] }; else ui.tie = S.web || !FAMILY.has(type) ? { edge: id } : { sel: a }; draw(); return id;
};
/* children who have only one of the two so far */
const single = (a, b) => members().filter((c) => { const up = upOf(c.id).map((t) => t.a); return c.id !== a && c.id !== b && up.length === 1 && (up[0] === a || up[0] === b); });
/* all children of a couple in one list. Ticking somebody gives them both parents, and turns a link around that was the wrong way */
const kidsBox = () => {
  const [a, b] = ui.tie?.kids || [], A = get(sp.cast, a), B = get(sp.cast, b); if (!A || !B) return "";
  const n = (c) => c.name || "No name", shut = () => { ui.tie = { sel: a }; draw(); }, both = (c) => { const up = new Set(upOf(c.id).map((t) => t.a)); return up.has(a) && up.has(b); }, rank = (c) => { const up = new Set(upOf(c.id).map((t) => t.a)); return -(up.has(a) + up.has(b)); };
  const l = members().filter((c) => c.id !== a && c.id !== b).sort((x, y) => rank(x) - rank(y));
  const done = (e) => { e.preventDefault(); const on = new Set([...e.target.querySelectorAll("[name=k]:checked")].map((x) => x.value)); sp.doc.transact(() => {
    for (const c of l) { const was = both(c), now = on.has(c.id); if (was === now) continue; if (!now) { upOf(c.id).filter((t) => t.a === a || t.a === b).forEach((t) => sp.ties.delete(t.id)); continue; }
      for (const p of [a, b]) { const back = upOf(p).filter((t) => t.a === c.id); if (upOf(c.id).some((t) => t.a === p)) back.forEach((t) => sp.ties.delete(t.id)); else if (back.length) { put(sp.ties, back[0].id, { a: p, b: c.id }); back.slice(1).forEach((t) => sp.ties.delete(t.id)); } else add(sp.ties, { a: p, b: c.id, type: "parent", label: "", proj: ui.map || "" }); }
      if (sp.families.has(ui.fam)) put(sp.families, ui.fam, { ["in:" + c.id]: true }); }
  }); shut(); };
  const said = (c) => { const up = new Set(upOf(c.id).map((t) => t.a)); return up.has(a) !== up.has(b) ? `so far only ${n(up.has(a) ? A : B)}'s` : ""; };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><form class="dlg" role="dialog" aria-modal="true" aria-label="Their children" @submit=${done}><header><h2>Children of ${n(A)} and ${n(B)}</h2>${ib("x", "Close", shut)}</header>
    ${l.length ? html`<fieldset class="along"><legend>Tick everyone who is a child of both</legend>${l.map((c) => html`<label class="tick"><input type="checkbox" name="k" value=${c.id} ?checked=${both(c)} /><span>${n(c)}${said(c) ? html` <small>${said(c)}</small>` : ""}</span></label>`)}</fieldset>` : html`<p>There is nobody else yet.</p>`}
    <div class="row end"><button type="button" class="b quiet" @click=${() => { ui.tie = { sel: a }; kin(a, "child", b); }}>${icon("plus")}Someone new</button><span class="gap"></span><button type="button" class="b quiet" @click=${shut}>Cancel</button><button class="b main">Save</button></div></form></div>`;
};
/* a link that can't be right is named, with the way out next to it */
const oddBox = (L, t, name) => {
  const o = L.odd[0]; if (!o) return "";
  const k = kinship(L.ids, t.map((x) => (x.id === o.id ? { ...x, a: x.b, b: x.a } : x))), turns = !k.odd.some((x) => x.id === o.id), dup = t.some((x) => x.a === o.b && x.b === o.a && UP.test(x.type)), mates = !o.loop && t.find((x) => TWO.test(x.type) && (x.a === o.b || x.b === o.b) && (x.a !== o.a && x.b !== o.a)), p = mates ? name(mates.a === o.b ? mates.b : mates.a) : "";
  const fix = () => { if (dup) sp.ties.delete(o.id); else put(sp.ties, o.id, { a: o.b, b: o.a }); ui.tie = null; };
  return html`<div class="tray odd" role="status"><p><strong>${name(o.a)}</strong> is saved as a parent of <strong>${name(o.b)}</strong>. ${turns ? "That looks the wrong way round" + (p ? `, because ${name(o.b)} and ${p} are a couple` : "") + "." : "This doesn't fit with the rest of the tree, so it isn't shown."}</p>${turns ? btn(`Make ${name(o.a)} the child`, fix, { k: "main", i: "arrows-clockwise" }) : ""}${btn("Remove it", () => { sp.ties.delete(o.id); ui.tie = null; })}${o.loop ? "" : btn("It's right", () => put(sp.ties, o.id, { ok: true }))}</div>`;
};
const kin = (id, what, other = "") => {
  const near = new Set([id, other, ...list(sp.ties).filter((t) => FAMILY.has(t.type) && (t.a === id || t.b === id)).map((t) => (t.a === id ? t.b : t.a))]), who = get(sp.cast, id)?.name || "No name", rest = members().filter((c) => !near.has(c.id));
  ask({ title: { parent: `Who is a parent of ${who}?`, partner: `Who is ${who} together with?`, child: other ? `Who is the child of ${who} and ${get(sp.cast, other)?.name || "No name"}?` : `Who is ${who}'s child?`, sibling: `Who is ${who}'s sibling?` }[what], ...(rest.length ? { choose: [["", "Someone new, with this name:"], ...rest.map((c) => [c.id, c.name || "No name"])] } : {}), input: "", ph: "Their name", ok: "Add them", done: (n, c) => sp.doc.transact(() => {
    const k = c || add(sp.cast, { name: n.trim() || "No name", ...(ui.tree ? { from: ui.tree } : {}) }), tie = (a, type, b) => { if (!list(sp.ties).some((t) => t.a === a && t.b === b && t.type === type)) add(sp.ties, { a, b, type, label: "", proj: ui.map || "" }); };
    if (!c && ui.map) put(sp.looks, `${k}|${ui.map}`, { char: k, proj: ui.map, title: ui.map[0] === "~" ? list(sp.looks).find((l) => l.proj === ui.map)?.title || "" : "", order: Date.now() });
    if (what === "parent") tie(k, "parent", id); if (what === "partner") tie(id, "partner", k); if (what === "child") { tie(id, "parent", k); if (other) tie(other, "parent", k); }
    if (what === "sibling") { const up = list(sp.ties).filter((t) => t.b === id && /parent|adopted/.test(t.type) && (!ui.map || !t.proj || t.proj === ui.map)); if (up.length) up.forEach((t) => tie(t.a, t.type, k)); else tie(id, "sibling", k); }
    /* a family that was put together by hand takes them in as well */
    if (sp.families.has(ui.fam)) put(sp.families, ui.fam, { ["in:" + k]: true });
    ui.tie = what === "partner" && single(id, k).length ? { kids: [id, k] } : { sel: k };
  }) });
};
