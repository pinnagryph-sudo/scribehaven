/* Draws a family tree: who stands where, and which way the lines go. Knows nothing about the app, only people (ids, in order) and ties ({id, a, b, type}).
   Parents stand above their children, couples side by side, and all children of a couple hang from one line. The same family always gives the same picture. */
export const W = 132, H = 118;
const PAIR = 64, SIB = 28, APART = 52, LANE = 16, HUES = ["#2b8a3e", "#1c7ed6", "#c2410c", "#7048e8", "#0b7285", "#a61e4d", "#8a6100", "#495057"];
const DOWN = new Set(["parent", "adopted"]), COUPLE = new Set(["married", "engaged", "partner", "ex"]);
/* brothers and sisters of any kind stand side by side */
export const SIBS = new Set(["sibling", "twin", "half", "step"]);
export const FAMILY = new Set([...DOWN, ...COUPLE, ...SIBS]);
const groups = (l) => { const up = new Map(l.map((x) => [x, x])), f = (x) => { while (up.get(x) !== x) x = up.get(x); return x; }; return { f, join: (a, b) => up.set(f(b), f(a)), up }; };

/* Sorts the ties. "down" and "side" make the tree. "odd" are parents that can't be right next to the rest, most often because they were entered the wrong way round.
   "far" are couples from different generations: nothing is wrong with them, they only can't stand side by side. */
export function kinship(ids, ties) {
  const on = new Set(ids), l = ties.filter((t) => on.has(t.a) && on.has(t.b) && t.a !== t.b && FAMILY.has(t.type)), side = [], odd = [], far = [], g = groups(ids); let down = [];
  const loops = () => { const next = new Map(); for (const t of down) { const a = g.f(t.a), b = g.f(t.b); if (a === b) return true; (next.get(a) || next.set(a, new Set()).get(a)).add(b); } const seen = new Map(), go = (n) => { if (seen.has(n)) return seen.get(n); seen.set(n, true); for (const m of next.get(n) || []) if (go(m)) return true; seen.set(n, false); return false; }; return [...next.keys()].some(go); };
  /* whoever has several children, alone or as a couple, is more likely to be a parent than somebody with a single one */
  const brood = new Map(ids.map((i) => [i, new Set()])), mate = new Map(ids.map((i) => [i, new Set()])); for (const t of l) if (DOWN.has(t.type)) brood.get(t.a).add(t.b); else if (COUPLE.has(t.type)) { mate.get(t.a).add(t.b); mate.get(t.b).add(t.a); }
  const sure = new Map(l.map((t) => [t, (t.ok ? 1000 : 0) + brood.get(t.a).size + [...mate.get(t.a)].reduce((s, m) => s + brood.get(m).size + (brood.get(m).has(t.b) ? 3 : 0), 0)])), have = new Set();
  for (const t of l.filter((x) => DOWN.has(x.type))) { const k = t.a + ">" + t.b; if (have.has(k)) continue; have.add(k); down.push(t); if (loops()) { down.pop(); odd.push({ ...t, loop: true }); } }
  /* married to one's own grandparent: one of the links between the two is the mistake, unless somebody said it is right */
  const path = (a, b) => { const from = new Map([[a, null]]), q = [a]; while (q.length) { const x = q.shift(); if (x === b) { const r = []; for (let y = b; from.get(y); y = from.get(y).a) r.push(from.get(y)); return r; } for (const t of down) if (t.a === x && !from.has(t.b)) { from.set(t.b, t); q.push(t.b); } } return null; };
  const couples = l.filter((t) => COUPLE.has(t.type));
  for (const t of couples) for (let p; (p = path(t.a, t.b) || path(t.b, t.a)) && p.some((x) => !x.ok); ) { const w = p.filter((x) => !x.ok).sort((x, y) => sure.get(x) - sure.get(y))[0]; down = down.filter((x) => x !== w); odd.push(w); }
  /* with that mistake out of the way, a link that was refused before may be the right one */
  for (const o of odd.filter((x) => x.loop)) { const t = l.find((x) => x.id === o.id); down.push(t); if (loops() || couples.some((c) => (path(c.a, c.b) || path(c.b, c.a) || []).includes(t))) down.pop(); else odd.splice(odd.indexOf(o), 1); }
  const place0 = new Map(l.map((t, i) => [t, i])); down.sort((x, y) => place0.get(x) - place0.get(y));
  for (const t of [...couples, ...l.filter((x) => SIBS.has(x.type))]) { const was = new Map(g.up); g.join(t.a, t.b); if (loops()) { g.up.clear(); was.forEach((v, k) => g.up.set(k, v)); far.push(t); } else side.push(t); }
  const parents = new Map(ids.map((i) => [i, []])), kids = new Map(ids.map((i) => [i, []])), mates = new Map(ids.map((i) => [i, new Map()])), sibs = new Map(ids.map((i) => [i, new Set()]));
  for (const t of down) { parents.get(t.b).push(t); kids.get(t.a).push(t.b); }
  for (const t of side) { const m = COUPLE.has(t.type) ? mates : null; if (m) { const best = (x, y) => { const o = m.get(x).get(y); if (!o || o.type === "ex") m.get(x).set(y, t); }; best(t.a, t.b); best(t.b, t.a); } else { sibs.get(t.a).add(t.b); sibs.get(t.b).add(t.a); } }
  /* children of the same parents belong to one union. More than two parents: birth parents and adoptive parents apart, couples together */
  const unions = new Map(), place = new Map(ids.map((id, i) => [id, i]));
  for (const c of ids) {
    const p = parents.get(c); if (!p.length) continue;
    const split = p.length <= 2 ? [p] : [p.filter((t) => t.type === "parent"), p.filter((t) => t.type === "adopted")].flatMap((q) => { const left = [...q], r = []; while (left.length) { const x = left.shift(); let j = left.findIndex((y) => mates.get(x.a).has(y.a)); if (j < 0 && left.length && !left.some((y) => mates.get(y.a).size)) j = 0; r.push(j < 0 ? [x] : [x, ...left.splice(j, 1)]); } return r; });
    for (const q of split) { const who = q.map((t) => t.a).sort((a, b) => place.get(a) - place.get(b)), k = who.join("+"); if (!unions.has(k)) unions.set(k, { k, parents: who, kids: [], dash: new Set() }); const u = unions.get(k); u.kids.push(c); if (q.every((t) => t.type === "adopted")) u.dash.add(c); }
  }
  return { ids, g, down, side, odd, far, parents, kids, mates, sibs, unions: [...unions.values()], place };
}

