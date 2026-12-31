/* The video in a window of its own. The player there is steered from here through a channel, with the same commands as a player inside the page. */
import { uid } from "./store.js";
import { app } from "./mailbox.js";

const id = uid(), ch = "BroadcastChannel" in window ? new BroadcastChannel("haven-video-" + id) : null;
let win = null, bye = () => {}, there = false, cur = null, first = 0;
export const canPop = () => !!ch && /^http/.test(location.protocol) && matchMedia("(pointer:fine)").matches && innerWidth > 600;
const URL0 = () => new URL("./pop.html", location.href.replace(/#.*/, "")).href + "#" + id;
/* a window that stays on top where the browser has one, otherwise an ordinary one. In the Windows app it stays on top as well */
export async function openOut(closed) {
  bye = closed; there = false; clearInterval(first);
  const w = 640, h = 372;
  if (!app && window.documentPictureInPicture) try {
    win = await documentPictureInPicture.requestWindow({ width: w, height: h });
    const f = win.document.createElement("iframe"), s = win.document.createElement("style");
    s.textContent = "html,body{margin:0;height:100%;background:#111;overflow:hidden}iframe{display:block;width:100%;height:100%;border:0}"; f.src = URL0(); f.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture"; f.title = "Video";
    win.document.title = "Video"; win.document.head.append(s); win.document.body.append(f);
  } catch { win = null; }
  if (!win) win = window.open(URL0(), "haven-video", `popup,width=${w},height=${h}`);
  if (!win) return false;
  const mine = win; first = setInterval(() => { if (win !== mine) return clearInterval(first); if (mine.closed) gone(); }, 500);
  return true;
}
const gone = () => { if (!win) return; clearInterval(first); win = null; there = false; bye(); };
export const closeOut = () => { const w = win; win = null; there = false; clearInterval(first); ch?.postMessage({ k: "close" }); try { w?.close(); } catch {} };
export const toFront = () => { try { win?.focus(); } catch {} };
addEventListener("pagehide", () => ch?.postMessage({ k: "close" }));

export class FarPlayer {
  constructor(_, o) { this.o = o; this.n = uid(); this.s = { pos: +o.playerVars.start || 0, len: 0, state: -1, at: Date.now(), rate: 1, rates: [1], title: "" }; cur = this; if (there) this.load(); }
  load() { this.say("load", { src: this.o.videoId, start: this.o.playerVars.start, vol: this.v }); }
  say(k, o) { if (cur === this && win) ch.postMessage({ k, n: this.n, ...o }); }
  getCurrentTime() { const s = this.s; return s.state === 1 ? s.pos + Math.min(3, Math.max(0, (Date.now() - s.at) / 1000)) * s.rate : s.pos; }
  /* what the window really said last, without guessing on from there */
  said() { return this.s.pos; }
  getDuration() { return this.s.len; }
  getPlayerState() { return this.s.state; }
  getPlaybackRate() { return this.s.rate; }
  getAvailablePlaybackRates() { return this.s.rates; }
  getVideoData() { return { title: this.s.title }; }
  playVideo() { this.say("play"); }
  pauseVideo() { this.say("pause"); }
  seekTo(v) { this.s = { ...this.s, pos: v, at: Date.now() }; this.say("seek", { v }); }
  setVolume(v) { this.v = v; this.say("vol", { v }); }
  setPlaybackRate(v) { this.s = { ...this.s, rate: v }; this.say("rate", { v }); }
  destroy() { this.say("stop"); if (cur === this) cur = null; }
}
if (ch) ch.onmessage = ({ data: d }) => {
  if (!win) { if (d.k === "here") ch.postMessage({ k: "close" }); return; }
  if (d.k === "here") { there = true; cur?.load(); return; }
  if (d.k === "bye") return gone();
  if (!cur || d.n !== cur.n) return;
  if (d.s) cur.s = d.s;
  const e = cur.o.events;
  if (d.k === "ready") e.onReady({ target: cur });
  if (d.k === "state") e.onStateChange({ data: d.v });
  if (d.k === "error") e.onError({ data: d.v });
};
