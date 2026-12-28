/* The family tree's layout on its own: awkward families, and a few hundred made up ones. Run: node tests/tree.mjs */
import { layout, families, kinship, W, H } from "../src/tree.js";
import { writeFileSync } from "node:fs";
let bad = 0, n = 0; const ok = (t, v, m = "") => { if (!v) bad++; if (!v || t) console.log(v ? "  ok  " : " FAIL ", t, v ? "" : m); };
const T = (s) => s.trim().split(/\s*,\s*/).map((x) => { const [a, k, b] = x.split(" "); return { id: "t" + n++, a, b, type: { ">": "parent", "~>": "adopted", "=": "married", "-": "partner", "/": "ex", "~": "sibling" }[k] }; });
const ids = (t) => [...new Set(t.flatMap((x) => [x.a, x.b]))];
/* what must hold in every picture */
const check = (id, t) => {
  const L = layout(id, t), k = kinship(id, t), e = [], c = [...L.at];
  if (c.length !== id.length) e.push("someone is missing");
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const [p, q] = [c[i][1], c[j][1]]; if (Math.abs(p.x - q.x) < W + 12 && Math.abs(p.y - q.y) < H + 12) e.push(`${c[i][0]} and ${c[j][0]} overlap`); }
  for (const d of k.down) if (L.at.get(d.a).y + H >= L.at.get(d.b).y) e.push(`${d.a} isn't above ${d.b}`);
  for (const s of k.side) if (Math.abs(L.at.get(s.a).y - L.at.get(s.b).y) > 1) e.push(`${s.a} and ${s.b} aren't level`);
  /* no line runs through a card, and level lines never lie on each other */
  const flat = [], up = [];
  for (const p of L.paths) for (const m of p.d.matchAll(/M(-?[\d.]+) (-?[\d.]+)([VH])(-?[\d.]+)/g)) { const x = +m[1] + p.x, y = +m[2] + p.y, z = +m[4]; if (m[3] === "H") flat.push([Math.min(x, z + p.x), Math.max(x, z + p.x), y, p]); else up.push([x, Math.min(y, z + p.y), Math.max(y, z + p.y), p]); }
  for (const [i, q] of c) { for (const [x, a, b] of up) if (x > q.x + 2 && x < q.x + W - 2 && b > q.y + 2 && a < q.y + H - 2) e.push(`a line goes through ${i}`); for (const [a, b, y] of flat) if (y > q.y + 2 && y < q.y + H - 2 && b > q.x + 2 && a < q.x + W - 2) e.push(`a level line goes through ${i}`); }
  for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) if (flat[i][3] !== flat[j][3] && Math.abs(flat[i][2] - flat[j][2]) < 4 && Math.min(flat[i][1], flat[j][1]) - Math.max(flat[i][0], flat[j][0]) > 1) e.push("two lines lie on each other");
  /* everybody's line really arrives: from a child up along lines that touch, to its parents */
  const segs = [...up.map(([x, a, b, p]) => [x, a, x, b, p.c]), ...flat.map(([a, b, y, p]) => [a, y, b, y, p.c])], touch = (s, q) => s[4] === q[4] && s[0] <= q[2] + 1 && q[0] <= s[2] + 1 && s[1] <= q[3] + 1 && q[1] <= s[3] + 1, at = (i) => L.at.get(i);
  for (const d of k.down) { const c = at(d.b), p = at(d.a), go = segs.filter((s) => s[0] > c.x && s[0] < c.x + W && Math.abs(s[3] - c.y) < 2), seen = new Set(go); while (go.length) { const s = go.pop(); for (const q of segs) if (!seen.has(q) && touch(s, q)) { seen.add(q); go.push(q); } } if (![...seen].some((s) => (s[0] > p.x && s[0] < p.x + W && Math.abs(s[1] - p.y - H) < 2) || (Math.abs(s[1] - p.y - H / 2) < 2 && flat.some((f) => Math.abs(f[2] - s[1]) < 2 && f[0] <= s[0] + 1 && f[1] >= s[0] - 1 && (Math.abs(f[0] - p.x - W) < 3 || Math.abs(f[1] - p.x) < 3))))) e.push(`no line from ${d.a} to ${d.b}`); }
  let cross = 0; for (const u of up) for (const f of flat) if (u[3].c !== f[3].c && u[0] > f[0] + 1 && u[0] < f[1] - 1 && f[2] > u[1] + 1 && f[2] < u[2] - 1) cross++;
  return { L, e: [...new Set(e)], cross };
};
const pic = [];
const one = (name, s, more = () => true, extra = []) => { const t = T(s), id = [...ids(t), ...extra], r = check(id, t); ok(`${name} (${r.cross} crossings)`, !r.e.length && more(r, t, id), r.e.join("; ") || "special check"); pic.push([name, r.L]); };
const X = (r, i) => r.L.at.get(i).x, next = (r, a, b) => Math.abs(X(r, a) - X(r, b)) < W + 90;
one("the family from the screenshot", "Nicholas > Niki, Maki > Niki, Nicholas > Yeonjun, Maki > Yeonjun, Luna > Kai, Leo > Kai, Niki - Yeonjun, Yeonjun - Kai", (r, t, id) => { const f = families(id, t); return !r.cross && next(r, "Nicholas", "Maki") && next(r, "Luna", "Leo") && Math.abs(X(r, "Yeonjun") - X(r, "Kai")) < W + 180 && f.length === 2 && f.some((x) => x.ids.length === 4 && x.ids.includes("Luna") && !x.ids.includes("Maki")); }, ["NoName"]);
one("three generations", "Gran = Gramps, Gran > Mum, Gramps > Mum, Gran > Uncle, Gramps > Uncle, Mum = Dad, Mum > A, Dad > A, Mum > B, Dad > B, Mum > C, Dad > C, Uncle > Cousin", (r) => !r.cross);
one("married three times", "H = W1, H / W2, H - W3, H > a, W1 > a, H > b, W2 > b, H > c, W3 > c", (r) => r.L.knots.length === 3);
one("adopted, with birth parents", "Ma = Pa, Ma > Kid, Pa > Kid, Ad = Op, Ad ~> Kid, Op ~> Kid, Ad > Own, Op > Own");
one("a mother and a stepfather who adopted", "Ma = Step, Ma > K, Step ~> K, Ma > K2, Step > K2");
one("brothers and sisters without parents", "A ~ B, B ~ C, C = D, C > E, D > E");
one("two brothers marry two sisters", "P > b1, Q > b1, P > b2, Q > b2, R > s1, S > s1, R > s2, S > s2, b1 = s1, b2 = s2, b1 > k1, s1 > k1, b2 > k2, s2 > k2");
one("an aunt marries her nephew", "G > A, G > B, B > C, A = C", (r) => !r.L.odd.length);
one("someone as their own grandparent", "A > B, B > C, C > A", (r) => r.L.odd.length === 1);
one("grandparent as adoptive parent", "G > M, M > K, G ~> K");
one("many children", "M = F, " + Array.from({ length: 9 }, (_, i) => `M > k${i}, F > k${i}`).join(", "), (r) => !r.cross);
one("a married line of four families", "A > a, B > a, C > c, D > c, a = c, a > x, c > x, E > e, F > e, x = e, x > z, e > z, I > i, J > i, z = i");
/* a link entered the wrong way round: the marriage and the other children stay right, whichever was entered first */
const base = "Y > Nich, Niki > Nich, Y > Maki, Maki > Niki, Y = Niki".split(", "); let turned = 0, tried = 0; const perm = (l) => (l.length < 2 ? [l] : l.flatMap((x, i) => perm([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])));
for (const p of perm(base)) { tried++; const q = T(p.join(", ")), i = ids(q), r = check(i, q), o = r.L.odd; if (!r.e.length && o.length === 1 && o[0].a === "Maki" && o[0].b === "Niki" && next(r, "Y", "Niki") && r.L.at.get("Maki").y > r.L.at.get("Y").y) turned++; }
ok(`the second screenshot: the wrong link is found in every order (${turned} of ${tried})`, turned === tried);
one("the right link added next to the wrong one", "Y > Nich, Niki > Nich, Y > Maki, Maki > Niki, Niki > Maki, Y = Niki", (r) => r.L.odd.length === 1 && r.L.odd[0].a === "Maki" && next(r, "Y", "Niki"));
one("the second screenshot, put right", "Y > Nich, Niki > Nich, Y > Maki, Niki > Maki, Y = Niki", (r) => !r.cross && !r.L.odd.length && next(r, "Y", "Niki"));
one("together with a friend's father", "F > S, S - G, F = G", (r) => !r.L.odd.length && r.L.knots.length === 2);
/* made up families */
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); let worst = 0, all = 0, crossings = 0, fails = 0; const t0 = performance.now();
for (let q = 0; q < 300; q++) {
  const id = [], t = [], tie = (a, type, b) => t.push({ id: "r" + n++, a, b, type }), born = () => { const i = "p" + id.length; id.push(i); return i; }; let gen = Array.from({ length: 2 + ((rnd() * 5) | 0) }, born);
  for (let g = 0; g < 1 + ((rnd() * 4) | 0); g++) { const kids = [], free = [...gen]; while (free.length) { const a = free.shift(), b = rnd() < 0.5 && free.length ? free.splice((rnd() * free.length) | 0, 1)[0] : rnd() < 0.5 ? born() : null; if (b && rnd() < 0.8) tie(a, rnd() < 0.6 ? "married" : rnd() < 0.7 ? "partner" : "ex", b); for (let c = (rnd() * 3.6) | 0; c > 0 && id.length < 45; c--) { const k = born(); kids.push(k); tie(a, rnd() < 0.9 ? "parent" : "adopted", k); if (b) tie(b, "parent", k); } if (rnd() < 0.08 && kids.length) tie(a, "adopted", kids[0]); } if (!kids.length) break; gen = kids; }
  if (rnd() < 0.2 && id.length > 3) tie(id[0], "sibling", id[1]);
  const s = performance.now(), r = check(id, t); worst = Math.max(worst, performance.now() - s); all += id.length; crossings += r.cross; if (r.e.length) { fails++; if (fails < 4) console.log("   ", q, r.e.slice(0, 3).join("; ")); }
  const again = layout(id, t); if (JSON.stringify([...again.at]) !== JSON.stringify([...r.L.at])) { fails++; console.log("    not the same twice"); } if (q < 3) pic.push(["made up " + q, r.L]);
}
ok(`300 made up families, ${all} people, ${crossings} crossings, slowest ${worst.toFixed(0)} ms, ${((performance.now() - t0) / 1000).toFixed(0)} s`, !fails && worst < 1500, fails + " wrong");
if (process.argv[2]) writeFileSync(process.argv[2], `<body style="font:14px sans-serif;margin:20px">${pic.map(([t, L]) => `<h3>${t}</h3><svg width="${L.w + 20}" height="${L.h + 20}" style="overflow:visible">${L.paths.map((p) => `<path transform="translate(${p.x} ${p.y})" d="${p.d}" fill="none" stroke="${p.c}" stroke-width="2.5" ${p.dash ? 'stroke-dasharray="7 6"' : ""}/>`).join("")}${[...L.at].map(([i, p]) => `<rect x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="14" fill="#f7f7f7" stroke="#bbb"/><text x="${p.x + W / 2}" y="${p.y + H / 2}" text-anchor="middle">${i}</text>`).join("")}${L.knots.map((k) => `<circle cx="${k.x}" cy="${k.y}" r="13" fill="#fff" stroke="#c2255c" stroke-width="2"/>`).join("")}</svg>`).join("")}`);
console.log(bad ? "\nNOT GOOD" : "\nAll good"); process.exit(bad ? 1 : 0);
