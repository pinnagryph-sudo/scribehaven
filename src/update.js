/* Newer versions of the app. They come from the website: a browser only has to load the page again, the Windows app fetches the changed files first. */
import { S, sp, ui, save, draw, toast } from "./store.js";
import { aware, onAware } from "./sync.js";
import { P } from "./music.js";
import { own } from "./self.js";

const haven = window.haven?.check ? window.haven : own, web = import.meta.env.PROD && import.meta.env.MODE !== "single" && /^http/.test(location.protocol) && !window.haven?.app;
export const BUILD = __BUILD__;
/* state: "" nothing known yet, "busy" looking, "same" up to date, "new" there is one, "get" fetching, "ready" one click away, "bad" couldn't look */
export const U = { state: "", why: "", version: "", got: 0, shell: "", at: 0 };
export const can = !!haven || web;
export const auto = () => S.auto !== false;
export const setAuto = (v) => { S.auto = v; save(); draw(); if (v) check(true); };
const WHY = { login: "The website is asking for a login, so the app can't check for updates. You can keep using it as usual.", none: "The app couldn't find any update information on the website. You can keep using it as usual.", offline: "The app can't reach the website. Check your connection and try again.", damaged: "The update didn't download properly. Please try again.", nowhere: "This browser won't let the app save the update. Open Scribehaven from the website instead, where it updates by itself.", disk: "The update couldn't be saved. Check that there's enough free space on this computer." };
const set = (o) => { Object.assign(U, o); draw(); };
const found = async () => {
  if (haven) return haven.check();
  let r; try { r = await fetch("./version.json", { cache: "no-cache", signal: AbortSignal.timeout(20000) }); } catch { return { why: "offline" }; }
  if (r.status === 401 || r.status === 403) return { why: "login" };
  let v; try { if (!r.ok) throw 0; v = await r.json(); } catch { return { why: "none" }; }
  return { version: v.version, newer: v.at > BUILD.at };
};
/* what the card in the app shows. "Later" holds until the next version, the button at the top stays */
const what = () => U.shell || U.version;
export const offered = () => !!(can && S.later !== what() && (U.shell || U.state === "ready" || U.state === "new" || (U.asked && (U.state === "get" || U.state === "bad"))));
export const later = () => { S.later = what(); U.asked = false; save(); draw(); };
export const installer = () => { haven.installer(); later(); };
/* a notification of the computer or phone, when the app is not in view. A click on it updates */
let told = "", note = null;
const shout = async (v) => {
  if (told === v || S.later === v || !("Notification" in window) || Notification.permission !== "granted") return;
  if (haven ? !(await haven.hidden().catch(() => false)) && document.hasFocus() : !document.hidden) return;
  told = v; const t = `Version ${v} is here`, o = { body: U.shell ? "Click to download the new installer." : "Click to update. This won't affect your stories.", tag: "update", icon: "./icon-192.png" };
  try {
    if (haven) { note = new Notification(t, o); note.onclick = () => { haven.show?.(); focus(); U.shell ? installer() : update(); }; }
    else (await navigator.serviceWorker.ready).showNotification(t, { ...o, data: { update: true } });
  } catch (e) { console.warn(e); }
};
const hush = () => { note?.close(); note = null; navigator.serviceWorker?.getRegistration?.().then((r) => r?.getNotifications?.({ tag: "update" })).then((l) => l?.forEach((n) => n.close())).catch(() => {}); };
navigator.serviceWorker?.addEventListener?.("message", (e) => { if (e.data === "update") update(); });
let going = null;
export const check = (quiet) => (going ||= (async () => {
  if (!can || U.state === "ready" || U.state === "get") return;
  if (!quiet) set({ state: "busy" });
  const r = await found().catch(() => ({ why: "offline" }));
  U.at = Date.now();
  /* being offline is nothing to report unasked, but a website that will never let updates through is */
  if (r.why) return quiet && r.why === "offline" ? undefined : set({ state: "bad", why: WHY[r.why] || WHY.offline });
  U.shell = r.shell || "";
  if (U.shell) shout(U.shell);
  if (!r.newer) return set({ state: "same", why: "" });
  set({ state: haven ? "new" : "ready", version: r.version, why: "" });
  if (haven && auto() && !(await fetchIt())) return;
  shout(r.version);
})().finally(() => { going = null; }));
const fetchIt = async () => { set({ state: "get", got: 0 }); const r = await haven.get().catch(() => ({ why: "damaged" })); set(r?.why ? { state: "bad", why: WHY[r.why] || WHY.damaged } : { state: "ready" }); return !r?.why; };
/* loads the new version. Everything written is already saved on the device; the last keystrokes get a moment to land there */
const swap = async () => { save(); hush(); document.activeElement?.blur?.(); await new Promise((r) => setTimeout(r, 600)); if (haven) return haven.swap(); const w = await navigator.serviceWorker?.getRegistration?.().catch(() => null); w?.update?.().catch(() => {}); location.reload(); };
let swapping = false;
export const update = async () => { if (swapping) return; U.asked = true; if (U.state === "new" || (U.state === "bad" && U.version && haven)) { if (!(await fetchIt())) return; } if (U.state !== "ready") return check(); swapping = true; await swap(); swapping = false; };
haven?.onGot?.((n) => { if (U.state === "get" && n !== U.got) set({ got: n }); });

/* by itself: looks after opening, when someone comes back to the app, every quarter of an hour, and as soon as the other person has a newer one. The change to the new version waits until nobody is using the app */
let touched = Date.now();
for (const k of ["keydown", "pointerdown", "input", "wheel", "touchstart"]) addEventListener(k, () => { touched = Date.now(); }, { capture: true, passive: true });
const free = async () => Date.now() - touched > (window.HAVEN_IDLE || 120000) && !P.t && !ui.dlg && !(sp?.now.get("sprint")?.end > Date.now()) && (haven ? await haven.hidden() : document.hidden);
export const begin = () => {
  /* after an update, a word about it */
  if (S.build !== BUILD.version) { if (S.nick) setTimeout(() => toast(`You're now using version ${BUILD.version}.`), 900); S.newsFrom ||= S.nick && S.build || ""; S.build = BUILD.version; save(); }
  if (!can) return;
  const back = () => { if (!document.hidden && Date.now() - U.at > 180000) check(true); };
  addEventListener("focus", back); addEventListener("online", back); document.addEventListener("visibilitychange", back);
  let ahead = 0; onAware(() => { let m = 0; aware?.getStates().forEach((s) => { const n = s.me?.build; if (Number.isFinite(n) && n > m) m = n; }); if (m > BUILD.at && m !== ahead) { ahead = m; check(true); } });
  setTimeout(() => check(true), window.HAVEN_IDLE ? 200 : 5000);
  setInterval(async () => {
    if (Date.now() - U.at > (document.hidden ? 30 : 15) * 60000) check(true);
    /* one try for each version, so a website that lags behind can't make the app load again and again */
    if (auto() && U.state === "ready" && !swapping && sessionStorage.getItem("haven-swap") !== U.version && (await free())) { sessionStorage.setItem("haven-swap", U.version); update(); }
  }, window.HAVEN_IDLE ? 300 : 30000);
};
export const alive = () => haven?.alive();
