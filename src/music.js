/* Mood music. It lives outside the pages, so it goes on while you move around the app. Alone, or in step with everyone who is listening. */
import { S, save, sp, get, list, put, add, uid, draw, toast, later } from "./store.js";
import { aware, onAware, offset, people } from "./sync.js";
import { ready, addFiles, progress } from "./media.js";
import { place, PLACES } from "./sounds.js";
import { FarPlayer, openOut, closeOut } from "./out.js";

export const P = { t: null, on: false, live: false, err: "", busy: false, at: 0, out: false, rate: 1 };
/* how fast it plays. The shared clock runs at the same speed, so everybody stays in step at any of them */
export const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const okRate = (r) => (Number.isFinite(r) && r >= 0.25 && r <= 2 ? r : 1), stamp = (pos, r = P.rate) => Date.now() - (pos * 1000) / r, due = (n = Date.now()) => ((n - P.at) / 1000) * P.rate;
let drive = null, rev = 0, by = 0, run = 0;

export const ytId = (u) => /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/.exec(u)?.[1] || (/^[\w-]{11}$/.test(u) ? u : "");
export const shared = () => list(sp?.tracks);
export const places = () => Object.keys(PLACES).map((n) => ({ id: "p:" + n, kind: "place", title: n }));
export const addLink = (u, together) => {
  const id = ytId(u.trim());
  if (!id) return toast(/list=/.test(u) ? "That's a link to a whole playlist. Open one video in it and copy that link." : "That doesn't look like a YouTube link. Copy it from YouTube's Share button.");
  addVideo(id, "YouTube video", together);
  return true;
};
export const addVideo = (src, title, together) => {
  const t = { kind: "yt", src, title, mood: "" };
  if (together) add(sp.tracks, { ...t, by: S.nick });
  else { S.mine.push({ ...t, id: uid() }); save(); }
  draw();
};
export const addSounds = async (files, together) => {
  for (const f of files) {
    if (!/^audio\//.test(f.type)) { toast(`${f.name} isn't a sound file.`); continue; }
    /* the file belongs to this space. Its entry is only announced to the others when it goes on the shared shelf */
    const [m] = await addFiles([f], { owner: "music" });
    if (!m) continue;
    const t = { kind: "file", src: m, title: f.name.replace(/\.\w+$/, ""), mood: "", space: sp.code };
    if (together) add(sp.tracks, { ...t, by: S.nick }); else { S.mine.push({ ...t, id: uid() }); save(); }
  }
  draw();
};

/* ---- the three things that can play ---- */
let api = null;
const youtube = () => (api ||= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT);
  window.onYouTubeIframeAPIReady = () => ok(window.YT);
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  s.onerror = () => { api = null; no(Error("YouTube can't be reached. Check the connection and try again.")); };
  document.head.append(s);
}));
const WHY = { 2: "That link doesn't go to a video.", 5: "This video can't be played here.", 100: "This video is gone or private.", 101: "The owner of this video only allows it on YouTube.", 150: "The owner of this video only allows it on YouTube.", 153: "YouTube videos only play on the website, not in a downloaded copy of the app." };
async function makeYt(t, pos, mine, host) {
  const Player = P.out ? FarPlayer : (await youtube()).Player;
  if (mine !== run) return null;
  const box = document.querySelector("#video"), el = document.createElement("div");
  box.replaceChildren(el);
  document.body.classList.toggle("video", !P.out);
  return new Promise((ok) => {
    let started = false;
    const p = new Player(el, {
      videoId: t.src, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com",
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: Math.floor(pos), origin: location.origin },
      events: {
        onReady: () => {
          p.setVolume(S.mvol * 100); if (P.rate !== 1) p.setPlaybackRate?.(P.rate);
          if (P.on) p.playVideo(); else p.pauseVideo();
          const n = p.getVideoData?.().title;
          if (n && t.title === "YouTube video") rename(t, n);
          ok({ pos: () => p.getCurrentTime?.() || 0, len: () => p.getDuration?.() || 0, play: () => p.playVideo(), pause: () => p.pauseVideo(), seek: (s) => p.seekTo(s, true), vol: (v) => p.setVolume(v * 100), state: () => p.getPlayerState?.() ?? 1, rate: (r) => p.setPlaybackRate?.(r), pace: () => p.getPlaybackRate?.(), rates: () => p.getAvailablePlaybackRates?.() || [1], stop() { try { p.destroy(); } catch {} document.body.classList.remove("video"); box.replaceChildren(); } });
          setTimeout(() => { if (mine === run && P.on && !started) { P.err = P.out ? "Click the video in its window once to start it." : "Tap the video once to start it."; draw(); } }, 3500);
        },
        onStateChange: ({ data }) => {
          if (mine !== run) return;
          if (data === 1) { held = false; if (landing) { const l = Math.min(2.5, (Date.now() - landing) / 1000); lead = lead ? (lead + l) / 2 : l; landing = 0; } }
          if (data === 1 && !started && P.on) {
            /* a video needs a moment to load. Whoever started it sets the clock when it really plays, everybody else catches up with that clock */
            const at = p.getCurrentTime(), want = due();
            quiet = Date.now() + 1500; if (P.rate !== 1) { ordered = Date.now(); p.setPlaybackRate?.(P.rate); }
            if (host) { P.at = stamp(at); from = null; share(true, P.t, at); }
            else if (P.live && Math.abs(at - want) > 0.35) { drive ? hop(want) : p.seekTo(want + lead * P.rate, true); }
          }
          if (data === 1) { started = true; P.err = ""; if (!P.on) tapped(true, p.getCurrentTime()); }
          /* a phone pauses the video when you leave the app. That is not somebody pressing pause */
          if (data === 2 && P.on && p.getCurrentTime() < p.getDuration() - 1) setTimeout(() => { if (mine !== run || !P.on || p.getPlayerState?.() === 1) return; if (document.hidden && !P.out) held = true; else tapped(false, p.getCurrentTime()); }, 250);
          if (data === 0) ended();
          draw();
        },
        onError: ({ data }) => { if (mine === run) { P.err = WHY[data] || "This video can't be played."; draw(); } },
      },
    });
  });
}
async function makeFile(t, pos, mine) {
  P.busy = true; draw();
  const b = await ready(t.src);
  if (mine !== run) return null;
  P.busy = false;
  const a = new Audio(URL.createObjectURL(b));
  a.volume = S.mvol; a.currentTime = pos; a.playbackRate = P.rate;
  a.onended = () => mine === run && ended();
  a.onerror = () => { P.err = "This browser can't play this kind of file."; draw(); };
  const go = () => a.play().catch((e) => { if (e.name === "NotAllowedError") { P.err = "Press play once to hear it."; draw(); } });
  if (P.on) go();
  return { pos: () => a.currentTime, len: () => a.duration || 0, play: go, pause: () => a.pause(), seek: (s) => (a.currentTime = s), vol: (v) => (a.volume = v), state: () => (a.paused ? 2 : a.readyState < 3 ? 3 : 1), rate: (r) => (a.playbackRate = r), pace: () => a.playbackRate, rates: () => RATES, stop() { a.pause(); URL.revokeObjectURL(a.src); } };
}
function makePlace(t) {
  let p = P.on ? place(t.title) : null;
  p?.vol(S.mvol);
  return { pos: () => 0, len: () => 0, play() { p ||= place(t.title); p.vol(S.mvol); }, pause() { p?.stop(); p = null; }, seek() {}, vol: (v) => p?.vol(v), stop() { p?.stop(); } };
}
const rename = (t, n) => { if (get(sp.tracks, t.id)) put(sp.tracks, t.id, { title: n }); const m = S.mine.find((x) => x.id === t.id); if (m) { m.title = n; save(); } if (P.t?.id === t.id) P.t = { ...P.t, title: n }; draw(); };

