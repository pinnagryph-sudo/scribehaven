/* First and last names, and who belongs to a last name.
   `name` stays the whole name, as it always was. `first`, `last` and `swap` (last name in front) count only while they still add up to it. Otherwise they are worked out from the name. */
import { sp, ui, list, get, put, str } from "./store.js";

const TITLE = /^(the|lord|lady|sir|dame|king|queen|prince|princess|duke|duchess|count|countess|baron|baroness|emperor|empress|captain|commander|general|dr|doctor|mr|mrs|ms|miss|mx|professor|father|mother|brother|sister|uncle|aunt|old|young|saint)\.?$/i;
const SMALL = /^(van|von|de|der|den|del|della|di|da|dos|du|la|le|al|bin|ibn|ben|el|ter|af|av|st\.?)$/i;
/* last names that usually stand in front. Those that are first names elsewhere (Lee, Song, Kai) are left out: there a tick in the box says it */
const FRONT = new Set("kim park choi jung jeong kang yoon jang lim shin seo kwon hwang ahn hong ryu jeon ko moon yang bae baek heo nam noh ha joo cha woo koo byun gong bang pyo eom chae yeo jin ji son sohn wang li zhang liu chen huang zhao wu zhou xu sun ma zhu hu guo lin luo zheng liang xie tang deng xiao feng cheng peng pan yu jiang cai nguyen tran pham sato suzuki takahashi tanaka watanabe ito yamamoto nakamura kobayashi kato yoshida yamada sasaki".split(" "));
/* last names that are also small everyday words don't light up on their own */
const PLAIN = new Set("an oh so do he no in my we you yes may will is it as at to on or if go hi ah the and but her his she they".split(" "));
export const flat = (s) => str(s).trim().toLowerCase().replace(/[\u2010\u2011\u2013]/g, "-");
const join = (f, l, swap) => (swap ? [l, f] : [f, l]).map((x) => str(x).trim()).filter(Boolean).join(" ");
const halves = (l) => flat(l).split("-").filter(Boolean);

let sure = { at: 0, s: new Set() };
/* what people wrote into “Last name” themselves helps with the others */
const told = () => { if (Date.now() - sure.at > 1500) sure = { at: Date.now(), s: new Set(list(sp.cast).filter((c) => c.last && join(c.first, c.last, c.swap) === str(c.name).trim()).map((c) => flat(c.last))) }; return sure.s; };
export const parts = (c) => {
  const name = str(c?.name).trim(); if ((c?.first || c?.last) && join(c.first, c.last, c.swap) === name) return { first: str(c.first), last: str(c.last), swap: !!c.swap };
  let w = name.split(/\s+/).filter(Boolean), of = w.findIndex((x, i) => i && /^(of|from)$/i.test(x)); if (of > 0) w = w.slice(0, of);
  while (w.length > 1 && TITLE.test(w[0])) w.shift();
  if (w.length < 2) return { first: w[0] || "", last: "", swap: false };
  const own = told(), is = (x) => own.has(flat(x)) || FRONT.has(flat(x)) || (halves(x).length > 1 && halves(x).every((h) => own.has(h) || FRONT.has(h)));
  if (is(w[0]) && !is(w.at(-1))) return { first: w.slice(1).join(" "), last: w[0], swap: true };
  let i = w.length - 1; while (i > 1 && SMALL.test(w[i - 1])) i--;
  return { first: w.slice(0, i).join(" "), last: w.slice(i).join(" "), swap: false };
};
export const setParts = (c, o) => { const n = { ...parts(get(sp.cast, c.id) || c), ...o }; sure.at = 0; put(sp.cast, c.id, { ...n, name: join(n.first, n.last, n.swap).slice(0, 80) }); };
export const lastOf = (c) => parts(c).last.trim();

/* every last name with the people who have it */
export const lastNames = () => { const m = new Map(); for (const c of list(sp.cast)) { const l = lastOf(c), k = flat(l); if (k.length > 1) (m.get(k) || m.set(k, { name: l, l: [] }).get(k)).l.push(c); } return [...m.values()].sort((a, b) => a.name.localeCompare(b.name)); };

