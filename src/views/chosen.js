/* What can be done with the words somebody has chosen in the text: right click on a computer, press and hold on a phone. */
import { html, icon, btn, ib, face, pick } from "../ui.js";
import { S, sp, ui, save, draw, list, get, put, add, str, text, toast, hue } from "../store.js";
import { ed, knownAs, learnNames, repaint, cmd } from "../editor.js";
import { phone } from "../phone.js";
import { openHunt } from "./hunt.js";
import { startRemark, startEdit } from "./talk.js";

const FIELDS = [["nicks", "Another name for them"], ["notes", "Notes"], ["look", "Looks"], ["personality", "Personality"], ["voice", "Voice"], ["wants", "Wants"], ["fears", "Fears"], ["secret", "Secret"], ["flaw", "Flaw"], ["quirk", "Habit"], ["role", "Role"]];
const words = () => { if (!ed || ed.state.selection.empty) return ""; const { from, to } = ed.state.selection; return ed.state.doc.textBetween(from, to, "\n", " ").trim(); };
/* “Harua's,” -> Harua */
export const nameIn = (t) => { const n = t.replace(/^[^\p{L}\p{N}]+/u, "").replace(/[^\p{L}\p{N}.]+$/u, "").replace(/['’]s$/i, "").trim(); return n && n.length <= 60 && !/\n/.test(t) && n.split(/\s+/).length <= 5 ? n : ""; };
const touch = () => matchMedia("(pointer:coarse)").matches;
const open = (o) => { ui.chosen = o; ui.pop = ""; draw(); }, shut = () => { if (ui.chosen) { ui.chosen = null; draw(); } };
const short = (t) => (t.length > 24 ? t.slice(0, 22) + "…" : t);

/* only words that were chosen before the click count. Without them the menu of the browser comes, with its spelling suggestions */
let before = "";
addEventListener("pointerdown", (e) => { if (!e.target.closest?.(".chosen")) shut(); if (e.button === 2) before = e.target.closest?.(".ink") ? words() : ""; }, true);
document.addEventListener("contextmenu", (e) => {
  if (!e.target.closest?.(".ink") || e.shiftKey) return;
  const t = words(), by = e.pointerType === "touch" || (!e.pointerType && touch());
  if (by) return void setTimeout(hold, 350);
  if (!t || t !== before || ![...getSelection().getRangeAt(0).getClientRects()].some((r) => e.clientX >= r.left - 3 && e.clientX <= r.right + 3 && e.clientY >= r.top - 3 && e.clientY <= r.bottom + 3)) return;
  e.preventDefault(); open({ t, x: e.clientX, y: e.clientY });
});
/* on a phone it comes under the words, because the phone puts its own menu above them */
const hold = () => { const t = words(), s = getSelection(); if (!t || t.length > 3000 || !s.rangeCount || s.isCollapsed) return; const r = s.getRangeAt(0).getBoundingClientRect(), h = window.visualViewport?.height || innerHeight; open({ t, touch: true, x: r.left + r.width / 2, y: Math.min(r.bottom + 34, h - 64) }); };
let wait = 0;
document.addEventListener("selectionchange", () => { if (!touch() || document.activeElement?.closest?.(".chosen,.dlg")) return; clearTimeout(wait); if (ui.chosen?.touch && getSelection().isCollapsed) shut(); wait = setTimeout(() => { if (ui.view === "write" && getSelection().anchorNode?.parentElement?.closest(".ink")) hold(); }, 450); });
document.addEventListener("scroll", (e) => { if (e.target.id === "paper") shut(); }, { capture: true, passive: true });

const show = (id, kind = "cast") => { S.sideTab = "cast"; ui.peek = { kind, id }; if (phone()) ui.sheet = true; else S.side = true; save(); };
const create = (name, more) => { const id = add(sp.cast, { name, ...more }); if (learnNames()) repaint(); if (!phone()) show(id); toast(`${name} is in your characters now.`); };
const paste = async () => { try { const t = await navigator.clipboard.readText(); if (t) cmd((c) => c.insertContent(t.split(/\n+/).length > 1 ? t.split(/\n+/).map((x) => ({ type: "paragraph", content: x ? [{ type: "text", text: x }] : [] })) : { type: "text", text: t })); } catch { toast("Press Ctrl+V to paste."); } };
export const chosenMenu = () => {
  const c = ui.chosen; if (!c) return "";
  const n = nameIn(c.t), k = n && knownAs(n), who = k?.kind === "cast" && get(sp.cast, k.id), house = k?.kind === "house" && k.id.replace("~", ""), go = (f) => () => { ui.chosen = null; f(); draw(); };
  const item = (i, label, f) => html`<button type="button" role="menuitem" @mousedown=${(e) => e.preventDefault()} @click=${go(f)}>${icon(i)}<span>${label}</span></button>`;
  const mine = html`${who ? item("user", `Show ${short(str(who.name) || n)}`, () => show(who.id)) : house ? html`${item("users-three", c.touch ? `All ${short(house)}` : `Show everyone ${k.id[0] === "~" ? "called" : "named"} ${short(house)}`, () => show(k.id, "house"))}${c.touch ? "" : item("user-plus", `New character “${short(n)}”`, () => create(n, k.id[0] === "~" ? {} : { first: "", last: n }))}` : n && !k ? item("user-plus", c.touch ? "New character" : `New character “${short(n)}”`, () => create(n)) : ""}${list(sp.cast).length ? item("users-three", c.touch ? "Add to…" : "Add to a character…", () => { ui.addTo = { t: c.t, n, key: n && !k ? "nicks" : "notes", id: who?.id || "", q: "" }; }) : ""}`;
  if (c.touch) return html`<div class="chosen touch" role="menu" aria-label="Chosen words" style=${`top:${c.y}px;left:${Math.max(190, Math.min(innerWidth - 190, c.x))}px`}>${item("chat-text", "Comment", startRemark)}${item("pencil-simple", "Suggest", startEdit)}${mine}</div>`;
  return html`<div class="chosen" role="menu" aria-label="Chosen words" style=${`left:${Math.min(c.x, innerWidth - 290)}px;top:${Math.min(c.y, innerHeight - 270)}px`}>${item("chat-text", "Comment", startRemark)}${item("pencil-simple", "Suggest a change", startEdit)}${mine}<hr />
    ${item("copy", "Copy", () => document.execCommand("copy"))}${item("eraser", "Cut", () => document.execCommand("cut"))}${item("note-pencil", "Paste", paste)}${n ? item("magnifying-glass", `Find “${short(n)}”`, () => openHunt(n)) : ""}</div>`;
};
export const addBox = () => {
  const a = ui.addTo; if (!a) return "";
  const end = () => { ui.addTo = null; draw(); }, all = list(sp.cast), l = all.filter((c) => !a.q || `${c.name} ${c.nicks}`.toLowerCase().includes(a.q.toLowerCase())), at = l.some((c) => c.id === a.id) ? a.id : l[0]?.id, value = a.key === "nicks" ? a.n || a.t : a.t;
  const done = (e) => {
    e.preventDefault(); const c = get(sp.cast, at); if (!c) return;
    if (a.key === "notes") { const t = text(c.id, "notes"); t.insert(t.length, (t.length ? "\n" : "") + a.t); }
    else if (a.key === "nicks") { const was = str(c.nicks).split(",").map((x) => x.trim()).filter(Boolean); if (![str(c.name), ...was].some((x) => x.toLowerCase() === value.toLowerCase())) put(sp.cast, c.id, { nicks: [...was, value.replace(/,/g, " ")].join(", ") }); }
    else put(sp.cast, c.id, { [a.key]: [str(c[a.key]), a.t.replace(/\s*\n\s*/g, " ")].filter(Boolean).join(". ").slice(0, 600) });
    if (learnNames()) repaint();
    ui.addTo = null; toast(a.key === "nicks" ? `“${short(value)}” is now another name for ${c.name || "them"}.` : `Added to ${c.name || "the character"}.`);
  };
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && end()}><form class="dlg" role="dialog" aria-modal="true" aria-label="Add to a character" @submit=${done}><header><h2>Add to a character</h2>${ib("x", "Close", end)}</header><p class="cite">“${value.length > 160 ? value.slice(0, 158) + "…" : value}”</p>
    ${pick("Save it as", a.key, FIELDS.filter(([k]) => k !== "nicks" || a.n), (v) => { a.key = v; draw(); })}
    ${all.length > 7 ? html`<input type="search" aria-label="Search characters" placeholder="Search characters" .value=${a.q} @input=${(e) => { a.q = e.target.value; draw(); }} />` : ""}
    <div class="whom">${l.map((c) => html`<label class="line sm"><input type="radio" name="c" .checked=${c.id === at} @change=${() => { a.id = c.id; draw(); }} />${face(c.cover, c.name, "", hue(c.id))}<span><strong>${c.name || "No name"}</strong><small>${str(c.nicks) || str(c.role)}</small></span></label>`)}</div>${l.length ? "" : html`<p>No matches.</p>`}
    <div class="row end">${btn("Cancel", end, { k: "quiet" })}<button class="b main" ?disabled=${!at}>Add</button></div></form></div>`;
};
