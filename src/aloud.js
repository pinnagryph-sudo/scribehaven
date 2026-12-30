/* Reading a story aloud with the voice of the device. Long texts are read sentence by sentence, because some browsers stop in the middle of long ones. */
import { S, save, draw, toast } from "./store.js";

export const R = { on: false, at: null };
const synth = window.speechSynthesis;
export const canSpeak = () => !!synth && "SpeechSynthesisUtterance" in window;
const BLOCKS = "h2,.ink p,.ink h1,.ink h2,.ink h3,.ink h4,.ink li,.ink blockquote";
/* the smallest pieces only: a quotation with paragraphs in it would be read twice */
const blocks = () => [...document.querySelectorAll(".reading section")].flatMap((s) => [...s.querySelectorAll(BLOCKS)]).filter((e) => e.textContent.trim() && !e.querySelector("p,li"));
export const voices = () => (canSpeak() ? synth.getVoices() : []);
if (canSpeak()) synth.addEventListener?.("voiceschanged", () => R.on || draw());
export const sentences = (t) => { const l = []; for (const s of t.replace(/\s+/g, " ").trim().match(/[^.!?…]+[.!?…]*["'”’»)\]]*\s*|[.!?…]+\s*/g) || []) { if (l.length && (l.at(-1) + s).length < 180) l[l.length - 1] += s; else for (let r = s; r; ) { if (r.length < 240) { l.push(r); break; } const c = r.lastIndexOf(" ", 220), k = c > 40 ? c : 220; l.push(r.slice(0, k)); r = r.slice(k); } } return l.map((x) => x.trim()).filter(Boolean); };
let run = 0, keep = null;
const mark = (e) => { document.querySelectorAll(".being-read").forEach((x) => x.classList.remove("being-read")); e?.classList.add("being-read"); };
const voice = () => { const l = voices(), lang = (navigator.language || "en").slice(0, 2); return l.find((v) => v.voiceURI === S.voice) || l.find((v) => v.lang.startsWith(lang) && v.default) || l.find((v) => v.lang.startsWith(lang)) || null; };
const one = (t, me) => new Promise((ok) => {
  const u = (keep = new SpeechSynthesisUtterance(t)), v = voice(); if (v) { u.voice = v; u.lang = v.lang; } u.rate = S.pace || 1;
  u.onend = () => ok(true); u.onerror = (e) => ok(/interrupted|canceled/.test(e.error) ? me === run && null : false); synth.speak(u);
});
export const speak = async (from) => {
  if (!canSpeak()) return toast("This browser can't read aloud. Chrome and Edge can.");
  const me = ++run; synth.cancel(); R.on = true; draw();
  let l = blocks(), i = typeof from === "number" ? from : l.findIndex((e) => e.getBoundingClientRect().bottom > 90); if (i < 0) i = 0;
  for (; ; i++) {
    /* the page can change while it is being read, so the pieces are looked up again each time */
    l = blocks(); const e = l[i]; if (!e || me !== run) break; R.at = i; mark(e); const r = e.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 40) e.scrollIntoView({ block: r.height > innerHeight * 0.6 ? "start" : "center", behavior: "smooth" });
    for (const s of sentences(e.textContent)) { const ok = await one(s, me); if (me !== run) return; if (ok === false) { hush(); return toast("This device has no voice for reading. You can add one in its language or accessibility settings."); } }
  }
  if (me === run) { hush(); R.at = null; }
};
export const hush = () => { run++; R.on = false; if (canSpeak()) synth.cancel(); mark(); draw(); };
/* pause stays in the paragraph, so going on starts it again */
export const flip = () => (R.on ? hush() : speak(R.at ?? undefined));
export const fromHere = (ev) => { if (!R.on) return; const i = blocks().findIndex((e) => e.contains(ev.target)); if (i >= 0) speak(i); };
export const again = (o) => { Object.assign(S, o); save(); if (R.on) speak(R.at ?? 0); draw(); };
addEventListener("pagehide", () => canSpeak() && synth.cancel());
