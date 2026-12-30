/* Book covers. A project has a photo as its cover (cover), or one of these drawn ones (art: "moon|#1f2a4d|#f4e3b2"). titled: the title is printed on a photo as well. */
import { okColor, str } from "./store.js";
import { urlOf } from "./media.js";

const star = (x, y, r, o = 1) => `<path opacity="${o}" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`;
const dots = (n, top, low, r = 1.5) => Array.from({ length: n }, (_, i) => `<circle cx="${(i * 97 + 23) % 286 + 7}" cy="${top + ((i * 61 + 11) % (low - top))}" r="${r * (0.6 + (i % 3) * 0.4)}" opacity="${0.4 + (i % 4) * 0.2}"/>`).join("");
const turn = (n, f, x = 150, y = 200) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i} ${x} ${y})">${f}</g>`).join("");
const leaf = (x, y, a, s = 1) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 0Q9 -14 0 -32Q-9 -14 0 0Z"/>`;
const L = (d, w = 2, o = 1) => `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" opacity="${o}" d="${d}"/>`;
const frame = `<rect x="18" y="18" width="264" height="364" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><rect x="25" y="25" width="250" height="350" rx="2" fill="none" stroke="currentColor" stroke-width=".8"/>`;
const corner = L("M34 92V52Q34 34 52 34H92M34 74Q56 72 58 58Q72 56 74 34M46 46Q58 46 58 58Q46 58 46 46", 1.8);
const four = (s) => s + `<g transform="translate(300 0) scale(-1 1)">${s}</g><g transform="translate(0 400) scale(1 -1)">${s}</g><g transform="translate(300 400) scale(-1 -1)">${s}</g>`;
/* name, drawing, the colors it comes with, and how far down the title stands (in hundredths) */
export const ARTS = {
  plain: ["Plain", "", "#5a2ea6", "#ffffff", 42],
  frame: ["Old book", frame + four(corner), "#4a1f2b", "#e8c98a", 42],
  moon: ["Moon", `<path d="M178 52A56 56 0 1 0 206 146A46 46 0 1 1 178 52Z"/>${star(222, 74, 12)}${star(78, 52, 8, .8)}${star(238, 128, 6, .7)}${dots(30, 20, 230)}${L("M0 352Q60 326 120 346T240 340T300 350", 1.5, .5)}${L("M0 372Q70 346 140 366T300 368", 1.5, .35)}`, "#1f2a4d", "#f4e3b2", 58],
  stars: ["Night sky", `${dots(70, 8, 392)}${star(66, 92, 14)}${star(232, 60, 18)}${star(196, 330, 12)}${star(84, 304, 9, .8)}${L("M66 92L128 60L232 60L250 118", 1, .5)}`, "#14122b", "#d9ccff", 45],
  sun: ["Sun", `<circle cx="150" cy="128" r="36"/>${turn(24, `<path d="M150 ${128 - 48}l-3 -22h6Z"/>`, 150, 128)}${turn(24, L("M150 48v-8", 1.5, .6), 150, 128)}`, "#d9622b", "#fff0cf", 62],
  peaks: ["Mountains", `<circle cx="206" cy="86" r="26" opacity=".9"/><path opacity=".35" d="M0 330L70 232L118 288L184 196L300 324V400H0Z"/><path opacity=".6" d="M0 368L88 280L150 344L214 270L300 356V400H0Z"/><path d="M0 392L60 348L128 384L210 340L300 388V400H0Z"/>`, "#2c5066", "#eef6f7", 36],
  waves: ["Sea", `${[0, 1, 2, 3, 4, 5].map((i) => L(`M-20 ${268 + i * 24}q25 -22 50 0t50 0t50 0t50 0t50 0t50 0t50 0`, 2.4, 1 - i * 0.12)).join("")}<path d="M150 116l44 88h-44ZM144 132v72h-34ZM98 212h108l-14 22h-80Z"/>`, "#0f4c5c", "#cdeef0", 14],
  thorns: ["Roses", `${four(L("M28 170Q22 90 60 60T170 28", 2.2) + leaf(38, 122, -60, .8) + leaf(48, 84, 60, .8) + leaf(92, 46, -20, .8) + leaf(128, 36, 130, .8) + `<circle cx="60" cy="60" r="15"/>` + `<path fill="none" stroke="var(--b)" stroke-width="2" d="M60 60q5 -6 0 -9q-9 2 -8 10q3 9 12 7q9 -5 5 -15"/>`)}`, "#22141b", "#d65a72", 42],
  forest: ["Forest", `${[[30, 300, 1.1], [82, 280, 1.4], [140, 310, 1], [196, 276, 1.5], [252, 300, 1.15]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -70L20 -30H10L28 4H14L34 40H4V90H-4V40H-34L-14 4H-28L-10 -30H-20Z"/>`).join("")}<path d="M0 372Q150 344 300 372V400H0Z"/>${dots(16, 20, 180)}`, "#17382d", "#cfe5c4", 26],
  snow: ["Snow", `${turn(6, L("M150 130V62M150 82l-14 -12M150 82l14 -12M150 102l-12 -10M150 102l12 -10", 2.6), 150, 130)}${dots(46, 10, 395, 2)}`, "#5b86a8", "#ffffff", 62],
  blossom: ["Blossom", `${L("M-6 60Q70 70 120 118T226 150M92 94Q100 60 140 50M160 134Q170 168 158 196", 4)}${[[140, 48], [96, 92], [168, 132], [228, 150], [158, 200], [48, 64], [196, 98]].map(([x, y], i) => `<g fill="var(--c2)">${turn(5, `<circle cx="${x}" cy="${y - 8}" r="6.5"/>`, x, y)}</g><circle cx="${x}" cy="${y}" r="3" fill="var(--b)"/>`).join("")}${[[214, 230], [70, 180], [252, 290], [110, 330], [190, 360]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.6" opacity=".7" transform="rotate(${i * 40} ${x} ${y})"/>`).join("")}`, "#f7dfe3", "#8d2f4d", 62],
  desert: ["Desert", `<circle cx="150" cy="120" r="42"/><path opacity=".35" d="M0 286Q80 236 160 276T300 260V400H0Z"/><path opacity=".6" d="M0 324Q100 280 190 318T300 306V400H0Z"/><path d="M0 368Q110 326 300 366V400H0Z"/><path d="M232 330v-58q0 -8 7 -8t7 8v18h7v-12q0 -5 5 -5t5 5v24h-17v28ZM232 312h-15v-22q0 -5 5 -5t5 5v10h5Z"/>`, "#b5532a", "#ffe0ae", 48],
  castle: ["Castle", `<path d="M40 400V262h12v-14h10v14h12v-14h10v14h12v40h24V196h-6v-16h12v10h10v-10h12v10h10v-10h12v16h-6v106h24v-40h12v-14h10v14h12v-14h10v14h12V400H168V360a18 18 0 0 0 -36 0v40Z"/><path d="M149 180V146h30l-8 8l8 8h-28v18ZM"/>${dots(22, 16, 150)}`, "#2d2440", "#cbb8ee", 17],
  city: ["City", `<path d="M0 400V270h34v-30h36v44h22v-84h12v-22h6v22h22v96h24V226h42v64h20v-40h36v60h26v-34h20V400Z"/><g fill="var(--b)">${Array.from({ length: 34 }, (_, i) => `<rect x="${10 + (i * 47) % 280}" y="${300 + (i * 29) % 88}" width="5" height="7"/>`).join("")}</g><circle cx="226" cy="72" r="24" opacity=".85"/>`, "#1b1f33", "#ffb454", 28],
  heart: ["Heart", `<path fill="none" stroke="currentColor" stroke-width="5" d="M150 178C60 116 90 56 128 62Q146 66 150 86Q154 66 172 62C210 56 240 116 150 178Z"/>${frame}`, "#a61e4d", "#ffe3ec", 60],
  crown: ["Crown", `<path d="M90 146L80 76L118 108L150 58L182 108L220 76L210 146ZM90 154h120v12H90Z"/><circle cx="80" cy="70" r="6"/><circle cx="150" cy="50" r="7"/><circle cx="220" cy="70" r="6"/>${frame}${L("M80 330q35 -22 70 0t70 0", 2)}`, "#3b2a10", "#f0c75e", 58],
  smoke: ["Mist", `${[0, 1, 2, 3, 4].map((i) => L(`M${40 + i * 52} 410C${-10 + i * 52} 320 ${100 + i * 52} 280 ${40 + i * 52} 200S${90 + i * 48} 90 ${34 + i * 52} -10`, 14 - i * 2, 0.14 + i * 0.05)).join("")}`, "#2b2f36", "#e4e7eb", 42],
  planet: ["Planet", `<circle cx="150" cy="122" r="50"/><g transform="rotate(-16 150 122)">${L("M101 112C34 118 34 150 150 150S266 118 199 112", 7)}</g><path opacity=".5" d="M0 372Q150 316 300 372V400H0Z"/>${dots(44, 12, 330)}${star(52, 60, 10)}${star(250, 210, 8, .8)}`, "#101a3a", "#f2c7a0", 62],
  key: ["Key", `<circle cx="150" cy="86" r="27" fill="none" stroke="currentColor" stroke-width="11"/><circle cx="150" cy="48" r="7"/><path d="M144 112h12v112h-12ZM156 188h24v11h-24ZM156 208h17v11h-17ZM138 118h24v7h-24Z"/>${frame}`, "#1f2f2b", "#d9b36a", 72],
  dagger: ["Dagger", `<path d="M136 122H164L150 246Z"/><path d="M150 122V246L164 122Z" fill="var(--b)" opacity=".28"/><rect x="106" y="110" width="88" height="11" rx="5"/><rect x="143" y="66" width="14" height="46" rx="3"/><circle cx="150" cy="56" r="11"/>${frame}`, "#1a1416", "#d8434e", 74],
  candle: ["Candle", `<circle cx="150" cy="92" r="66" opacity=".12"/><circle cx="150" cy="92" r="42" opacity=".16"/><path d="M150 56Q176 92 150 116Q124 92 150 56Z"/><path d="M148 114h4v14h-4Z"/><path d="M126 128h48v98h-48Z"/><path d="M126 128h13v36q-3 8 -7 0v-14h-6ZM160 128h14v22q-4 8 -8 0Z" fill="var(--b)" opacity=".3"/><path d="M96 226h108q-6 20 -34 22h-40q-28 -2 -34 -22Z"/>${dots(18, 262, 392)}`, "#2a1c2c", "#f3cf8e", 74],
  paw: ["Paw", `<circle cx="150" cy="128" r="94" opacity=".14"/>${L("M150 34A94 94 0 1 0 244 128", 2.5, .7)}<path d="M150 130c20 0 42 24 38 43c-4 17 -23 9 -38 9s-34 8 -38 -9c-4 -19 18 -43 38 -43Z"/><ellipse cx="104" cy="126" rx="12" ry="18" transform="rotate(-26 104 126)"/><ellipse cx="132" cy="98" rx="13" ry="20" transform="rotate(-8 132 98)"/><ellipse cx="168" cy="98" rx="13" ry="20" transform="rotate(8 168 98)"/><ellipse cx="196" cy="126" rx="12" ry="18" transform="rotate(26 196 126)"/>${dots(26, 246, 392)}`, "#26323f", "#d5e3ee", 72],
  house: ["Old house", `<circle cx="234" cy="150" r="32" opacity=".9"/><path d="M0 372Q90 330 150 338T300 366V400H0Z"/><path d="M88 344V262L76 266L118 212L130 226V196H122L150 158L178 196H170V240L192 218L232 262L220 260V350Z"/><g fill="var(--b)"><path d="M144 208h12v18h-12ZM104 276h14v22h-14ZM190 276h14v22h-14ZM142 344V306a10 10 0 0 1 20 0V344ZM144 256h14v22h-14Z"/></g>${L("M40 352V282M40 306l-18 -20M40 296l16 -22M264 356V300M264 322l14 -18", 3)}`, "#232136", "#e6d9b8", 14],
  compass: ["Compass", `<circle cx="150" cy="134" r="88" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="150" cy="134" r="78" fill="none" stroke="currentColor" stroke-width="1"/>${turn(24, L("M150 56v7", 1.4), 150, 134)}<g opacity=".55" transform="rotate(45 150 134)"><path d="M150 82L160 124L202 134L160 144L150 186L140 144L98 134L140 124Z"/></g><path d="M150 38L164 120L246 134L164 148L150 230L136 148L54 134L136 120Z"/><circle cx="150" cy="134" r="8" fill="var(--b)"/>`, "#3f4a2c", "#f0dfb4", 76],
};
/* what suits a genre. The first line that fits counts */
const SUITS = [[/omegaverse|shifter/i, "paw moon forest"], [/erotica/i, "heart thorns smoke"], [/dark romance/i, "dagger thorns heart"], [/romantasy/i, "castle thorns blossom moon"], [/supernatural romance|paranormal/i, "moon thorns candle"], [/sci-?fi romance/i, "planet stars heart"], [/romance/i, "heart blossom thorns sun"], [/sci-?fi/i, "planet stars city"], [/dark fantasy/i, "castle candle dagger"], [/gothic/i, "house candle thorns"], [/horror/i, "house smoke candle"], [/mystery/i, "key candle house"], [/thriller/i, "dagger city smoke"], [/supernatural/i, "moon candle smoke"], [/magic(al)? realism/i, "blossom sun moon"], [/magic|witch/i, "stars candle moon"], [/fairy/i, "castle forest snow"], [/worldbuilding/i, "compass peaks waves"], [/fantasy/i, "castle crown peaks"], [/adventure/i, "compass waves peaks desert"], [/young adult/i, "sun city stars"], [/contemporary/i, "city sun blossom"], [/literary|non-?fiction/i, "frame plain waves"], [/^dark$/i, "dagger smoke thorns"]];
export const suits = (genre) => { const g = str(genre).trim(); return g ? (SUITS.find(([r]) => r.test(g))?.[1] || "").split(" ").filter(Boolean) : []; };
/* a project nobody chose a cover for wears one that suits its genre. Which one depends on the project, so two of them don't have to look alike. "No cover" leaves art empty, and that counts as a choice */
const byGenre = (p) => { if (p.cover || (p.art !== undefined && p.art !== null)) return ""; const l = suits(p.genre); return l.length ? asArt(l[[...str(p.id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % l.length]) : ""; };
const clean = (a) => { const [k, b, c] = str(a).split("|"), d = ARTS[k] ? k : "plain"; return { k: d, b: okColor(b, ARTS[d][2]), c: okColor(c, ARTS[d][3]) }; };
export const artOf = (p) => { const a = p.art || byGenre(p); return a ? clean(a) : null; };
export const asArt = (k, b, c) => [k, b || ARTS[k][2], c || ARTS[k][3]].join("|");
const drawn = new Map();
export const picture = (a) => {
  const k = [a.k, a.b, a.c].join("|"); if (drawn.has(k)) return drawn.get(k); if (drawn.size > 200) drawn.clear();
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="900" height="1200"><rect width="300" height="400" fill="${a.b}"/><g fill="${a.c}" color="${a.c}">${ARTS[a.k][1].replaceAll("var(--b)", a.b).replaceAll("var(--c2)", a.c)}</g></svg>`;
  drawn.set(k, "data:image/svg+xml," + encodeURIComponent(s)); return drawn.get(k);
};
/* what the shelf needs: a style for the button, and whether the title is printed on it */
export const coverOf = (p) => {
  const u = p.cover ? urlOf(p.cover) : ""; if (u) return { photo: true, style: `background-image:url(${u})`, title: p.titled === true, cls: p.titled ? " photo titled" : " photo" };
  const a = artOf(p); if (a && !p.cover) return { style: `background-image:url("${picture(a)}");color:${a.c};--at:${ARTS[a.k][4]}%`, title: true, cls: " drawn", light: a.k };
  return { style: "", title: true, cls: "" };
};
/* the same cover as a picture, for the files people download. photo: the picture somebody chose, if there is one */
export async function coverImage(p, photo, author) {
  const a = photo ? null : artOf(p); if (!a && !(photo && p.titled === true)) return null;
  const W = 1200, H = 1600, c = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = c.getContext("2d"), i = new Image(), face = getComputedStyle(document.documentElement).getPropertyValue("--face").trim() || "serif";
  await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = photo ? URL.createObjectURL(photo) : picture(a); }); const k = Math.max(W / i.width, H / i.height); g.drawImage(i, (W - i.width * k) / 2, (H - i.height * k) / 2, i.width * k, i.height * k);
  if (photo) { URL.revokeObjectURL(i.src); const s = g.createLinearGradient(0, H * 0.55, 0, H); s.addColorStop(0, "#0000"); s.addColorStop(1, "#000c"); g.fillStyle = s; g.fillRect(0, 0, W, H); }
  g.fillStyle = a ? a.c : "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  let size = 132, lines = []; const words = (str(p.title) || "Untitled").split(/\s+/), room = W * 0.74;
  for (; size > 40; size -= 6) { g.font = `700 ${size}px ${face}`; lines = [""]; for (const w of words) { const t = (lines.at(-1) + " " + w).trim(); if (g.measureText(t).width > room && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t; } if (lines.length <= 4 && lines.every((l) => g.measureText(l).width <= room)) break; }
  const mid = H * (a ? ARTS[a.k][4] / 100 : 0.8), step = size * 1.16; lines.forEach((l, n) => g.fillText(l, W / 2, mid + (n - (lines.length - 1) / 2) * step));
  if (author) { g.font = `500 46px ${face}`; g.fillText(author, W / 2, mid + (lines.length / 2) * step + 50, room); }
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
}
