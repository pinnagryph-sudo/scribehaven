/* Themes: the frame around the page, the page, the accent, a pattern, and the lettering of titles. Text colors are worked out, so they can always be read. */
import { S, okColor, str } from "./store.js";
import { ALL } from "./fonts.js";
export const PATTERNS = { plain: "None", dots: "Dots", stars: "Stars", checks: "Checks", stripes: "Stripes", rays: "Rays", waves: "Waves" };
/* the form of buttons, fields and pages */
export const SHAPES = { soft: "Soft", round: "Round", sharp: "Sharp", book: "Storybook" };
const FORM = { round: ["Bubblegum", "Blueberry", "Peach soda", "Plumeria", "Mint chip", "Sakura", "Seafoam", "Rosewater", "Neon"], sharp: ["Paper", "Noir", "Terminal", "Arcade", "Graphite", "Redline", "Persimmon", "Night train", "Marigold"], book: ["Grimoire", "Cartographer", "Cathedral", "Sandstone", "Arcana", "Séance", "Wildwood", "Holly", "Candlelight", "Velvet", "Foxfire"] };
const formOf = (n) => Object.keys(FORM).find((k) => FORM[k].includes(n)) || "soft";
/* themes of one's own are kept on the device. S.theme holds a name from the list below or the id of one of these */
export const own = () => (Array.isArray(S.themes) ? S.themes : (S.themes = []));
export const ownOne = (id = S.theme) => own().find((t) => t.id === id);
const sane = (t) => ({ name: str(t.name).trim().slice(0, 40) || "My theme", frame: okColor(t.frame, "#c9b6ff"), paper: okColor(t.paper, "#fdfcff"), accent: okColor(t.accent, "#5a2ea6"), ink: okColor(t.ink, ""), pattern: Object.hasOwn(PATTERNS, t.pattern) ? t.pattern : "plain", shape: Object.hasOwn(SHAPES, t.shape) ? t.shape : "soft", face: ALL.includes(t.face) ? t.face : "Gabarito" });
/* a theme as a line of text, for another device or person */
export const asCode = (t) => { const s = sane(t); return ["haven-theme", s.frame, s.paper, s.accent, s.ink || "auto", s.shape === "soft" ? s.pattern : `${s.pattern}.${s.shape}`, s.face, s.name].join("|"); };
export const fromCode = (code) => { const m = /haven-theme\|([^\n]+)/.exec(str(code)); if (!m) return null; const [frame, paper, accent, ink, pattern, face, ...name] = m[1].split("|"); return [frame, paper, accent].every((c) => okColor(c, "")) ? sane({ frame, paper, accent, ink, pattern: str(pattern).split(".")[0], shape: str(pattern).split(".")[1], face, name: name.join("|") }) : null; };
export const THEMES = {
  Lilac: ["#c9b6ff", "#fdfcff", "#5a2ea6", "checks", "Gabarito"], Moonstone: ["#262a45", "#30355a", "#f3a6c8", "stars", "Gabarito"],
  Bubblegum: ["#ff9ecb", "#fff5fa", "#2b4bd6", "dots", "Baloo 2"], Lagoon: ["#006d77", "#f2fbfa", "#c8401a", "waves", "Gabarito"],
  Marigold: ["#f7a600", "#fffdf6", "#b3261e", "rays", "Bebas Neue"], Sakura: ["#ffd7e2", "#fffafb", "#8c2f52", "stars", "Berkshire Swash"],
  Seafoam: ["#9fe3cf", "#f7fefb", "#0f5c4d", "waves", "Baloo 2"], Blueberry: ["#3b4cca", "#f6f7ff", "#c42f66", "checks", "Baloo 2"],
  "Peach soda": ["#ffb38f", "#fffaf6", "#14606b", "waves", "Baloo 2"], Plumeria: ["#ffe08a", "#fffdf5", "#c2185b", "dots", "Baloo 2"],
  "Mint chip": ["#c9f2df", "#fdfffe", "#5a3226", "dots", "Gabarito"], Persimmon: ["#ff6b4a", "#fff7f3", "#1f3a5f", "stripes", "Unbounded"],
  Glacier: ["#d6ecf5", "#f8fcfe", "#1c5d8a", "rays", "Atkinson Hyperlegible"], Paper: ["#dcdcd7", "#ffffff", "#111111", "stripes", "Space Mono"],
  Rosewater: ["#f6d5d2", "#fffafa", "#a3324c", "plain", "Dancing Script"], Matcha: ["#b9cf8e", "#fbfdf5", "#4a5d23", "dots", "Caveat"],
  Orchid: ["#a02c8f", "#fff7fd", "#a02c8f", "rays", "DM Serif Display"], Sandstone: ["#d9b48f", "#fcf7f1", "#7a3b1d", "checks", "IM Fell English"],
  Grimoire: ["#3b2a63", "#f4efe3", "#5b4b8a", "stars", "Grenze Gotisch"], Cartographer: ["#4e6b3a", "#f2eee2", "#4e6b3a", "waves", "IM Fell English"],
  Velvet: ["#4b0f2e", "#2a111e", "#ff8fb1", "plain", "DM Serif Display"], Candlelight: ["#141312", "#211d1a", "#e58a4a", "rays", "Grenze Gotisch"],
  Nebula: ["#121a21", "#1b2731", "#4fc3c9", "stars", "Unbounded"], Noir: ["#17191c", "#24272c", "#c9a227", "stripes", "Bebas Neue"],
  Nightshade: ["#2a1245", "#1c0c30", "#b8f04a", "rays", "Unbounded"], Foxfire: ["#7a2606", "#1f0f0a", "#ffb067", "rays", "Cormorant Garamond"],
  Tidepool: ["#0b3c5d", "#07243a", "#ffd166", "waves", "Atkinson Hyperlegible"], Rainforest: ["#124a32", "#0a2419", "#ffb454", "stripes", "Cormorant Garamond"],
  Holly: ["#8f1424", "#0f2a20", "#f2d27a", "stars", "DM Serif Display"], "Night train": ["#0d1b2a", "#15263a", "#e0b35a", "stripes", "Bebas Neue"],
  Neon: ["#ff5fa8", "#170f33", "#3ff0e6", "checks", "Unbounded"], Terminal: ["#06150c", "#030a06", "#4dff88", "stripes", "VT323"],
  Arcade: ["#111111", "#1d1d1d", "#39e6d0", "checks", "Pixelify Sans"], Cathedral: ["#23202b", "#ece8e1", "#7a1f2b", "rays", "UnifrakturCook"],
  "First snow": ["#eef3f9", "#ffffff", "#b0102f", "stars", "Caveat"], Graphite: ["#3a3d42", "#1c1e21", "#ff9f43", "plain", "Space Mono"],
  Arcana: ["#1f2650", "#141729", "#e0b653", "stars", "Cormorant Garamond"], "Séance": ["#0e2a25", "#141b19", "#6cc4ae", "plain", "IM Fell English"],
  Wildwood: ["#8a5a2b", "#f3efe6", "#8a5a2b", "waves", "IM Fell English"], Redline: ["#c2410c", "#f2f0ee", "#c2410c", "stripes", "Bebas Neue"],
  Daybreak: ["#bfe3cf", "#f4f7f3", "#2c7a58", "rays", "Gabarito"], Study: ["#2f5d8a", "#f6f6f4", "#2f5d8a", "plain", "DM Serif Display"],
  "Ink & Linen": ["#d9d5ca", "#f5f4f0", "#4a5d6e", "plain", "Cormorant Garamond"],
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => "#" + c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
const lum = (h) => rgb(h).map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
const inkOn = (bg, hint) => { const dark = mix(hint, "#0d0b12", 0.82), light = mix(hint, "#ffffff", 0.9); const c = contrast(bg, dark) > contrast(bg, light) ? dark : light; return contrast(bg, c) >= 4.5 ? c : contrast(bg, "#000000") > contrast(bg, "#ffffff") ? "#000000" : "#ffffff"; };
export const readable = (c, bg, want = 4.6) => { const to = lum(bg) > 0.179 ? "#000000" : "#ffffff"; for (let k = 0; k <= 1; k += 0.05) { const x = mix(c, to, k); if (contrast(x, bg) >= want) return x; } return to; };
export function colors(name) {
  const mine = ownOne(name), t = mine && sane(mine), [frame, paper, accent, pattern, face] = t ? [t.frame, t.paper, t.accent, t.pattern, t.face] : (Object.hasOwn(THEMES, name) && THEMES[name]) || THEMES.Lilac;
  const ink = t?.ink ? readable(t.ink, paper) : inkOn(paper, accent), fink = inkOn(frame, accent);
  return { frame, paper, ink, "frame-ink": fink, soft: readable(mix(ink, paper, 0.4), paper), "frame-soft": mix(frame, fink, 0.1), line: mix(paper, ink, 0.16), tint: mix(paper, ink, 0.055), accent, "on-accent": inkOn(accent, accent), link: readable(accent, paper), pattern, face, shape0: t ? t.shape : formOf(name), shape: Object.hasOwn(SHAPES, str(S.shape)) ? S.shape : t ? t.shape : formOf(name), dark: lum(paper) < 0.2 };
}
export function wear(name) {
  const c = colors(name), r = document.documentElement;
  for (const k in c) if (typeof c[k] === "string" && c[k][0] === "#") r.style.setProperty("--" + k, c[k]);
  r.style.setProperty("--face", `"${c.face}", "Gabarito", sans-serif`);
  r.dataset.pattern = c.pattern; r.dataset.shape = c.shape;
  r.style.colorScheme = c.dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", c.frame);
  /* the bars of an installed app take their color from its manifest. sw.js puts this one in */
  if (told !== c.frame && "caches" in window && import.meta.env.MODE !== "single") { told = c.frame; caches.open("haven-look").then((b) => b.put("./look.json", new Response(JSON.stringify({ frame: c.frame })))).catch(() => {}); }
}
let told = "";
