/* Where the others are in the text: a marker beside the line they are on, and one at the edge while that line is out of sight. A tap goes there. */
import { people } from "./sync.js";
import { ui } from "./store.js";

const FRESH = 4000, seen = new Map();
let seek = null, frame = 0, again = 0, fade = 0;
const near = (a, b) => Math.abs(a - b) < 2;
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
export const goTo = (pid) => { seek = { pid, until: Date.now() + 4000 }; place(); };
/* to the end of the text or back to its start. When the newest words are still arriving, it stays at the end until someone scrolls or types */
let foot = null;
export const toEnd = (ms = 1200) => { foot = { until: Date.now() + ms, page: ui.page }; place(); };
setInterval(() => { if (!foot) return; if (Date.now() > foot.until || ui.page !== foot.page || ui.view !== "write") return void (foot = null); place(); }, 150);
for (const k of ["wheel", "touchmove", "keydown", "pointerdown"]) addEventListener(k, () => { foot = null; }, { capture: true, passive: true });
/* to a certain mark in the text. It may take a moment until the text is there */
export const toMark = (q, ms = 5000) => { const end = Date.now() + ms, go = () => { const e = document.querySelector("#paper .ink " + q), box = document.querySelector("#paper"); if (e) { foot = null; const r = e.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollTo({ top: box.scrollTop + r.top - b.top - b.height * 0.3, behavior: calm() ? "auto" : "smooth" }); } else if (Date.now() < end) setTimeout(go, 120); }; go(); };
export const toStart = () => { foot = null; document.querySelector("#paper")?.scrollTo({ top: 0 }); };
export const place = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); clearTimeout(again); again = setTimeout(paint, 90); };
const make = (p) => {
  const b = document.createElement("button"), i = document.createElement("i"), n = document.createElement("span");
  b.type = "button"; b.className = "spot"; b.dataset.pid = p.pid; b.append(i, n); b.onmousedown = (e) => e.preventDefault(); b.onclick = () => goTo(p.pid);
  return b;
};
function paint() {
  const lay = document.querySelector("#spots"), box = document.querySelector("#paper"); if (!lay || !box) return void seen.clear();
  const b = box.getBoundingClientRect(), s = lay.getBoundingClientRect(), sheet = box.querySelector(".sheet").getBoundingClientRect(), who = new Map(people().map((p) => [String(p.id), p])), now = Date.now(), here = new Set(), taken = []; let next = Infinity;
  const last = box.querySelector(".ending") || box.querySelector(".ink"), under = last ? last.getBoundingClientRect().bottom - b.bottom : 0;
  if (foot && box.querySelector(".ink") && Math.abs(under + 16) > 2) box.scrollTop += under + 16;
  lay.querySelector(".ends").classList.toggle("up", box.scrollTop > box.clientHeight * 0.7); lay.querySelector(".ends").classList.toggle("down", under > box.clientHeight * 0.5);
  const [ups, downs] = lay.children;
  for (const c of box.querySelectorAll(".caret")) {
    const p = who.get(c.dataset.id); if (!p || here.has(p.pid)) continue; here.add(p.pid);
    const r = c.getBoundingClientRect(), y = r.top + r.height / 2, x = r.left - b.left, deep = y - b.top + box.scrollTop, was = seen.get(p.pid);
    const at = was && near(was.x, x) && near(was.deep, deep) ? was.at : now; seen.set(p.pid, { x, deep, at });
    const fresh = now - at < FRESH; if (fresh) next = Math.min(next, at + FRESH - now); c.classList.toggle("fresh", fresh);
    if (seek?.pid === p.pid) { seek = null; box.scrollTo({ top: deep - b.height * 0.4, behavior: calm() ? "auto" : "smooth" }); }
    const side = y < b.top + 8 ? "up" : y > b.bottom - 8 ? "down" : "in", home = side === "up" ? ups : side === "down" ? downs : lay;
    const e = lay.querySelector(`[data-pid="${CSS.escape(p.pid)}"]`) || make(p); if (e.parentNode !== home) home.append(e);
    e.className = `spot ${side}${fresh ? " fresh" : ""}`; e.style.setProperty("--c", p.color); e.firstChild.textContent = side === "up" ? "↑" : side === "down" ? "↓" : (p.nick[0] || "?").toUpperCase(); e.lastChild.textContent = p.nick;
    e.title = e.ariaLabel = side === "in" ? `${p.nick} is here` : `Go to ${p.nick}, further ${side}`;
    let top = y - s.top - 13; if (side === "in") { while (taken.some((t) => Math.abs(t - top) < 27)) top += 27; taken.push(top); }
    e.style.top = side === "in" ? top + "px" : ""; e.style.right = side === "in" ? Math.max(0, s.right - Math.min(sheet.right, b.right)) + "px" : "";
  }
  for (const e of lay.querySelectorAll(".spot")) if (!here.has(e.dataset.pid)) { e.remove(); seen.delete(e.dataset.pid); }
  ups.style.top = b.top - s.top + 8 + "px"; downs.style.bottom = s.bottom - b.bottom + 8 + "px"; lay.querySelector(".ends").style.bottom = s.bottom - b.bottom + 14 + "px";
  if (seek && now > seek.until) seek = null;
  clearTimeout(fade); if (next < Infinity) fade = setTimeout(place, next + 20);
}
document.addEventListener("scroll", (e) => { if (e.target.id === "paper") place(); }, { capture: true, passive: true });