/* somebody pressed something inside the video itself */
let quiet = 0, held = false;
const tapped = (on, pos) => { if (Date.now() < quiet) return; from = null; P.on = on; P.at = stamp(pos); share(on, P.t, pos); calm(); draw(); };
const here = () => drive?.pos() ?? 0;
async function start(t, pos, on, host, rate = P.t?.id === t.id ? P.rate : 1) {
  const mine = ++run;
  drive?.stop(); drive = null; held = false; if (host) from = null; calm(); landing = 0;
  Object.assign(P, { t, on, rate, err: "", at: stamp(pos, rate) });
  if (P.out && t.kind !== "yt") { P.out = false; closeOut(); }
  quiet = Date.now() + 2500;
  draw();
  try {
    const d = t.kind === "yt" ? await makeYt(t, pos, mine, host) : t.kind === "file" ? await makeFile(t, pos, mine) : makePlace(t);
    if (mine !== run) return d?.stop();
    drive = d;
    if (d && on !== P.on) P.on ? d.play() : d.pause();
    if (t.kind === "file" && P.on) d.seek(Math.max(0, due()));
  } catch (e) { P.err = e.message; }
  draw();
}

/* ---- what the buttons do ---- */
export async function play(t, pos = 0) {
  if (P.live && !shared().some((x) => x.id === t.id) && t.kind !== "place") { t = shelve(t) || t; }
  await Promise.all([start(t, pos, true, true), share(true, t, pos)]);
}
export const toggle = () => {
  if (!P.t) return;
  const pos = here();
  P.on = !P.on; P.err = ""; quiet = Date.now() + 1500;
  P.at = stamp(pos); from = null; calm();
  if (drive) P.on ? drive.play() : drive.pause(); else if (P.on) start(P.t, pos, true);
  share(P.on, P.t, pos); draw();
};
export const seek = (s) => { from = null; calm(); drive?.seek(s); quiet = Date.now() + 1500; P.at = stamp(s); share(P.on, P.t, s); draw(); };
/* slower or faster, for everyone who is watching along */
export const speed = (r, pos = spot()) => { r = okRate(r); if (!P.t || r === P.rate) return; calm(); P.rate = r; P.at = stamp(pos); from = null; P.gap = null; quiet = Math.max(quiet, Date.now() + 800); ordered = Date.now(); drive?.rate?.(r); share(P.on, P.t, pos); draw(); };
export const volume = (v) => { S.mvol = v; drive?.vol(v); save(); };
/* to a window of its own and back. The video goes on where it was, for everyone who is watching along */
/* together, the shared clock says where the video is. The player only knows it roughly */
const spot = () => (P.live && P.on ? Math.max(0, due()) : here());
const carry = (out) => { if (!P.t) return; const pos = spot(); P.out = out; start(P.t, pos, P.on); };
export const popOut = async () => { if (P.out || P.t?.kind !== "yt") return; if (await openOut(() => carry(false))) carry(true); else toast("The browser blocked the window. Allow pop-ups for this page, then try again."); };
export const popIn = () => { if (!P.out) return; const go = spot(); drive?.stop(); drive = null; closeOut(); P.out = false; if (P.t) start(P.t, go, P.on); };
export const quit = () => { if (P.out) { P.out = false; drive?.stop(); drive = null; closeOut(); } run++; drive?.stop(); drive = null; Object.assign(P, { t: null, on: false, live: false, err: "", busy: false, rate: 1 }); aware?.setLocalStateField("listen", null); draw(); };
const shelf = () => (P.t?.kind === "place" ? places() : P.live || get(sp?.tracks, P.t?.id) ? shared() : S.mine).filter((t) => playable(t));
export const playable = (t) => t.kind !== "file" || !t.space || t.space === sp?.code;
export const step = (d) => { const l = shelf(), i = l.findIndex((x) => x.id === P.t?.id); if (l.length) play(l[(i + d + l.length) % l.length]); };
const ended = () => { if (P.live && by !== aware?.clientID && aware?.getStates().has(by)) return; if (S.once) { P.on = false; share(false, P.t, 0); draw(); } else if (shelf().length < 2) { quiet = Date.now() + 1500; seek(0); drive?.play(); } else step(1); };
export const shelve = (t) => { if (!playable(t) || get(sp.tracks, t.id)) return; add(sp.tracks, { kind: t.kind, src: t.src, title: t.title, mood: t.mood, by: S.nick }, t.id); S.mine = S.mine.filter((x) => x.id !== t.id); save(); draw(); return { ...t }; };
export const unshelve = (t) => { S.mine.push({ id: t.id, kind: t.kind, src: t.src, title: t.title, mood: t.mood || "", ...(t.kind === "file" ? { space: sp.code } : {}) }); sp.tracks.delete(t.id); save(); draw(); };