/* ---- which families there are ----
   A family starts with the people nobody is above: a couple, or brothers and sisters. It goes down from there, and partners come along without their own parents. */
export function families(ids, ties) {
  const k = kinship(ids, ties), top = (i) => !k.parents.get(i).length, g = groups(ids);
  for (const u of k.unions) if (u.parents.length > 1 && u.parents.every(top)) for (const p of u.parents) g.join(u.parents[0], p);
  for (const t of k.side) if (top(t.a) && top(t.b)) g.join(t.a, t.b);
  const by = new Map(); for (const i of ids) if (top(i)) { const f = g.f(i); (by.get(f) || by.set(f, []).get(f)).push(i); }
  return [...by.values()].filter((r) => r.length > 1 || k.unions.some((u) => u.parents.includes(r[0]) && u.parents.every(top))).map((roots) => ({ roots, ids: line(k, roots) }));
}
export function line(k, roots) {
  const blood = new Set(), all = new Set(), go = (i) => { if (blood.has(i) || !k.kids.has(i)) return; blood.add(i); all.add(i); k.kids.get(i).forEach(go); k.sibs.get(i).forEach(go); };
  roots.forEach(go);
  for (const i of blood) { for (const m of k.mates.get(i).keys()) all.add(m); for (const t of k.far) if (!SIBS.has(t.type) && (t.a === i || t.b === i)) { all.add(t.a); all.add(t.b); } for (const u of k.unions) if (u.parents.includes(i)) u.parents.forEach((p) => all.add(p)); }
  return k.ids.filter((i) => all.has(i));
}

