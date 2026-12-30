/* Nudge sounds and background places, all made by the browser, so there is nothing to download. */
import { S } from "./store.js";
let ctx = null;
export const audio = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume().catch(() => {}); return ctx; };
/* browsers only allow sound after a first tap, so the first tap anywhere gets it ready */
addEventListener("pointerdown", () => audio(), { once: true, capture: true });

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const room = (c, s = 2.2) => { const b = c.createBuffer(2, c.sampleRate * s, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; } const v = c.createConvolver(); v.buffer = b; return v; };
/* one struck or sung note: parts = [how many times the pitch, how loud, how long] */
function note(c, out, n, at, { parts = [[1, 1, 1]], type = "sine", len = 1, soft = 0.004, gain = 0.3, bend = 0, shake = 0 }) {
  for (const [k, g, l] of parts) {
    const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + 0.03 + at, e = len * l;
    o.type = type; o.frequency.setValueAtTime(hz(n) * k, t);
    if (bend) o.frequency.exponentialRampToValueAtTime(hz(n + bend) * k, t + e);
    if (shake) { const v = c.createOscillator(), d = c.createGain(); v.frequency.value = 6; d.gain.value = hz(n) * shake; v.connect(d).connect(o.frequency); v.start(t); v.stop(t + e); }
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(gain * g, t + soft); a.gain.exponentialRampToValueAtTime(0.0001, t + e);
    o.connect(a).connect(out); o.start(t); o.stop(t + e + 0.05);
  }
}
/* a plucked string: a short burst of noise that runs round and loses its edge, like a real one. Kept once made */
const strings = new Map();
function pluck(c, out, n, at, { len = 1.8, soft = 0.5, damp = 0.996, gain = 0.4, bend = 0 } = {}) {
  const N = Math.max(2, Math.round(c.sampleRate / hz(n) - 0.5)), key = [N, len, soft, damp, c.sampleRate].join();
  if (!strings.has(key)) {
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); let l = 0, top = 0;
    for (let i = 0; i < N; i++) { l += (Math.random() * 2 - 1 - l) * (1 - soft * 0.8); d[i] = l; }
    let mid = 0; for (let i = 0; i < N; i++) mid += d[i] / N; for (let i = 0; i < N; i++) d[i] -= mid;
    for (let i = N; i < d.length; i++) d[i] = damp * 0.5 * (d[i - N] + (i > N ? d[i - N - 1] : 0));
    for (const x of d) top = Math.max(top, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, (d.length - i) / 2000) / top;
    if (strings.size > 120) strings.clear(); strings.set(key, b);
  }
  const s = c.createBufferSource(), a = c.createGain(), t = c.currentTime + 0.03 + at, r = hz(n) / (c.sampleRate / (N + 0.5));
  s.buffer = strings.get(key); a.gain.value = gain; s.playbackRate.setValueAtTime(r, t);
  if (bend) { s.playbackRate.setValueAtTime(r, t + 0.12); s.playbackRate.linearRampToValueAtTime(r * 2 ** (bend / 12), t + 0.3); }
  s.connect(a).connect(out); s.start(t);
}
/* a bowed string or a wind instrument: swells, shakes a little and stops softly. from = how many steps it slides up into the note */
function bow(c, out, n, at, { len = 1.4, gain = 0.12, type = "sawtooth", tone = 4, soft = 0.12, shake = 0.006, from = 0, air = 0 } = {}) {
  const t = c.currentTime + 0.03 + at, o = c.createOscillator(), q = c.createBiquadFilter(), a = c.createGain(), v = c.createOscillator(), d = c.createGain();
  o.type = type; o.frequency.setValueAtTime(hz(n + from), t); o.frequency.exponentialRampToValueAtTime(hz(n), t + 0.14);
  q.type = "lowpass"; q.frequency.value = hz(n) * tone; v.frequency.value = 5.4; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(hz(n) * shake, t + len * 0.4);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(gain, t + soft); a.gain.setValueAtTime(gain, t + Math.max(soft, len * 0.6)); a.gain.linearRampToValueAtTime(0.0001, t + len);
  v.connect(d).connect(o.frequency); o.connect(q).connect(a).connect(out); for (const x of [o, v]) { x.start(t); x.stop(t + len + 0.05); }
  if (air) hiss(c, out, at, len * 0.7, hz(n) * 2, air);
}
const pick = (l, gap, o) => (c, out) => l.forEach((n, i) => [n].flat().forEach((x, k) => pluck(c, out, x, i * gap + k * (o?.strum || 0), o)));
const bows = (l, o) => (c, out) => l.forEach(([n, at, len]) => [n].flat().forEach((x) => bow(c, out, x, at, { ...o, len })));
const PIANO = [[1, 1, 1], [2, 0.45, 0.7], [3, 0.2, 0.5], [4.02, 0.1, 0.35]], ICE = [[1, 1, 1], [2.32, 0.35, 0.5], [4.25, 0.14, 0.25]];
const drum = (c, o, t, n, g = 0.8) => { note(c, o, n, t, { len: 0.28, gain: g, bend: -5 }); hiss(c, o, t, 0.03, 700, 0.3 * g); }, tap = (c, o, t, g = 0.4) => { note(c, o, 69, t, { len: 0.06, gain: g * 0.4 }); hiss(c, o, t, 0.05, 2400, g); };
const BOX = [[1, 1, 1], [3, 0.25, 0.5], [6.2, 0.1, 0.2]], BELL = [[0.5, 0.6, 1.2], [1, 1, 1], [1.19, 0.5, 0.8], [1.5, 0.3, 0.7], [2, 0.5, 0.6], [2.74, 0.25, 0.4]], WOOD = [[1, 1, 1], [3.9, 0.3, 0.3], [9.2, 0.08, 0.12]], STEEL = [[1, 1, 1], [2, 0.6, 0.8], [3, 0.25, 0.5], [4.1, 0.1, 0.3]];
const run = (l, gap, o) => (c, out) => l.forEach((n, i) => [n].flat().forEach((x) => note(c, out, x, i * gap, o)));
export const SOUNDS = {
  Sweet: ["A little music box", run([79, 83, 86, 91], 0.14, { parts: BOX, len: 1.3, gain: 0.22 })],
  Gothic: ["A cathedral bell and a low organ", (c, o) => { note(c, o, 45, 0, { parts: BELL, len: 3.6, gain: 0.3 }); note(c, o, 45, 1.1, { parts: BELL, len: 3, gain: 0.22 }); [45, 52, 57, 60].forEach((n) => note(c, o, n, 0.1, { type: "sawtooth", len: 2.8, soft: 0.7, gain: 0.035 })); }],
  Chimes: ["Wind chimes on a porch", run([88, 93, 86, 95, 91, 98], 0.11, { parts: [[1, 1, 1], [2.76, 0.4, 0.6], [5.4, 0.15, 0.3]], len: 2, gain: 0.13 })],
  Tropical: ["Steel drum and marimba", (c, o) => { run([67, 72, 76, 74, 79], 0.15, { parts: STEEL, len: 0.7, gain: 0.2 })(c, o); run([48, 55, 52, 55, 60], 0.15, { parts: WOOD, len: 0.35, gain: 0.28 })(c, o); }],
  Harp: ["A harp running upwards", run([60, 64, 67, 71, 72, 76, 79, 84], 0.065, { type: "triangle", len: 1.6, gain: 0.2 })],
  Haunted: ["Two wavering notes", (c, o) => { note(c, o, 76, 0, { len: 1.8, soft: 0.3, gain: 0.16, bend: -5, shake: 0.02 }); note(c, o, 70, 0.7, { len: 1.8, soft: 0.4, gain: 0.12, bend: 1, shake: 0.03 }); }],
  Fairy: ["Quick high chimes", (c, o) => { for (let i = 0; i < 14; i++) note(c, o, [84, 86, 88, 91, 93, 96, 98, 100][(i * 5) % 8] + (i > 7 ? 5 : 0), i * 0.05, { len: 0.5, gain: 0.08 }); }],
  Arcade: ["Insert coin", run([76, 83, 88], 0.09, { type: "square", len: 0.28, gain: 0.08 })],
  Typewriter: ["Keys, then the bell", (c, o) => { [0, 0.1, 0.19, 0.31, 0.4].forEach((t) => hiss(c, o, t, 0.03, 2600, 0.35)); note(c, o, 96, 0.58, { parts: BOX, len: 1.4, gain: 0.2 }); }],
  "Knock knock": ["Three knocks", (c, o) => [0, 0.2, 0.4].forEach((t) => { note(c, o, 43, t, { len: 0.16, gain: 0.7, bend: -7 }); hiss(c, o, t, 0.04, 900, 0.3); })],
  Raindrop: ["Three drops in a cave", (c, o) => [[81, 0], [86, 0.24], [78, 0.55]].forEach(([n, t]) => note(c, o, n, t, { len: 0.22, gain: 0.3, bend: 9 }))],
  "Harp sweep": ["Up the strings and back down", pick([48, 55, 60, 64, 67, 72, 76, 79, 84, 79, 76, 72], 0.07, { len: 2.4, soft: 0.8, gain: 0.3 })],
  Violin: ["One phrase, played high", bows([[76, 0, 0.5], [79, 0.42, 0.45], [83, 0.8, 1.5]], { gain: 0.2, tone: 5 })],
  Cello: ["Low and slow", bows([[43, 0, 1], [50, 0.8, 0.8], [47, 1.4, 1.7]], { gain: 0.3, tone: 6, soft: 0.2 })],
  Strings: ["A small string section swells", bows([[[43, 55, 62, 67, 71], 0, 1.5], [[48, 55, 60, 67, 76], 1.2, 2]], { gain: 0.09, soft: 0.4 })],
  Pizzicato: ["Strings, plucked on tiptoe", pick([55, 62, 59, 67, 62, 71], 0.15, { len: 0.5, damp: 0.975, soft: 0.7, gain: 0.5 })],
  Lute: ["From a minstrel's corner", pick([[45, 57], 60, 64, 69, 67, 64, [45, 57, 60, 64]], 0.16, { len: 1.5, soft: 0.4, damp: 0.992, gain: 0.3, strum: 0.02 })],
  "Hopeful chords": ["Piano, going up", run([[48, 64, 67, 72], [53, 65, 69, 72], [55, 67, 71, 74], [60, 67, 72, 76]], 0.36, { parts: PIANO, len: 1.6, gain: 0.09 })],
  "Sad chords": ["Piano, in the minor", run([[45, 60, 64, 69], [41, 57, 60, 65], [40, 56, 59, 64]], 0.55, { parts: PIANO, len: 2.2, gain: 0.1 })],
  "Dreamy chord": ["One wide chord that hangs in the air", (c, o) => [48, 55, 62, 64, 71, 74].forEach((n, i) => note(c, o, n, i * 0.05, { type: "triangle", len: 3, soft: 0.25, gain: 0.09 }))],
  "Dark chord": ["Low strings before something happens", bows([[[33, 45, 48, 51], 0, 1.2], [[32, 44, 47, 53], 1, 2]], { gain: 0.09, soft: 0.3, tone: 5 })],
  Koto: ["Japanese zither", pick([74, 75, 79, 81, 82, 86], 0.17, { len: 1.6, soft: 0.1, damp: 0.994, gain: 0.33 })],
  Guzheng: ["Chinese zither, with a bent last note", (c, o) => { [62, 64, 67, 69, 71, 74, 76, 79].forEach((n, i) => pluck(c, o, n, i * 0.06, { len: 2, soft: 0.2, gain: 0.26 })); pluck(c, o, 81, 0.7, { len: 2, soft: 0.2, gain: 0.36, bend: 2 }); }],
  Erhu: ["Chinese fiddle", bows([[69, 0, 0.6], [74, 0.5, 0.55], [72, 0.95, 0.35], [69, 1.25, 1.4]], { gain: 0.22, tone: 3, shake: 0.013, from: -2 })],
  "Bamboo flute": ["Breathy and calm", bows([[74, 0, 0.7], [77, 0.6, 0.4], [79, 0.95, 1.5]], { type: "triangle", gain: 0.2, tone: 3, shake: 0.01, from: -1, air: 0.25 })],
  "Temple gong": ["One slow strike", (c, o) => { note(c, o, 38, 0, { parts: [[1, 1, 1], [1.48, 0.7, 0.9], [2.09, 0.5, 0.7], [2.9, 0.35, 0.5], [4.2, 0.2, 0.3]], len: 4, soft: 0.02, gain: 0.26 }); hiss(c, o, 0, 0.12, 500, 0.3); }],
  "Campfire guitar": ["A slow strum", pick([[40, 47, 52, 56, 59, 64], [45, 52, 57, 61, 64], [40, 47, 52, 56, 59, 64]], 0.5, { len: 2, soft: 0.5, gain: 0.2, strum: 0.025 })],
  "Saloon piano": ["A little out of tune", (c, o) => [[60, 0], [64, 0.13], [67, 0.26], [69, 0.39], [70, 0.52], [69, 0.65], [67, 0.78], [72, 0.98]].forEach(([n, t]) => [0, 0.17].forEach((d) => note(c, o, n + d, t, { parts: PIANO, len: 0.6, gain: 0.11 })))],
  Harmonica: ["Lonely, on a porch", bows([[[67, 71], 0, 0.6], [[69, 72], 0.5, 0.5], [[67, 71], 0.9, 1.5]], { type: "square", gain: 0.07, tone: 4, shake: 0.012, from: -1 })],
  Showdown: ["A whistle at high noon", (c, o) => { [[81, 0, 0.13], [86, 0.13, 0.13], [81, 0.26, 0.13], [86, 0.39, 0.13], [81, 0.52, 0.8], [77, 1.25, 0.5], [79, 1.7, 1.1]].forEach(([n, t, len]) => bow(c, o, n, t, { type: "sine", len, soft: 0.03, gain: 0.22, shake: 0.012, air: 0.08 })); pluck(c, o, 38, 0.52, { len: 2, gain: 0.5 }); }],
  Oud: ["Desert strings", pick([50, 57, 58, 62, 61, 58, 57, 50], 0.14, { len: 1.3, soft: 0.55, damp: 0.988, gain: 0.45 })],
  "Reed flute": ["Far off over the dunes", bows([[69, 0, 0.7], [70, 0.6, 0.3], [73, 0.85, 0.5], [70, 1.3, 0.3], [69, 1.55, 1.5]], { type: "triangle", gain: 0.19, tone: 4, shake: 0.014, from: -1, air: 0.35 })],
  "Desert drums": ["A quick rhythm by the fire", (c, o) => { [0, 0.72, 0.9].forEach((t) => drum(c, o, t, 45)); [0.18, 0.36, 0.54, 1.08, 1.26].forEach((t) => tap(c, o, t)); drum(c, o, 1.44, 45); }],
  "Sleigh bells": ["Coming through the snow", (c, o) => { for (let i = 0; i < 9; i++) { [99, 102, 105, 107].forEach((n) => note(c, o, n + (i % 3) * 0.3, i * 0.17, { len: 0.16, gain: i % 2 ? 0.035 : 0.06 })); hiss(c, o, i * 0.17, 0.06, 8000, i % 2 ? 0.08 : 0.16); } }],
  Snowfall: ["Single soft notes, coming down", run([91, 86, 88, 83, 84, 79], 0.27, { parts: ICE, len: 2.2, soft: 0.02, gain: 0.13 })],
  Icicles: ["Thin glass, very high", (c, o) => [[100, 0], [103, 0.07], [98, 0.2], [107, 0.31], [102, 0.5], [110, 0.66]].forEach(([n, t]) => note(c, o, n, t, { parts: ICE, len: 0.9, gain: 0.09 }))],
  "Winter wind": ["Wind, and a bell a long way off", (c, o) => { gust(c, o, 0, 3, 520, 0.7); note(c, o, 67, 0.8, { parts: BELL, len: 2.4, soft: 0.02, gain: 0.09 }); }],
  Birdsong: ["Two birds on a spring morning", (c, o) => [[98, 0], [101, 0.1], [98, 0.2], [103, 0.42], [93, 0.75], [96, 0.84], [93, 0.93], [96, 1.02], [101, 1.25]].forEach(([n, t], i) => note(c, o, n, t, { len: 0.1, soft: 0.02, gain: 0.24, bend: i % 2 ? -4 : 5 }))],
  Blossom: ["A light tune with a harp under it", (c, o) => { [[76, 0], [79, 0.16], [81, 0.32], [84, 0.48], [81, 0.72], [88, 0.88]].forEach(([n, t]) => note(c, o, n, t, { parts: BOX, len: 1, gain: 0.13 })); [[48, 0], [55, 0.16], [60, 0.32], [64, 0.48], [53, 0.72], [60, 0.88]].forEach(([n, t]) => pluck(c, o, n, t, { len: 1.6, soft: 0.7, gain: 0.25 })); }],
  "Spring rain": ["Light rain and one clear chord", (c, o) => { for (let i = 0; i < 26; i++) hiss(c, o, ((i * 37) % 100) / 55, 0.02, 3000 + ((i * 917) % 3000), 0.16); run([[72, 76, 79], [77, 81, 84]], 0.7, { parts: BOX, len: 1.6, soft: 0.02, gain: 0.08 })(c, o); }],
  "Summer night": ["Crickets", (c, o) => { for (let k = 0; k < 5; k++) for (let i = 0; i < 4; i++) note(c, o, k % 2 ? 101 : 103, k * 0.36 + i * 0.05, { len: 0.045, gain: 0.12 }); note(c, o, 64, 0.2, { type: "triangle", len: 2, soft: 0.5, gain: 0.08 }); }],
  "Autumn leaves": ["Dry leaves and a low string", (c, o) => { [0, 0.13, 0.3, 0.38, 0.62, 0.8].forEach((t, i) => hiss(c, o, t, 0.12, 3400 + i * 300, 0.18)); bows([[57, 0.1, 0.8], [53, 0.75, 0.7], [52, 1.3, 1.5]], { gain: 0.13, tone: 4 })(c, o); }],
  Lullaby: ["Soft and slow", run([[64, 72], [67], [71, 79]], 0.36, { len: 1.8, soft: 0.05, gain: 0.16 })],
  Heartbeat: ["Close and low", (c, o) => [0, 0.24, 0.95, 1.19].forEach((t, i) => note(c, o, i % 2 ? 31 : 34, t, { len: 0.3, soft: 0.02, gain: 0.9, bend: -6 }))],
  Fanfare: ["Short trumpet fanfare", run([[60, 64], [60, 64], [60, 64], [67, 72, 76]], 0.13, { type: "sawtooth", len: 0.5, soft: 0.02, gain: 0.06 })],
};
/* how the choice is sorted. Whatever isn't named here is in the first group */
export const GROUPS = { "All-round": [], "Strings and harp": ["Harp", "Harp sweep", "Violin", "Cello", "Strings", "Pizzicato", "Lute"], Chords: ["Hopeful chords", "Sad chords", "Dreamy chord", "Dark chord"], "Japan and China": ["Koto", "Guzheng", "Erhu", "Bamboo flute", "Temple gong"], Western: ["Campfire guitar", "Saloon piano", "Harmonica", "Showdown"], Desert: ["Oud", "Reed flute", "Desert drums"], "Snow and winter": ["Sleigh bells", "Snowfall", "Icicles", "Winter wind"], "Spring, summer, autumn": ["Birdsong", "Blossom", "Spring rain", "Summer night", "Autumn leaves"] };
{ const l = Object.values(GROUPS).flat(); GROUPS["All-round"] = Object.keys(SOUNDS).filter((n) => !l.includes(n)); }
function gust(c, out, at, len, f, g) {
  const b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0), s = c.createBufferSource(), q = c.createBiquadFilter(), t = c.currentTime + 0.03 + at;
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / d.length) ** 2;
  s.buffer = b; q.type = "bandpass"; q.Q.value = 5; q.frequency.setValueAtTime(f * 0.7, t); q.frequency.linearRampToValueAtTime(f * 1.5, t + len * 0.45); q.frequency.linearRampToValueAtTime(f * 0.6, t + len);
  const a = c.createGain(); a.gain.value = g; s.connect(q).connect(a).connect(out); s.start(t);
}
function hiss(c, out, at, len, f, g) {
  const b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0), s = c.createBufferSource(), q = c.createBiquadFilter(), a = c.createGain();
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  s.buffer = b; q.type = "bandpass"; q.frequency.value = f; a.gain.value = g;
  s.connect(q).connect(a).connect(out); s.start(c.currentTime + 0.03 + at);
}
const WET = { "Harp sweep": 0.4, Violin: 0.35, Cello: 0.35, Strings: 0.45, "Hopeful chords": 0.25, "Sad chords": 0.35, "Dreamy chord": 0.7, "Dark chord": 0.5, Koto: 0.3, Guzheng: 0.3, Erhu: 0.35, "Bamboo flute": 0.6, "Temple gong": 0.6, Harmonica: 0.4, Showdown: 0.7, "Reed flute": 0.7, "Desert drums": 0.2, "Sleigh bells": 0.25, Snowfall: 0.7, Icicles: 0.7, "Winter wind": 0.6, Birdsong: 0.3, Blossom: 0.35, "Spring rain": 0.4, Gothic: 0.7, Chimes: 0.4, Haunted: 0.8, Fairy: 0.4, Raindrop: 0.6, Harp: 0.3, Lullaby: 0.4, Sweet: 0.25 };
let hall = null;
/* how loud each one gets, for the tests */
export const measure = async (name) => { const c = new OfflineAudioContext(1, 44100 * 5, 44100); (SOUNDS[name] || CHATS[name])[1](c, c.destination); const d = (await c.startRendering()).getChannelData(0); let top = 0, end = 0; for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > top) top = x; if (x > 0.004) end = i; } return [top, end / 44100]; };
const wet = (c, g, name, h) => { if (!WET[name]) return; const w = c.createGain(); w.gain.value = WET[name]; g.connect(w).connect(h); h.connect(c.destination); };
export function ring(name) {
  if (!SOUNDS[name]) name = "Sweet";
  const c = audio(), g = c.createGain();
  g.gain.value = S.vol; g.connect(c.destination);
  if (WET[name]) wet(c, g, name, (hall ||= room(c)));
  SOUNDS[name][1](c, g);
}
/* for messages in the chat: short and quiet, so they don't get on anyone's nerves */
export const CHATS = {
  "Soft pop": ["Barely there", (c, o) => note(c, o, 67, 0, { len: 0.12, soft: 0.006, gain: 0.3, bend: 7 })],
  "Water drop": ["One small drop", (c, o) => note(c, o, 79, 0, { len: 0.16, gain: 0.2, bend: 8 })],
  "Two notes": ["Up a step, very light", run([76, 81], 0.09, { parts: BOX, len: 0.45, soft: 0.008, gain: 0.13 })],
  Marimba: ["A single wooden note", run([72], 0, { parts: WOOD, len: 0.35, gain: 0.3 })],
  "Little bell": ["Far away", run([88], 0, { parts: BOX, len: 0.8, soft: 0.006, gain: 0.12 })],
  "Page turn": ["Paper", (c, o) => { hiss(c, o, 0, 0.16, 2600, 0.3); hiss(c, o, 0.1, 0.12, 4200, 0.2); }],
  "Pen tap": ["A pen on the desk", (c, o) => { hiss(c, o, 0, 0.03, 1900, 0.5); note(c, o, 74, 0, { len: 0.05, gain: 0.12 }); }],
};
export function chime(name, k = 1) {
  const s = CHATS[name]; if (!s || !S.vol) return;
  const c = audio(), g = c.createGain(); g.gain.value = S.vol * k; g.connect(c.destination); s[1](c, g);
}
/* a nudge sound as a file, so a phone can use it for its notifications */
export async function asFile(name) {
  const rate = 44100, c = new OfflineAudioContext(2, rate * 5, rate), g = c.createGain(); g.connect(c.destination);
  wet(c, g, name, room(c)); SOUNDS[name][1](c, g);
  const b = await c.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1); let top = 0.01, end = 0;
  for (let i = 0; i < l.length; i++) { const x = Math.max(Math.abs(l[i]), Math.abs(r[i])); if (x > top) top = x; if (x > 0.003) end = i; }
  const n = Math.min(l.length, end + 2000), v = new DataView(new ArrayBuffer(44 + n * 4)), w = (at, s) => [...s].forEach((x, i) => v.setUint8(at + i, x.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { const f = (0.85 / top) * 32767 * Math.min(1, (n - i) / 2000); v.setInt16(44 + i * 4, l[i] * f, true); v.setInt16(46 + i * 4, r[i] * f, true); }
  return new Blob([v], { type: "audio/wav" });
}

/* ---- places to write in: rain, fire, sea. They go on until they are stopped ---- */
const noise = (c) => { const b = c.createBuffer(2, c.sampleRate * 6, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + 0.03 * w) / 1.03; d[i] = w * 0.35 + l * 4; } } const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s; };
export const PLACES = {
  "Rain on the window": (c, o, on) => { band(c, o, on, "highpass", 900, 0.32); band(c, o, on, "bandpass", 420, 0.14); on.tick(() => note(c, o, 80 + Math.random() * 16, 0, { len: 0.07, gain: 0.018, bend: 6 }), 130); },
  Fireplace: (c, o, on) => { band(c, o, on, "lowpass", 260, 0.5, 0.25, 0.18); on.tick(() => hiss(c, o, 0, 0.015 + Math.random() * 0.03, 1200 + Math.random() * 3200, 0.2 + Math.random() * 0.35), 190); },
  "By the sea": (c, o, on) => { band(c, o, on, "lowpass", 700, 0.55, 0.1, 0.45); band(c, o, on, "highpass", 1800, 0.07, 0.1, 0.06); },
  "Night garden": (c, o, on) => { band(c, o, on, "lowpass", 300, 0.18); on.tick(() => { const n = 100 + Math.random() * 4; for (let i = 0; i < 4; i++) note(c, o, n, i * 0.055, { len: 0.045, gain: 0.022 }); }, 620); },
  "Wind on the moor": (c, o, on) => { band(c, o, on, "bandpass", 380, 0.8, 0.07, 0.55); band(c, o, on, "bandpass", 820, 0.25, 0.11, 0.22); },
  "Empty cathedral": (c, o, on) => { const h = room(c, 5); h.connect(o); const pad = () => [[45, 52, 57], [41, 48, 57], [43, 50, 59], [40, 52, 56]][(Math.random() * 4) | 0].forEach((n) => note(c, h, n, 0, { type: "triangle", len: 9, soft: 3, gain: 0.05 })); pad(); on.tick(pad, 6500); band(c, o, on, "lowpass", 180, 0.14); },
  "Deep space": (c, o, on) => { const h = room(c, 4); h.connect(o); const pad = () => [33, 40, 47, 51].forEach((n) => note(c, h, n + (Math.random() < 0.3 ? 2 : 0), Math.random() * 2, { len: 10, soft: 4, gain: 0.07, shake: 0.003 })); pad(); on.tick(pad, 7000); },
  "Music box, far away": (c, o, on) => { const h = room(c, 3); h.connect(o); let k = 0; const l = [76, 79, 83, 81, 79, 74, 76, 71, 72, 76, 79, 77, 76, 72, 74, 0]; on.tick(() => { const n = l[k++ % l.length]; if (n) note(c, h, n, 0, { parts: BOX, len: 2, gain: 0.07 }); }, 700, true); },
};
function band(c, out, on, type, f, g, speed = 0, depth = 0) {
  const s = noise(c), q = c.createBiquadFilter(), a = c.createGain();
  q.type = type; q.frequency.value = f; a.gain.value = g;
  s.connect(q).connect(a).connect(out); s.start(); on.nodes.push(s);
  if (speed) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = speed; d.gain.value = g * Math.min(0.9, depth / g); l.connect(d).connect(a.gain); l.start(); on.nodes.push(l); }
}
export function place(name) {
  const c = audio(), g = c.createGain(), nodes = [], timers = [];
  g.gain.value = 0; g.connect(c.destination);
  const on = { nodes, tick(f, ms, steady) { const go = () => { if (c.state === "running") f(); timers[i] = setTimeout(go, steady ? ms : ms * (0.4 + Math.random() * 1.2)); }, i = timers.push(0) - 1; go(); } };
  PLACES[name]?.(c, g, on);
  return { vol(v) { g.gain.setTargetAtTime(v, c.currentTime, 0.3); }, stop() { timers.forEach(clearTimeout); g.gain.setTargetAtTime(0, c.currentTime, 0.15); setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch {} }); g.disconnect(); }, 900); } };
}