/* ---- listening together ---- */
function share(on = P.on, t = P.t, pos = here()) {
  if (!P.live || !aware || !t) return;
  rev++; by = aware.clientID;
  aware.setLocalStateField("listen", { rev, by, on, at: stamp(pos), pos, r: P.rate, t: { id: t.id, kind: t.kind, src: t.src || "", title: t.title } });
}
export const listeners = () => people().filter((p) => p.listen);
export const together = () => {
  P.live = !P.live;
  if (!P.live) { aware?.setLocalStateField("listen", null); return draw(); }
  if (listeners().length) { rev = 0; follow(); } else if (P.t) { if (P.t.kind !== "place") shelve(P.t); rev = 0; share(); }
  draw();
};
const okTrack = (t) => t && typeof t.id === "string" && typeof t.title === "string" && (t.kind === "yt" ? /^[\w-]{11}$/.test(t.src) : t.kind === "file" ? typeof t.src === "string" : t.kind === "place" && t.title in PLACES);
function follow() {
  if (!P.live || !aware) return;
  let best = null;
  for (const p of listeners()) { const l = p.listen; if (okTrack(l.t) && Number.isFinite(l.at) && (l.rev > (best?.rev ?? rev) || (l.rev === (best?.rev ?? rev) && l.by > (best?.by ?? by)))) best = { ...l, tag: p.tag }; }
  if (!best) return;
  rev = best.rev; by = best.by;
  const r = okRate(best.r), at = best.at - offset(best.tag), pos = Math.max(0, best.on ? ((Date.now() - at) / 1000) * r : Number.isFinite(best.pos) ? best.pos : 0);
  from = { at: best.at, tag: best.tag }; calm();
  aware.setLocalStateField("listen", { rev, by, on: best.on, at, pos, r, t: best.t });
  if (P.t?.id !== best.t.id || P.t.src !== best.t.src) return start({ ...best.t }, pos, best.on, false, r);
  quiet = Date.now() + 1500; if (P.rate !== r) { P.rate = r; ordered = Date.now(); drive?.rate?.(r); }
  P.on = best.on; P.at = at;
  if (best.on) { if (drive && Math.abs(drive.pos() - pos) > 0.6) hop(pos); drive?.play(); } else { drive?.pause(); if (drive && Math.abs(drive.pos() - pos) > 0.3) drive.seek(pos); }
  draw();
}
onAware(() => follow());