/* ---- where everybody stands ---- */
/* keeps the order and the distances, and otherwise puts everyone as near as possible to where they want to be */
const settle = (want, weight, gap) => {
  const off = [0]; for (let i = 1; i < want.length; i++) off[i] = off[i - 1] + gap[i - 1];
  const b = []; want.forEach((w, i) => { b.push({ v: w - off[i], w: weight[i], n: 1 }); while (b.length > 1 && b.at(-2).v > b.at(-1).v) { const y = b.pop(), x = b.pop(), s = x.w + y.w; b.push({ v: (x.v * x.w + y.v * y.w) / s, w: s, n: x.n + y.n }); } });
  const r = []; for (const x of b) for (let i = 0; i < x.n; i++) r.push(x.v + off[r.length]); return r;
};
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;

function block(ids, k, color) {
  const mine = new Set(ids), unions = k.unions.filter((u) => u.kids.some((c) => mine.has(c)));
  /* generations */
  const G = [...new Set(ids.map(k.g.f))], gen = new Map(G.map((x) => [x, 0])), down = k.down.filter((t) => mine.has(t.a)).map((t) => [k.g.f(t.a), k.g.f(t.b)]);
  for (let n = 0, go = true; go && n <= G.length; n++) { go = false; for (const [a, b] of down) if (gen.get(b) <= gen.get(a)) { gen.set(b, gen.get(a) + 1); go = true; } }
  const under = new Set(down.map((d) => d[1])); for (const x of G) if (!under.has(x)) { const c = down.filter((d) => d[0] === x).map((d) => gen.get(d[1])); if (c.length) gen.set(x, Math.min(...c) - 1); }
  const low = Math.min(...gen.values()), row = new Map(ids.map((i) => [i, gen.get(k.g.f(i)) - low])), rows = Array.from({ length: Math.max(...row.values()) + 1 }, () => []);
  /* a line that passes a whole generation keeps a narrow place free there */
  const chains = [], thin = (id, r) => { row.set(id, r); return id; };
  for (const u of unions) {
    u.at = Math.max(...u.parents.map((p) => row.get(p)));
    u.from = u.parents.map((p) => { const c = [p]; for (let r = row.get(p) + 1; r <= u.at; r++) c.push(thin(`~${u.k}^${p}^${r}`, r)); if (c.length > 1) chains.push({ u, c }); return c.at(-1); });
    u.to = u.kids.map((q) => { const c = []; for (let r = u.at + 1; r < row.get(q); r++) c.push(thin(`~${u.k}_${q}_${r}`, r)); c.push(q); if (c.length > 1) chains.push({ u, c, dash: u.dash.has(q) }); return c[0]; });
  }
  /* a first order: everyone next to their partner, children in the order they were added */
  const seen = new Set(), put = (i) => { if (!seen.has(i)) { seen.add(i); rows[row.get(i)].push(i); } };
  const visit = (i) => { if (seen.has(i)) return; put(i); const m = [...k.mates.get(i).keys()]; for (const u of unions) if (u.parents.includes(i)) m.push(...u.parents); for (const x of m) if (row.get(x) === row.get(i)) put(x); for (const x of [i, ...m]) for (const u of unions) if (u.parents.includes(x)) { u.from.forEach(put); u.to.forEach(put); u.kids.forEach(visit); } for (const x of m) if (k.parents.get(x).length === 0) visit(x); k.sibs.get(i).forEach(visit); };
  ids.filter((i) => !k.parents.get(i).length).forEach(visit); ids.forEach(visit); chains.forEach((c) => c.c.forEach(put));
  /* then it is improved: fewer crossings, partners and brothers and sisters together */
  const pairs = []; for (const [a, m] of k.mates) if (mine.has(a)) for (const [b, t] of m) if (k.place.get(a) < k.place.get(b) && row.get(a) === row.get(b)) pairs.push([a, b, t]);
  for (const u of unions) if (u.from.length === 2 && !pairs.some(([a, b]) => u.from.includes(a) && u.from.includes(b))) pairs.push([u.from[0], u.from[1], null]);
  const bands = k.side.filter((t) => SIBS.has(t.type) && mine.has(t.a) && row.get(t.a) === row.get(t.b)), hops = chains.flatMap(({ c }) => c.slice(1).map((x, i) => [c[i], x]));
  const cost = () => {
    const x = new Map(); rows.forEach((r) => r.forEach((i, n) => x.set(i, n - (r.length - 1) / 2)));
    const segs = rows.map(() => []); let s = 0;
    for (const u of unions) { const c = mean(u.from.map((i) => x.get(i))), t = u.to.map((i) => x.get(i)); for (const y of t) { segs[u.at].push([c, y, u]); s += Math.abs(c - y) * 0.15; } s += Math.abs(c - mean(t)) * 0.6; const l = Math.min(...t), h = Math.max(...t); s += (h - l + 1 - t.length) * 2; for (let i = 1; i < t.length; i++) if (t[i] < t[i - 1]) s += 0.4; }
    for (const [a, b] of hops) { segs[row.get(a)].push([x.get(a), x.get(b), null]); s += Math.abs(x.get(a) - x.get(b)) * 0.4; }
    for (const [a, b] of pairs) s += (Math.abs(x.get(a) - x.get(b)) - 1) * 9;
    for (const t of bands) s += (Math.abs(x.get(t.a) - x.get(t.b)) - 1) * 1.5;
    for (const l of segs) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const p = l[i], q = l[j]; if (p[2] && p[2] === q[2]) continue; if ((p[0] - q[0]) * (p[1] - q[1]) < 0) s += 6; }
    return s;
  };
  let best = cost(), left = ids.length > 120 ? 4000 : 30000;
  for (let go = true; go && left > 0; ) {
    go = false;
    for (const r of rows) for (let n = 1; n <= Math.min(4, r.length - 1); n++) for (let i = 0; i + n <= r.length && left > 0; i++) for (let j = 0; j + n <= r.length && left > 0; j++) for (const turn of n > 1 ? [0, 1] : [0]) {
      if (i === j && !turn) continue; const was = [...r], cut = r.splice(i, n); if (turn) cut.reverse(); r.splice(j, 0, ...cut); left--; const c = cost();
      if (c < best - 1e-6) { best = c; go = true; } else r.splice(0, r.length, ...was);
    }
  }
  /* distances, then everybody pulls towards their parents and their children until it is quiet */
  const isThin = (i) => i[0] === "~" && !mine.has(i), near = new Set(pairs.map(([a, b]) => a + "|" + b)), sameUp = (a, b) => unions.some((u) => u.to.includes(a) && u.to.includes(b));
  const gap = rows.map((r) => r.slice(1).map((b, i) => { const a = r[i], t = isThin(a) + isThin(b); return t === 2 ? 26 : t ? W / 2 + 26 : W + (near.has(a + "|" + b) || near.has(b + "|" + a) ? PAIR : sameUp(a, b) ? SIB : APART); }));
  const x = new Map(); rows.forEach((r, n) => { let p = 0; r.forEach((i, j) => { x.set(i, p); p += gap[n][j] || 0; }); });
  const X = (i) => x.get(i), mid = (l) => { const v = l.map(X); return (Math.min(...v) + Math.max(...v)) / 2; };
  for (let n = 0; n < 90; n++) for (let q = 0; q < rows.length; q++) {
    const r = n % 2 ? rows.length - 1 - q : q, pull = new Map(rows[r].map((i) => [i, [[X(i), 0.05]]]));
    for (const u of unions) { const d = mid(u.to) - mean(u.from.map(X)); if (u.at === r) u.from.forEach((i) => pull.get(i).push([X(i) + d, 1])); if (u.at + 1 === r) u.to.forEach((i) => pull.get(i).push([X(i) - d, 1])); }
    for (const [a, b] of hops) { if (row.get(a) === r) pull.get(a).push([X(b), isThin(a) ? 3 : 0.5]); if (row.get(b) === r) pull.get(b).push([X(a), isThin(b) ? 3 : 0.5]); }
    for (const [a, b] of pairs) if (row.get(a) === r && Math.abs(rows[r].indexOf(a) - rows[r].indexOf(b)) === 1) { const s = X(a) < X(b) ? W + PAIR : -W - PAIR; pull.get(a).push([X(b) - s, 2]); pull.get(b).push([X(a) + s, 2]); }
    const w = rows[r].map((i) => pull.get(i).reduce((s, p) => s + p[1], 0)), v = rows[r].map((i, j) => pull.get(i).reduce((s, p) => s + p[0] * p[1], 0) / w[j]);
    settle(v, w, gap[r]).forEach((p, j) => x.set(rows[r][j], p));
  }
  const left0 = Math.min(...ids.map((i) => X(i))) - W / 2; for (const [i, v] of x) x.set(i, Math.round(v - left0));

  /* ---- the lines ----
     Every couple has one level line between two generations. Lines that would lie on each other get levels of their own. */
  const next = (a, b) => { const r = rows[row.get(a)]; return row.get(a) === row.get(b) && Math.abs(r.indexOf(a) - r.indexOf(b)) === 1; };
  const gaps = Array.from({ length: rows.length + 1 }, () => []), links = [], knots = [];
  const bus = (r, o) => { gaps[r + 1].push(o); return o; };
  const upper = new Map(), lower = new Map(), port = (m, i, o) => { (m.get(i) || m.set(i, []).get(i)).push(o); return { i, o, m }; };
  for (const u of unions) {
    const c = color(u.k), mates = u.from.length === 2 && next(...u.from) && !u.from.some(isThin);
    const o = { c, u }; o.tops = mates ? [{ x: mean(u.from.map(X)), mid: true }] : u.from.map((i) => port(lower, i, o)); o.ends = u.to.map((i) => ({ ...port(upper, i, o), dash: u.dash.has(i) || (isThin(i) && [...u.dash].some((q) => i.startsWith(`~${u.k}_${q}_`))) })); bus(u.at, o);
    if (mates) links.push({ a: u.from[0], b: u.from[1], c: k.mates.get(u.from[0]).has(u.from[1]) ? null : c });
  }
  for (const { u, c, dash } of chains) c.slice(1).forEach((b, i) => { const a = c[i]; if (i === 0 && !isThin(a) && row.get(a) === u.at) return; const o = { c: color(u.k) }; o.tops = [port(lower, a, o)]; o.ends = [{ ...port(upper, b, o), dash }]; bus(row.get(a), o); });
  for (const [a, b, t] of pairs) { if (!t) continue; if (next(a, b)) { const l = links.find((y) => (y.a === a && y.b === b) || (y.a === b && y.b === a)); if (l) l.t = t; else links.push({ a, b, t }); } else if (gaps.flat().some((o) => o.u?.from.length === 2 && o.u.from.includes(a) && o.u.from.includes(b) && (o.t = t))) continue; else { const o = { c: "#c2255c", t, dashed: t.type === "ex" }; o.tops = [port(lower, a, o), port(lower, b, o)]; o.ends = []; bus(row.get(a), o); } }
  /* brothers and sisters whose parents aren't in the picture hang from a line of their own */
  const s = groups(ids); let any = false; for (const t of bands) if (!unions.some((u) => u.kids.includes(t.a) && u.kids.includes(t.b))) { s.join(t.a, t.b); any = true; }
  if (any) { const by = new Map(); for (const i of ids) { const f = s.f(i); (by.get(f) || by.set(f, []).get(f)).push(i); } for (const l of by.values()) if (l.length > 1) { const o = { c: "#0b7285", tops: [] }; o.ends = l.map((i) => port(upper, i, o)); bus(row.get(l[0]) - 1, o); } }
  /* several lines at one card stand next to each other */
  const wide = (o) => { const v = [...o.tops, ...o.ends].map((p) => p.x ?? X(p.i)); return mean(v); };
  for (const m of [upper, lower]) for (const [i, l] of m) { l.sort((a, b) => wide(a) - wide(b)); l.at = l.map((_, n) => X(i) + (isThin(i) ? 0 : (n - (l.length - 1) / 2) * Math.min(26, 80 / l.length))); }
  for (const l of gaps) for (const o of l) for (const p of [...o.tops, ...o.ends]) if (p.i) { const q = p.m.get(p.i); p.x = Math.round(q.at[q.indexOf(o)]); }
  /* somebody almost right below gets a straight line. It may leave the card a little beside its middle */
  for (const l of gaps) for (const o of l) if (o.tops.length === 1 && o.ends.length === 1) { const [t] = o.tops, [e] = o.ends, d = Math.abs(t.x - e.x), free = (p) => p.i && !isThin(p.i) && p.m.get(p.i).length === 1; if (d && d <= 46) { if (free(t)) t.x = e.x; else if (free(e)) e.x = t.x; } }
  const heights = gaps.map((l, g) => {
    for (const o of l) { const v = [...o.tops, ...o.ends].map((p) => p.x); o.l = Math.min(...v); o.r = Math.max(...v); }
    const over = (a, b) => { let n = 0; for (const e of a.ends) { if (e.x > b.l - 3 && e.x < b.r + 3) n += 1; for (const t of b.tops) if (Math.abs(e.x - t.x) < 7) n += 6; } for (const t of b.tops) if (t.x > a.l - 3 && t.x < a.r + 3) n += 1; return n; };
    l.sort((a, b) => a.l - b.l || a.r - b.r);
    for (let n = 0, go = true; go && n < l.length + 2; n++) { go = false; for (let i = 0; i < l.length; i++) for (let j = 0; j < l.length; j++) { if (i === j) continue; const t = [...l], [m] = t.splice(i, 1); t.splice(j, 0, m); const sum = (q) => { let v = 0; for (let y = 0; y < q.length; y++) for (let z = y + 1; z < q.length; z++) v += over(q[y], q[z]); return v; }; if (l.length < 30 && sum(t) < sum(l)) { l.splice(0, l.length, ...t); go = true; } } }
    let most = -1; l.forEach((o, i) => { o.lane = 0; for (let j = 0; j < i; j++) if (o.l < l[j].r + 14 && l[j].l < o.r + 14) o.lane = Math.max(o.lane, l[j].lane + 1); most = Math.max(most, o.lane); });
    return g === 0 || g === rows.length ? (l.length ? 34 + most * LANE : 0) : Math.max(76, 60 + most * LANE);
  });
  const tops = []; let y = heights[0]; rows.forEach((_, r) => { tops[r] = y; y += H + heights[r + 1]; });
  const paths = [], mark = (t, px, py) => knots.push({ id: t.id, type: t.type, x: px, y: py });
  gaps.forEach((l, g) => { const from = g ? tops[g - 1] + H : 0, to = g < rows.length ? tops[g] : y; for (const o of l) {
    const ly = Math.round((g === 0 ? to - 20 - o.lane * LANE : from + (g === rows.length ? 20 : 32) + o.lane * LANE)); let solid = "", dash = "";
    for (const t of o.tops) solid += `M${t.x} ${t.mid ? from - H / 2 : from}V${ly}`; for (const e of o.ends) { const d = `M${e.x} ${ly}V${to}`; e.dash ? (dash += d) : (solid += d); }
    if (o.r - o.l > 0) solid += `M${o.l} ${ly}H${o.r}`;
    if (o.dashed) { dash = solid; solid = ""; } if (solid) paths.push({ d: solid, c: o.c }); if (dash) paths.push({ d: dash, c: o.c, dash: true });
    if (o.t) mark(o.t, (o.l + o.r) / 2, ly);
  } });
  /* a line that passes a generation goes on beside the cards there */
  for (const { u, c, dash } of chains) for (const i of c) if (isThin(i)) paths.push({ d: `M${X(i)} ${tops[row.get(i)]}V${tops[row.get(i)] + H}`, c: color(u.k), dash });
  for (const { a, b, c, t } of links) { const [l, r] = X(a) < X(b) ? [a, b] : [b, a], ly = tops[row.get(a)] + H / 2; paths.push({ d: `M${X(l) + W / 2} ${ly}H${X(r) - W / 2}`, c: t ? "#c2255c" : c, dash: t?.type === "ex" }); if (t) mark(t, (X(l) + X(r)) / 2, ly); }
  return { at: new Map(ids.map((i) => [i, { x: X(i) - W / 2, y: tops[row.get(i)] }])), paths, knots, w: Math.max(...ids.map((i) => X(i))) + W / 2, h: y, rows: row };
}

