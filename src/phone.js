/* What only matters on phones: the keyboard, the back button and putting the app on the home screen. */
import { S, ui, draw } from "./store.js";
export const phone = () => innerWidth < 900 || innerHeight < 480;

/* While the keyboard is up, only the page and its tools stay. Android makes the window smaller; an iPhone only makes the visible part smaller. */
const vv = window.visualViewport, tall = {};
const typing = () => document.activeElement?.matches?.("input:not([type=range],[type=checkbox],[type=radio],[type=color]),textarea,[contenteditable=true]");
const fit = () => {
  const h = Math.round(vv ? vv.height * vv.scale : innerHeight), w = innerWidth; tall[w] = Math.max(tall[w] || 0, h, innerHeight);
  const up = phone() && matchMedia("(pointer:coarse)").matches && !!typing() && tall[w] - h > 130, was = document.documentElement.classList.contains("keys");
  document.documentElement.classList.toggle("keys", up);
  document.documentElement.style.setProperty("--vh", up && innerHeight - h > 60 ? h + "px" : "100dvh");
  if (up && scrollY) scrollTo(0, 0);
  if (up && !was) setTimeout(show, 60);
};
const show = () => {
  const a = document.activeElement; if (!a) return;
  if (!a.classList.contains("ink")) return a.scrollIntoView({ block: "nearest" });
  const s = getSelection(), box = document.querySelector("#paper"); if (!s.rangeCount || !box) return;
  const r = s.getRangeAt(0).getBoundingClientRect(), b = box.getBoundingClientRect();
  if (r.height && (r.bottom > b.bottom - 24 || r.top < b.top)) box.scrollTop += r.bottom - b.bottom + b.height * 0.4;
};
/* the tools for the text stand at the bottom on a phone, right above the keyboard. What opens from them opens upwards */
export const perch = () => { const t = ui.pop && phone() && document.querySelector(".tools"); if (t) document.documentElement.style.setProperty("--perch", Math.max(0, innerHeight - t.getBoundingClientRect().top) + "px"); };
vv?.addEventListener("resize", () => { fit(); perch(); }); addEventListener("resize", () => { fit(); requestAnimationFrame(perch); }); document.addEventListener("focusin", () => setTimeout(fit, 50)); document.addEventListener("focusout", () => setTimeout(fit, 50));

/* The back button closes what is open, then goes back to the desk, and only then leaves the app. */
export const LAYERS = ["dlg", "swap", "bin", "tone", "bar", "line", "card", "outlines", "moment", "remark", "tip", "addTo", "chosen", "load", "join", "give", "shot", "search", "pics", "old", "lay", "exp", "read", "edit", "cover", "invite", "pop", "pulled", "msg", "reply", "kin", "ytkey", "found", "queue", "tie", "sheet", "drawer", "more", "hunt", "check", "styling", "charEdit"];
const open = () => LAYERS.filter((x) => ui[x] && (x !== "check" || (S.sideTab === "check" && ui.view === "write" && phone())) && (x !== "tie" || ui.view === "ties") && (!/^(msg|reply)$/.test(x) || S.sideTab === "chat") && (x !== "found" || ui.view === "watch") && (x !== "queue" || (ui.view === "watch" && phone() && innerHeight > innerWidth)) && (!/^(hunt|styling)$/.test(x) || ui.view === "write") && (x !== "styling" || phone()) && (x !== "charEdit" || (ui.view === "cast" && ui.charEdit === ui.char)));
export const shutOne = () => { const k = open()[0]; if (k === "hunt") import("./views/hunt.js").then((m) => m.shutHunt()); if (k === "check") import("./views/check.js").then((m) => m.shutCheck()); if (k) ui[k] = ["hunt", "addTo", "chosen", "dlg", "load", "join", "give", "tie", "exp", "search", "pics"].includes(k) ? null : ""; return !!k; };
const inside = () => (ui.view === "cast" && ui.char ? "char" : ui.view === "world" && ui.world ? "world" : "");
const depth = () => open().length + (inside() ? 1 : 0) + (ui.view !== "desk" ? 1 : 0);
let skip = false;
export const track = () => {
  if (skip) return;
  const d = depth(); let n = history.state?.n || 0;
  if (d < n) { skip = true; history.go(d - n); } else while (n < d) history.pushState({ n: ++n }, "");
};
addEventListener("popstate", (e) => {
  if (skip) { skip = false; return track(); }
  const n = e.state?.n || 0; let guard = 20;
  while (depth() > n && guard--) { if (shutOne()) continue; const i = inside(); if (i) { ui[i] = ""; ui.look = ""; } else ui.view = "desk"; }
  draw();
});

/* installing */
let offer = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e; draw(); });
addEventListener("appinstalled", () => { offer = null; draw(); });
export const installed = () => matchMedia("(display-mode:standalone)").matches || navigator.standalone === true;
export const canInstall = () => !!offer;
/* on the website, on a phone, and not yet on the home screen */
export const couldInstall = () => phone() && !installed() && location.protocol === "https:" && import.meta.env.MODE !== "single";
export const howTo = () => (apple ? "In Safari, tap Share and then “Add to Home Screen”. The installed app starts out empty, so make a backup in Settings first, then open that backup in the installed app." : "Open your browser's menu (the three dots) and tap “Install app” or “Add to Home screen”. If you use Chrome, your stories will already be there.");
export const install = async () => { const o = offer; offer = null; await o?.prompt(); draw(); };
export const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