/* ---- staying in step ----
   Four times a second everybody compares their player with the shared clock. A small gap is closed by playing a little faster or
   slower for a moment, a large one by jumping. A jump takes a moment to load, and how long that is gets learned (lead), so the next one lands right. */
let from = null, seen = [], last = null, lead = 0, landing = 0, hopped = 0, bent = 0, bend = 0, ordered = 0, odd = 0;
/* back to normal speed. The last position is kept, so somebody dragging the bar at that very moment is still noticed */
const even = () => { seen = []; if (bent) { bent = 0; ordered = Date.now(); drive?.rate?.(P.rate); } };
const calm = () => { last = null; even(); };
const hop = (s) => { const yt = P.t.kind === "yt"; quiet = Date.now() + 1500; hopped = Date.now(); if (yt) landing = hopped; calm(); drive.seek(Math.max(0, s + (yt ? lead * P.rate : 0))); };
P.gap = null;
setInterval(() => {
  if (!drive || !P.t || !P.on || P.t.kind === "place") { P.gap = null; seen = []; last = null; return; }
  const n = Date.now(), pos = drive.pos(), s = drive.state();
  /* what we know about the other clock gets better over time */
  if (from && P.live) { const o = offset(from.tag, null); if (o !== null) P.at = from.at - o; }
  if (s !== 1) {
    /* the last position is kept while the video loads, so a drag of the bar is still noticed when it goes on */
    even();
    if (s === 2 && (!document.hidden || P.out) && n > quiet + 500 && pos > 0) { if (held) { held = false; hop(P.live ? due(n) : pos); drive.play(); } else if (P.t.kind === "yt" && pos < drive.len() - 1) tapped(false, pos); }
    return;
  }
  /* somebody chose another speed in the video's own menu: it isn't what was asked for here, and it stays that way */
  const r = drive.pace?.(); odd = r && r !== P.rate && !(bent && r === bend) && n > quiet && n - ordered > 900 ? odd + 1 : 0;
  if (odd > 1) { odd = 0; return speed(r, pos); }
  /* the position moved in a way that playing doesn't: somebody dragged the bar inside the video */
  if (last && P.t.kind === "yt" && n > quiet) { const d = pos - last.pos; if (d - ((n - last.n) / 1000) * P.rate * 1.3 > 1.2 || d < -1.2) return tapped(true, pos); }
  last = { n, pos };
  if (!P.live) return;
  if (bent) { if (n > bent) even(); return; }
  /* a player reports its position in steps, never ahead of itself: the furthest report of the last second is the true one */
  seen.push({ n, d: pos - (n / 1000) * P.rate }); while (seen.length > 2 && n - seen[1].n > 900) seen.shift();
  if (n - seen[0].n < 700 || n < quiet) return;
  const want = due(n), len = drive.len(), gap = Math.max(...seen.map((x) => x.d)) + (n / 1000) * P.rate - want, size = Math.abs(gap);
  const was = P.gap !== null && Math.abs(P.gap) < 0.3; P.gap = gap; if (was !== size < 0.3) draw();
  if (want < 0 || (len && want > len - 2) || size < 0.15) return;
  const rate = drive.rates().filter((r) => (gap < 0 ? r > P.rate && r <= P.rate * 1.5 : r < P.rate && r >= P.rate * 0.5)).sort((x, y) => (size > 0.6 ? -1 : 1) * (Math.abs(x - P.rate) - Math.abs(y - P.rate)))[0];
  if (size < 1.5 && rate) { even(); bent = n + (size / Math.abs(rate - P.rate)) * 1000; bend = rate; ordered = n; drive.rate(rate); }
  else if (n - hopped > 4000) hop(want);
}, 250);
/* back in the app: catch up at once */
document.addEventListener("visibilitychange", () => { if (!document.hidden && P.on && drive && (held || P.live) && P.t.kind !== "place") { const s = drive.state(); if (s === 2 || held) { held = false; if (P.live) hop(due()); drive.play(); } } });
setInterval(() => { if (P.t && P.on && P.t.kind !== "place") clock.forEach((f) => f(here(), drive?.len() || 0)); }, 500);
export const clock = new Set();
export const now = () => [here(), drive?.len() || 0, P.busy ? progress(P.t?.src) : 0];
export const leaveSpace = () => { if (P.live || P.t?.kind === "file") quit(); };
