/* The page inside the video window. It only plays what the app tells it to. */
const ch = new BroadcastChannel("haven-video-" + location.hash.slice(1)), box = document.querySelector("#v"), note = (t) => { document.querySelector("#t").textContent = t; };
let p = null, n = "", up = false, rate = 1;
const snap = () => { try { return { pos: p.getCurrentTime() || 0, len: p.getDuration() || 0, state: p.getPlayerState?.() ?? -1, at: Date.now(), rate: p.getPlaybackRate?.() || rate, rates: p.getAvailablePlaybackRates?.() || [1], title: p.getVideoData?.().title || "" }; } catch { return null; } };
const say = (k, o = {}) => { const s = up ? snap() : null; ch.postMessage({ k, n, ...(s ? { s } : {}), ...o }); };
const api = new Promise((ok) => { if (window.YT?.Player) return ok(); window.onYouTubeIframeAPIReady = ok; const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = () => note("YouTube can't be reached. Check the connection, then close this window and try again."); document.head.append(s); });
async function load(d) {
  n = d.n; up = false; rate = 1; note("Loading the video…");
  await api; if (n !== d.n) return;
  try { p?.destroy(); } catch {}
  const el = document.createElement("div"); box.replaceChildren(el);
  const mine = d.n;
  p = new YT.Player(el, { videoId: d.src, width: "100%", height: "100%", host: "https://www.youtube-nocookie.com", playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: d.start, origin: location.origin }, events: {
    onReady: () => { if (n !== mine) return; up = true; note(""); say("ready"); },
    onStateChange: ({ data }) => n === mine && say("state", { v: data }), onError: ({ data }) => n === mine && say("error", { v: data }),
  } });
}
ch.onmessage = ({ data: d }) => {
  if (d.k === "close") { try { window.close(); } catch {} return note("You can close this window."); }
  if (d.k === "load") return load(d);
  if (d.n !== n || !p) return;
  if (d.k === "stop") { up = false; n = ""; try { p.destroy(); } catch {} p = null; box.replaceChildren(); return note("Nothing is playing."); }
  if (!up) return;
  if (d.k === "play") p.playVideo(); if (d.k === "pause") p.pauseVideo(); if (d.k === "seek") p.seekTo(d.v, true); if (d.k === "vol") p.setVolume(d.v); if (d.k === "rate") { rate = d.v; p.setPlaybackRate?.(d.v); }
  if (d.k !== "vol") say("tick");
};
setInterval(() => up && say("tick"), 200);
addEventListener("pagehide", () => ch.postMessage({ k: "bye" }));
ch.postMessage({ k: "here" });