/* several families next to each other, and whoever has no family below them */
export function layout(ids, ties, wide = 1500) {
  const k = kinship(ids, ties), g = groups(ids); for (const t of [...k.down, ...k.side]) g.join(t.a, t.b);
  const by = new Map(); for (const i of ids) { const f = g.f(i); (by.get(f) || by.set(f, []).get(f)).push(i); }
  const colors = new Map(), color = (u) => { if (!colors.has(u)) colors.set(u, HUES[colors.size % HUES.length]); return colors.get(u); };
  const at = new Map(), paths = [], knots = [], loose = [...by.values()].filter((l) => l.length === 1).flat(); let x = 0, y = 0, tall = 0, w = 0;
  for (const l of by.values()) { if (l.length < 2) continue; const b = block(l, k, color); if (x && x + b.w > wide) { x = 0; y += tall + 90; tall = 0; } const X = x, Y = y; b.at.forEach((p, i) => at.set(i, { x: p.x + X, y: p.y + Y })); b.paths.forEach((p) => paths.push({ ...p, x: X, y: Y })); b.knots.forEach((n) => knots.push({ ...n, x: n.x + X, y: n.y + Y })); x += b.w + 110; tall = Math.max(tall, b.h); w = Math.max(w, X + b.w); }
  let h = y + tall, looseY = null;
  if (loose.length) { if (at.size) { looseY = h + 54; h += 96; } const n = Math.max(3, Math.min(loose.length, Math.floor((Math.max(w, 700) + SIB) / (W + SIB)))); loose.forEach((i, q) => { at.set(i, { x: (q % n) * (W + SIB), y: h + ((q / n) | 0) * (H + SIB) }); }); w = Math.max(w, Math.min(n, loose.length) * (W + SIB) - SIB); h += Math.ceil(loose.length / n) * (H + SIB) - SIB; }
  /* couples from different generations: a curve behind the cards, with its heart where there is room */
  for (const t of k.far) {
    const a = at.get(t.a), b = at.get(t.b), ax = a.x + W / 2, ay = a.y + H / 2, bx = b.x + W / 2, by = b.y + H / 2, d = Math.hypot(bx - ax, by - ay) || 1, cx = (ax + bx) / 2 + ((by - ay) / d) * 110, cy = (ay + by) / 2 - ((bx - ax) / d) * 110, c = SIBS.has(t.type) ? "#0b7285" : "#c2255c";
    const on = (q) => [(1 - q) ** 2 * ax + 2 * q * (1 - q) * cx + q * q * bx, (1 - q) ** 2 * ay + 2 * q * (1 - q) * cy + q * q * by], hit = ([x, y]) => [...at.values()].some((p) => x > p.x - 18 && x < p.x + W + 18 && y > p.y - 18 && y < p.y + H + 18);
    paths.push({ d: `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`, c, dash: true, x: 0, y: 0 }); if (!SIBS.has(t.type)) { const p = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82].map(on).find((q) => !hit(q)) || on(0.5); knots.push({ id: t.id, type: t.type, x: Math.round(p[0]), y: Math.round(p[1]) }); }
  }
  return { at, paths, knots, w, h, looseY, loose, odd: k.odd };
}
