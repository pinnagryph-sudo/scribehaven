/* Where the video is on the screen: floating at any size, or filling the Watch page. It is only ever moved with styles, because putting it somewhere else in the page would start the video again. */
import { S, ui, save, draw } from "./store.js";
import { phone } from "./phone.js";

const box = document.querySelector("#video-box"), bar = document.querySelector("#video-move"), grip = document.querySelector("#video-grip"), BAR = 38;
const key = () => (phone() ? "vsmall" : "vbox"), clamp = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
const widest = () => Math.max(200, Math.min(innerWidth - 16, ((innerHeight - 16 - BAR) * 16) / 9));
const spot = () => {
  const v = S[key()] || {}, w = clamp(v.w || (phone() ? 240 : 340), 200, widest()), h = (w * 9) / 16 + BAR, side = document.body.classList.contains("with-side");
  return { w, x: clamp(v.x ?? innerWidth - w - (phone() ? 8 : 20), 0, innerWidth - w), y: clamp(v.y ?? innerHeight - h - (phone() ? 172 : side ? 190 : 84), 0, innerHeight - h) };
};
export const fit = () => {
  const slot = document.querySelector("#screen");
  box.classList.toggle("big", !!slot);
  if (slot) {
    const r = slot.getBoundingClientRect(), w = Math.min(r.width, (r.height * 16) / 9), h = (w * 9) / 16;
    return Object.assign(box.style, { width: w + "px", height: h + "px", left: r.left + (r.width - w) / 2 + "px", top: r.top + (r.height - h) / 2 + "px" });
  }
  const s = spot();
  Object.assign(box.style, { width: s.w + "px", height: (s.w * 9) / 16 + BAR + "px", left: s.x + "px", top: s.y + "px" });
};
const set = (o) => { S[key()] = { ...spot(), ...o }; S[key()] = spot(); save(); fit(); };
const pull = (el, f) => { el.addEventListener("pointerdown", (e) => {
  if (e.button) return; e.preventDefault(); el.focus({ preventScroll: true }); const s = spot(), x = e.clientX, y = e.clientY; el.setPointerCapture(e.pointerId); box.classList.add("held");
  const mv = (v) => set(f(s, v.clientX - x, v.clientY - y)), up = () => { box.classList.remove("held"); el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
  el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
}); };
/* it can't grow past the edge it is pulled to */
const wide = (s, d) => ({ w: clamp(s.w + d, 200, Math.min(innerWidth - s.x, ((innerHeight - s.y - BAR) * 16) / 9)) });
pull(bar, (s, dx, dy) => ({ x: s.x + dx, y: s.y + dy }));
pull(grip, (s, dx, dy) => wide(s, Math.abs(dx) > Math.abs(dy) ? dx : (dy * 16) / 9));
const keys = (f) => (e) => { const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); set(f(spot(), ...d)); } };
bar.addEventListener("keydown", keys((s, x, y) => ({ x: s.x + x, y: s.y + y }))); grip.addEventListener("keydown", keys((s, x, y) => wide(s, x + y)));
addEventListener("resize", () => { fit(); requestAnimationFrame(fit); });
const eye = new ResizeObserver(fit); let watched = null;
/* after every drawing: the Watch page may have come or gone, or changed its size */
export const settle = () => { const s = document.querySelector("#screen"); if (s !== watched) { if (watched) eye.unobserve(watched); watched = s; if (s) eye.observe(s); } fit(); };