/* what the text should know: a word, and one person or a list of people */
export const nameWords = () => {
  const own = new Map(), first = new Map(), last = new Map(), pairs = new Set();
  const one = (n, id) => { n = flat(n); if (n.length > 1 && !own.has(n)) own.set(n, { kind: "cast", id }); }, many = (m, n, id) => { const k = flat(n); if (k.length > 1) (m.get(k) || m.set(k, { name: n.trim(), ids: new Set() }).get(k)).ids.add(id); };
  for (const c of list(sp.cast)) {
    const p = parts(c), f = p.first.trim(), l = p.last.trim(), short = f.split(/\s+/)[0];
    if (/\s/.test(str(c.name).trim())) one(c.name, c.id); else many(first, str(c.name), c.id);
    if (f && l) { one(`${f} ${l}`, c.id); one(`${l} ${f}`, c.id); if (short !== f) { one(`${short} ${l}`, c.id); one(`${l} ${short}`, c.id); } }
    str(c.nicks).split(",").forEach((n) => one(n, c.id));
    if (f) many(first, f, c.id); if (short.length > 2 && short !== f) many(first, short, c.id);
    if (l) { many(last, l, c.id); const h = halves(l); if (h.length > 1) str(l).split(/[-\u2010\u2011\u2013]/).forEach((x) => many(last, x, c.id)); }
  }
  for (const [k, v] of last) { pairs.add(k); if (own.has(k) || PLAIN.has(k)) continue; const g = { kind: "house", id: v.name }; own.set(k, g); first.delete(k); const s = k + (/(s|x|z|ch|sh)$/.test(k) ? "es" : "s"); if (!own.has(s) && !first.has(s)) own.set(s, g); }
  for (const [k, v] of first) if (!own.has(k)) own.set(k, v.ids.size === 1 ? { kind: "cast", id: [...v.ids][0] } : { kind: "house", id: "~" + v.name });
  return { own, pairs };
};

/* who a last name stands for. Of a double name it finds the couple behind it, their children, and everyone who has the double name.
   A name starting with ~ is a first name that several people share. */
const COUPLE = /^(married|partner|ex)$/, UP = /^(parent|adopted)$/;
export const house = (word, proj = ui.proj) => {
  const all = list(sp.cast).map((c) => ({ c, l: flat(lastOf(c)) })), people = (f) => all.filter(f).map((x) => x.c);
  if (word[0] === "~") { const w = flat(word.slice(1)); return { name: word.slice(1), called: true, groups: [["", people(({ c }) => { const f = parts(c).first.trim(); return [f, f.split(/\s+/)[0], str(c.name)].some((x) => flat(x) === w); })]] }; }
  const k = flat(word), h = halves(k), by = new Map(all.map((x) => [x.c.id, x]));
  if (h.length < 2) return { name: word, groups: [["", people((x) => x.l === k)], ["With a double name", people((x) => x.l !== k && halves(x.l).includes(k))]] };
  const [a, b] = [h[0], h.slice(1).join("-")], twin = `${b}-${a}`, same = (l) => l === k || l === twin, side = (l) => (l === a ? 1 : l === b ? 2 : same(l) ? 3 : 0);
  const ties = list(sp.ties).filter((t) => (!t.proj || t.proj === proj) && by.has(t.a) && by.has(t.b)), up = new Map(), old = new Set(), kids = new Set(all.filter((x) => same(x.l)).map((x) => x.c.id));
  for (const t of ties) if (UP.test(t.type)) (up.get(t.b) || up.set(t.b, new Set()).get(t.b)).add(t.a);
  const fits = (x, y) => (side(by.get(x).l) | side(by.get(y).l)) === 3 && side(by.get(x).l) && side(by.get(y).l), pairs = [], pair = (x, y) => { if (fits(x, y) && !pairs.some((p) => p.includes(x) && p.includes(y))) pairs.push([x, y]); };
  for (const t of ties) if (COUPLE.test(t.type)) pair(t.a, t.b);
  for (const s of up.values()) { const l = [...s]; l.forEach((x, i) => l.slice(i + 1).forEach((y) => pair(x, y))); }
  for (const p of pairs) { p.forEach((x) => old.add(x)); for (const [c, s] of up) if (p.every((x) => s.has(x))) kids.add(c); }
  for (const id of [...kids]) for (const p of up.get(id) || []) if (side(by.get(p).l)) old.add(p);
  /* somebody can be a child here and a parent too. They are listed once, with the couple */
  const pick = (s) => all.filter((x) => s.has(x.c.id)).map((x) => x.c), names = word.split(/[-\u2010\u2011\u2013]/);
  if (!old.size && !kids.size) return { name: word, none: true, groups: [[names[0], people((x) => x.l === a)], [names.slice(1).join("-"), people((x) => x.l === b)]] };
  return { name: word, groups: [[old.size === 1 ? "Parent" : "The couple", pick(old)], [old.size ? "Their family" : "", pick(new Set([...kids].filter((x) => !old.has(x))))]], up };
};
export const housePeople = (h) => h.groups.flatMap(([, l]) => l);
