/* Nudge sounds, chat sounds and places to write in. They are real recordings, made ready by tools/make-sounds.py. src/sounds/CREDITS.md says who recorded them. */
import { S } from "./store.js";
import { FIRST, FIRST_CHATS, makeFirst } from "./first-sounds.js";
let ctx = null;
export const audio = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume().catch(() => {}); return ctx; };
/* browsers only allow sound after a first tap, so the first tap anywhere gets it ready, and the sounds that will be needed too */
addEventListener("pointerdown", () => { audio(); ready(); }, { once: true, capture: true });

const FILES = import.meta.glob("./sounds/*.mp3", { eager: true, query: "?url", import: "default" });
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const urlFor = (kind, n) => FILES[`./sounds/${kind}-${slug(n)}.mp3`];
export const SOUNDS = {
  Sweet: "A little music box", Gothic: "A church bell and a low organ", Chimes: "Big wind chimes on a porch", "Hand chimes": "Soft metal tubes, one after another", "Sparkling chimes": "A shimmer of tiny bars", Haunted: "Far-off voices and a creaking door", Fairy: "Quick, sparkling bells", Arcade: "Insert coin", Typewriter: "Typing, then the bell", "Knock knock": "Three knocks on a wooden door", Raindrop: "Three drops in a cave", Heartbeat: "Close and low", Lullaby: "A slow music box", Fanfare: "Short trumpet fanfare", Tropical: "Steel drum and marimba",
  Harp: "One soft chord, string by string", "Harp sweep": "Up the strings and back down", Violin: "One phrase, played high", Cello: "Low and slow", Strings: "A string section swells", Pizzicato: "Strings, plucked on tiptoe", Lute: "From a minstrel's corner",
  "Hopeful chords": "Piano, going up", "Sad chords": "Piano, in the minor", "Dreamy chord": "One wide chord that hangs in the air", "Dark chord": "Trembling strings before something happens",
  Koto: "Japanese zither", Guzheng: "Chinese zither, with a bent last note", Erhu: "Chinese fiddle", "Bamboo flute": "Breathy and calm", "Temple gong": "One slow strike",
  "Campfire guitar": "A slow strum by the fire", "Saloon piano": "A little out of tune", Harmonica: "Lonely, on a porch", Showdown: "A whistle at high noon",
  Oud: "Desert strings", "Reed flute": "Far off over the dunes", "Desert drums": "A quick rhythm by the fire",
  "Sleigh bells": "Coming through the snow", Snowfall: "Single soft notes, coming down", Icicles: "Thin glass, very high", "Winter wind": "Wind, and a bell a long way off",
  Birdsong: "Birds on a spring morning", Blossom: "A light tune with a harp under it", "Spring rain": "Rain and two soft chords", "Summer night": "Crickets and a quiet guitar", "Autumn leaves": "Steps through dry leaves and a cello",
  ...FIRST,
};
/* how the choice is sorted. Whatever isn't named here is in the first group */
export const GROUPS = { "All-round": [], "Strings and harp": ["Harp", "Harp sweep", "Violin", "Cello", "Strings", "Pizzicato", "Lute"], Chords: ["Hopeful chords", "Sad chords", "Dreamy chord", "Dark chord"], "Japan and China": ["Koto", "Guzheng", "Erhu", "Bamboo flute", "Temple gong"], Western: ["Campfire guitar", "Saloon piano", "Harmonica", "Showdown"], Desert: ["Oud", "Reed flute", "Desert drums"], "Snow and winter": ["Sleigh bells", "Snowfall", "Icicles", "Winter wind"], "Spring, summer, autumn": ["Birdsong", "Blossom", "Spring rain", "Summer night", "Autumn leaves"], "FOR MY WIFE": Object.keys(FIRST) };
{ const l = Object.values(GROUPS).flat(); GROUPS["All-round"] = Object.keys(SOUNDS).filter((n) => !l.includes(n)); }
/* for messages in the chat: short and quiet, so they don't get on anyone's nerves */
export const CHAT_GROUPS = {
  "Paper and pens": { "Page turn": "One page, turned slowly", "Quick page flip": "One page, turned fast", "Paper rustle": "A sheet being picked up", "Book closing": "A soft thud", "Pencil note": "A quick stroke on paper", "Pen tap": "Two taps on a notebook", "Pen click": "Click, and ready to write", "Typewriter key": "Two keys", "Typewriter bell": "The end of a line" },
  "Soft notes": { "Two notes": "Up a step, very light", Marimba: "Two wooden notes", "Little bell": "One small, clear bell", "Harp pluck": "Two strings", "Music box": "Three tiny notes", Piano: "Two soft keys", Kalimba: "A thumb piano", Guitar: "Two nylon strings", "Koto pluck": "Two notes on a Japanese zither", Whistle: "Someone calling you over" },
  "Outside": { "Water drop": "One small drop", Bird: "A short chirp", Cricket: "On a warm evening", "Crunchy leaves": "One step in autumn" },
  "Pops and knocks": { "Soft pop": "Barely there", Bubbles: "Three little ones", Cork: "Out of the bottle", "Knuckles on wood": "Two light knocks" },
  "FOR MY WIFE": FIRST_CHATS,
};
export const CHATS = Object.assign({}, ...Object.values(CHAT_GROUPS));

