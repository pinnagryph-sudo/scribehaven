/* How a character changes over the story: who they are at the start and at the end, and what each section does to them. */
import { html, btn, face, pick, empty, seg } from "../ui.js";
import { sp, ui, draw, go, get, put, list, hue, str, okColor } from "../store.js";
import { phone } from "../phone.js";
import { ids, story, arcOf, stepOf, setArc } from "../plot.js";

const MOOD = [["-2", "Very bad"], ["-1", "Bad"], ["0", "Mixed"], ["1", "Good"], ["2", "Very good"]];
const line = (label, val, ph, fn) => html`<label class="f"><span>${label}</span><y-grow .set=${[val, ph, label, fn]}></y-grow></label>`;
/* a field that grows with its text */
class Grow extends HTMLElement {
  set set([v, ph, label, fn]) { const a = (this.a ||= this.appendChild(document.createElement("textarea"))); a.rows = 1; a.maxLength = 600; a.placeholder = ph; a.setAttribute("aria-label", label); a.oninput = () => fn(a.value); if (a.value !== v) a.value = v; }
}
customElements.define("y-grow", Grow);
/* how things go for them, as a line from the first section to the last */
const curve = (l, char) => {
  const pts = l.map((p, i) => ({ p, i, m: stepOf(char.id, p.id).mood })).filter((x) => /^-?[0-2]$/.test(x.m)); if (pts.length < 2) return "";
  const w = Math.max(phone() ? 330 : 680, l.length * 84), fit = Math.min(26, Math.floor((w - 74) / Math.max(1, l.length - 1) / 7.2)), X = (i) => 37 + (i * (w - 74)) / Math.max(1, l.length - 1), Y = (m) => 74 - m * 27, c = `color-mix(in srgb,${okColor(hue(char.id))} 78%,var(--ink))`;
  let d = `M${X(pts[0].i)} ${Y(+pts[0].m)}`; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], h = (X(a.i) + X(b.i)) / 2; d += `C${h} ${Y(+a.m)} ${h} ${Y(+b.m)} ${X(b.i)} ${Y(+b.m)}`; }
  const pic = document.createElementNS("http://www.w3.org/2000/svg", "svg"); pic.setAttribute("viewBox", `0 0 ${w} 172`); pic.setAttribute("width", w); pic.setAttribute("height", 172); pic.setAttribute("aria-hidden", "true");
  const el = (n, o, t) => { const e = document.createElementNS("http://www.w3.org/2000/svg", n); for (const k in o) e.setAttribute(k, o[k]); if (t) e.textContent = t; pic.append(e); return e; };
  el("line", { x1: 0, x2: w, y1: 74, y2: 74, class: "zero" }); el("path", { d, style: "fill:none;stroke:" + c, "stroke-width": 4, "stroke-linecap": "round" });
  for (const x of pts) { el("circle", { cx: X(x.i), cy: Y(+x.m), r: 7, style: "fill:" + c }); const n = str(x.p.title) || "Untitled", t = el("text", { x: X(x.i), y: 160, "text-anchor": "middle" }, n.length > fit ? n.slice(0, fit - 1).trimEnd() + "…" : n); t.append(Object.assign(document.createElementNS("http://www.w3.org/2000/svg", "title"), { textContent: n })); }
  return html`<div class="curve" role="img" aria-label=${"How things go for them: " + pts.map((x) => `${str(x.p.title) || "Untitled"}, ${MOOD.find(([v]) => v === x.m)[1].toLowerCase()}`).join("; ")}>${pic}</div>`;
};
export const arcs = (proj, open) => {
  const cast = list(sp.cast), all = story(proj); if (!cast.length) return empty("No characters yet", "Add a character first. Then you can plan how the story changes them.", btn("Go to Characters", () => go("cast", { char: "", look: "" }), { i: "users-three" }), "cast");
  const inIt = (c) => all.filter((p) => p.pov === c.id || ids(p.who).includes(c.id)), busy = [...cast].sort((a, b) => inIt(b).length - inIt(a).length), c = get(sp.cast, ui.arc) || busy[0], l = inIt(c), a = arcOf(c.id, proj), whole = (k) => (v) => setArc(c.id, "proj", proj, { [k]: v });
  const known = [["Wants", c.wants], ["Fears", c.fears], ["Flaw", c.flaw], ["Secret", c.secret]].filter(([, v]) => str(v).trim());
  return html`<div class="arc"><header>${face(c.cover, c.name, "", hue(c.id))}${pick("Character", c.id, cast.map((x) => [x.id, x.name || "No name"]), (v) => { ui.arc = v; draw(); })}${btn("Open their page", () => go("cast", { char: c.id, look: "" }), { k: "quiet", i: "user" })}</header>
    ${known.length ? html`<dl class="known-as">${known.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : ""}
    <div class="three">${line("At the start", str(a.from), "Who are they when the story begins, and what do they wrongly believe?", whole("from"))}${line("What changes them", str(a.turn), "What forces them to see things differently?", whole("turn"))}${line("At the end", str(a.to), "Who have they become, for better or worse?", whole("to"))}</div>
    ${curve(l, c)}
    ${l.length ? html`<ol class="arc-steps">${l.map((p) => { const s = stepOf(c.id, p.id), set = (k) => (v) => setArc(c.id, "page", p.id, { [k]: v }); return html`<li><header><button type="button" class="link" @click=${() => open(p.id)}>${str(p.title) || "Untitled"}</button>${p.pov === c.id ? html`<small>Their point of view</small>` : ""}</header>
      <div class="f"><span>How things go for them</span>${seg(`How things go for them in ${str(p.title) || "Untitled"}`, str(s.mood), MOOD, (v) => set("mood")(v === s.mood ? "" : v))}</div>
      <div class="two-f">${line("What changes for them", str(s.change), "For example: they lie to someone they love for the first time.", set("change"))}${line("What they know now", str(s.knows), "For example: the letter was never sent.", set("knows"))}</div></li>`; })}</ol>`
      : html`<p>${c.name || "This character"} isn't on any card yet. Open a card on the board and add them, and that section will show up here.</p>`}</div>`;
};
