/* Searching YouTube. Google only answers with a key, which is free and belongs to somebody's Google account. It is never part of the app itself:
   it's kept on this device, and in a shared space also in the space, so one key is enough for everyone who writes there. */
import { S, sp, ui, info, save, draw } from "./store.js";

const API = "https://www.googleapis.com/youtube/v3/", known = new Map();
export const F = { q: "", l: [], busy: false, err: "", fix: false };
export const key = () => (info()?.open && sp.meta.get("yt")) || S.yt || "";
const keep = (k) => { S.yt = k; save(); if (info()?.open) k ? sp.meta.set("yt", k) : sp.meta.delete("yt"); };
export const dropKey = () => { keep(""); known.clear(); ui.found = false; draw(); };

const WHY = [
  [/^API_KEY_INVALID|^keyInvalid|^badRequest/, "YouTube doesn't recognize this key. Check that you copied all of it.", true],
  [/SERVICE_DISABLED|accessNotConfigured/, "YouTube search isn't turned on for this key yet. Do step 1, wait a few minutes and try again.", true],
  [/BLOCKED|ipRefererBlocked/, "This key isn't allowed to search YouTube from here. In Google Cloud, set its application restrictions to None and its API restrictions to YouTube Data API v3.", true],
  [/quota|RATE_LIMIT|rateLimit|dailyLimit/i, "You've used up today's searches. YouTube allows about 100 a day and starts over at midnight Pacific time. You can still paste links.", false],
];
const call = async (what, p, k) => {
  let r; try { r = await fetch(`${API}${what}?${new URLSearchParams({ ...p, key: k })}`, { referrerPolicy: "origin" }); } catch { throw Object.assign(Error("YouTube can't be reached. Check your connection and try again."), { fix: false }); }
  const j = await r.json().catch(() => ({})); if (r.ok) return j;
  const e = j.error || {}, all = [...(e.details || []).map((x) => x.reason), ...(e.errors || []).map((x) => x.reason)].filter(Boolean), hit = WHY.find(([m]) => all.some((x) => m.test(x)));
  throw Object.assign(Error(hit?.[1] || (r.status === 429 ? WHY[3][1] : "YouTube couldn't search just now. Try again in a moment.")), { fix: !!hit?.[2] });
};
/* titles come with &amp; and the like in them */
const clear = (t) => new DOMParser().parseFromString(String(t || ""), "text/html").documentElement.textContent.slice(0, 200);
const long = (d) => { const m = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d || ""); if (!m) return ""; const h = +(m[1] || 0) * 24 + +(m[2] || 0), n = +(m[3] || 0), s = String(+(m[4] || 0)).padStart(2, "0"); return h + n + +s ? (h ? `${h}:${String(n).padStart(2, "0")}:${s}` : `${n}:${s}`) : ""; };

let turn = 0;
export async function search(q) {
  q = q.trim(); if (!q) return; if (!key()) { ui.ytkey = q; F.err = ""; return draw(); }
  const mine = ++turn; Object.assign(F, { q, l: known.get(q.toLowerCase()) || [], err: "", fix: false, busy: !known.has(q.toLowerCase()) }); ui.found = true; draw();
  if (!F.busy) return;
  try {
    const k = key(), j = await call("search", { part: "snippet", type: "video", videoEmbeddable: "true", maxResults: 25, q }, k);
    const l = (j.items || []).filter((x) => /^[\w-]{11}$/.test(x.id?.videoId)).map((x) => ({ src: x.id.videoId, title: clear(x.snippet?.title) || "YouTube video", by: clear(x.snippet?.channelTitle), live: x.snippet?.liveBroadcastContent === "live", time: "" }));
    /* how long each one is comes from a second question, and the results are fine without it */
    if (l.length) await call("videos", { part: "contentDetails", id: l.map((x) => x.src).join() }, k).then((v) => { for (const x of v.items || []) { const f = l.find((y) => y.src === x.id); if (f) f.time = long(x.contentDetails?.duration); } }).catch(() => {});
    known.set(q.toLowerCase(), l); if (info()?.open && !sp.meta.get("yt")) sp.meta.set("yt", k);
    if (mine === turn) F.l = l;
  } catch (e) { if (mine === turn) { F.err = e.message; F.fix = e.fix; } }
  if (mine === turn) { F.busy = false; draw(); }
}
/* asks for one video, which doesn't count as a search */
export async function useKey(k) {
  k = k.trim(); if (!k) return; F.busy = true; F.err = ""; draw();
  try { await call("videos", { part: "id", id: "jNQXAC9IVRw" }, k); keep(k); known.clear(); const q = ui.ytkey; ui.ytkey = ""; F.busy = false; draw(); if (typeof q === "string" && q !== " ") search(q); }
  catch (e) { F.busy = false; F.err = e.message; draw(); }
}