/* every recording is fetched once and then kept, ready to play */
const kept = new Map();
const load = (kind, n) => {
  if ((kind === "nudge" ? FIRST : FIRST_CHATS)[n] && kind !== "place") { const k = kind + n; if (!kept.has(k)) kept.set(k, makeFirst(kind, n)); return kept.get(k); }
  const u = urlFor(kind, n); if (!u) return Promise.reject(Error("no sound"));
  if (!kept.has(u)) kept.set(u, fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(Error(r.status)))).then((b) => new OfflineAudioContext(2, 1, 44100).decodeAudioData(b)).catch((e) => { kept.delete(u); throw e; }));
  return kept.get(u);
};
export const ready = () => { const l = [[S.override, S.sound].find((n) => SOUNDS[n]) || "Sweet"].map((n) => ["nudge", n]); if (CHATS[S.chatSound]) l.push(["chat", S.chatSound]); for (const [k, n] of l) load(k, n).catch(() => {}); };
/* without a connection a sound that was never played here can't be fetched. Then a small bell stands in for it */
const spare = (c, out) => [79, 86].forEach((n, i) => { const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + 0.03 + i * 0.13; o.frequency.value = 440 * 2 ** ((n - 69) / 12); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.2, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(a).connect(out); o.start(t); o.stop(t + 1); });
let turn = 0;
const start = async (kind, n, k, last) => {
  const mine = last && ++turn, c = audio(), b = await load(kind, n).catch(() => null); if (last && mine !== turn) return;
  if (last) hush(); const g = c.createGain(); g.gain.value = S.vol * k; g.connect(c.destination); if (!b) return spare(c, g);
  const s = c.createBufferSource(); s.buffer = b; s.connect(g); s.start(); if (last) sounding = [s, g];
};
/* a new nudge sound ends the one before, so trying them out one after the other doesn't pile them up */
let sounding = null;
const hush = () => { if (!sounding) return; const [s, g] = sounding, t = audio().currentTime; sounding = null; g.gain.setTargetAtTime(0, t, 0.04); try { s.stop(t + 0.3); } catch {} };
export const ring = (name) => { if (S.vol) start("nudge", SOUNDS[name] ? name : "Sweet", 1.35, true); };
export const chime = (name, k = 1) => { if (CHATS[name] && S.vol) start("chat", name, 1.35 * k); };
/* how loud each one gets and how long it lasts, for the tests */
export const measure = async (name, kind = SOUNDS[name] && "nudge") => { const b = await load(kind || (CHATS[name] ? "chat" : "place"), name), d = b.getChannelData(0), e = b.getChannelData(1); let top = 0, end = 0; for (let i = 0; i < d.length; i++) { const x = Math.max(Math.abs(d[i]), Math.abs(e[i])); if (x > top) top = x; if (x > 0.004) end = i; } return [top, end / b.sampleRate]; };
/* a nudge sound as a file, so a phone can use it for its notifications */
export async function asFile(name) {
  const b = await load("nudge", name), rate = b.sampleRate, l = b.getChannelData(0), r = b.getChannelData(1); let top = 0.01, end = 0;
  for (let i = 0; i < l.length; i++) { const x = Math.max(Math.abs(l[i]), Math.abs(r[i])); if (x > top) top = x; if (x > 0.003) end = i; }
  const n = Math.min(l.length, end + 2000), v = new DataView(new ArrayBuffer(44 + n * 4)), w = (at, s) => [...s].forEach((x, i) => v.setUint8(at + i, x.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { const f = (0.85 / top) * 32767 * Math.min(1, (n - i) / 2000); v.setInt16(44 + i * 4, l[i] * f, true); v.setInt16(46 + i * 4, r[i] * f, true); }
  return new Blob([v], { type: "audio/wav" });
}

/* ---- places to write in: rain, fire, sea. The recording overlaps with itself, so it goes on without a gap until it is stopped ----
   The number says how many seconds it overlaps. The ones with music end in silence, so they only have to be laid on top of each other */
export const PLACES = { "Rain on the window": [2], Fireplace: [2], "By the sea": [3], "Night garden": [2], "Wind on the moor": [3], "Empty cathedral": [6, true], "Deep space": [6, true], "Music box, far away": [3.4, true] };
const even = (up) => Float32Array.from({ length: 33 }, (_, i) => Math.sin(((up ? i : 32 - i) / 32) * (Math.PI / 2)));
export function place(name) {
  const c = audio(), g = c.createGain(), nodes = new Set(), [over, music] = PLACES[name] || [2]; let on = true, timer, next = 0;
  g.gain.value = 0; g.connect(c.destination);
  load("place", name).then((b) => {
    const lay = () => {
      if (!on) return;
      if (next < c.currentTime) next = c.currentTime + 0.05;
      while (next < c.currentTime + b.duration + 8) {
        const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.connect(a).connect(g);
        if (!music) { a.gain.setValueCurveAtTime(even(true), next, over); a.gain.setValueCurveAtTime(even(false), next + b.duration - over - 0.02, over); }
        s.start(next); nodes.add(s); s.onended = () => { nodes.delete(s); a.disconnect(); }; next += b.duration - over;
      }
      timer = setTimeout(lay, 4000);
    };
    lay();
  }).catch(() => {});
  return { vol(v) { g.gain.setTargetAtTime(v * 1.6, c.currentTime, 0.3); }, stop() { on = false; clearTimeout(timer); g.gain.setTargetAtTime(0, c.currentTime, 0.15); setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch {} }); g.disconnect(); }, 900); } };
}
