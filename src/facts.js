/* Looks for things about a person that don't fit together: eyes that change color, hair, an age, a name spelled two ways.
   It would rather miss something than point at a sentence that is about somebody else, so it only counts what clearly belongs to one person. */
import { readBlocks } from "./check.js";

const HUES = { blue: "blue", sapphire: "blue", green: "green", emerald: "green", brown: "brown", chocolate: "brown", hazel: "hazel", grey: "grey", gray: "grey", silver: "silver", amber: "amber", gold: "gold", golden: "gold", violet: "violet", purple: "violet", black: "black", blonde: "blond", blond: "blond", auburn: "auburn", ginger: "ginger", copper: "copper", red: "red", chestnut: "brown", raven: "black", white: "white", pink: "pink", dark: "dark", turquoise: "turquoise" };
/* two words that can well mean the same thing */
const NEAR = { eyes: ["hazel green", "hazel brown", "hazel amber", "hazel gold", "amber gold", "amber brown", "grey silver", "grey blue", "blue turquoise", "green turquoise", "dark brown", "dark black", "brown black"], hair: ["auburn red", "auburn brown", "auburn copper", "auburn ginger", "ginger red", "ginger copper", "copper red", "silver grey", "silver white", "grey white", "dark brown", "dark black", "blond gold", "brown black"] };
const same = (k, a, b) => a.some((x) => b.some((y) => x === y || NEAR[k].includes(x + " " + y) || NEAR[k].includes(y + " " + x)));
const hue = Object.keys(HUES).sort((a, b) => b.length - a.length).join("|"), COL = `(?:(?:${hue})[- ](?:and[- ])?)?(?:${hue})`;
const MOD = "(?:(?!(?:and|or|the|a|an|his|her|their|my|your|of|in|with|at|to|for|from|by|on|was|were|is|are|had|has)\\b)[\\p{Ll}'’-]+,? ){0,3}?";
const N1 = "one two three four five six seven eight nine".split(" "), T = "twenty thirty forty fifty sixty seventy eighty ninety".split(" "), NUM = new Map([...N1, "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"].map((w, i) => [w, i + 1]));
T.forEach((t, i) => { NUM.set(t, (i + 2) * 10); N1.forEach((o, j) => NUM.set(`${t}-${o}`, (i + 2) * 10 + j + 1)); });
const num = (w) => (/^\d+$/.test(w) ? +w : NUM.get(w.toLowerCase().replace(/\s/, "-"))), AGE = `(\\d{1,3}|${[...NUM.keys()].sort((a, b) => b.length - a.length).join("|")})`;
/* a color that isn't theirs, or not any more. Such a sentence says nothing about how somebody looks */
const NOT = /\b(?:not|never|no longer|used to|once|dye[ds]?|dyeing|bleach(?:ed)?|wigs?|contacts|lenses|turn(?:s|ed|ing)?|bec[ao]mes?|became|glow(?:s|ed|ing)?|flash(?:es|ed|ing)?|shift(?:s|ed)?|instead of|wish(?:es|ed)?|if|imagine[ds]?|painted|portrait|dream(?:s|t|ed)?|than|like)\b|n['’]t\b/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/-/g, "[-\u2010\u2011\u2013]").replace(/['’]/g, "['’]");
const huesIn = (s) => [...new Set((s.toLowerCase().match(new RegExp(hue, "g")) || []).map((x) => HUES[x]))];
const MINE = { she: "her", he: "his", they: "their" }, OWN = "(?:push|brush|tuck|run|ran|sw[ei]pt|sweep|toss|shook|shake|comb|tie|tied|braid|blink|narrow|roll|close|open|lift|rub|lower|rais|wip|drag|rak)\\w*";

/* what the page about somebody says */
const sheet = (t) => {
  const o = {}; for (const s of String(t || "").split(/[.;\n]/)) { if (NOT.test(s)) continue; for (const k of ["eyes", "hair"]) { const w = k === "eyes" ? "eyes" : "hair", m = new RegExp(`\\b(${COL})[- ](?:(?!and |but )[\\p{Ll}-]+ ){0,2}${w}\\b`, "iu").exec(s) || new RegExp(`\\b${w}\\s*(?::|is|are|=)\\s*(?:[\\p{Ll}-]+ ){0,2}?(${COL})\\b`, "iu").exec(s) || (k === "eyes" ? new RegExp(`\\b(${COL})-eyed\\b`, "i") : new RegExp(`\\b(${COL})-haired\\b|\\b(blonde?|brunette|redhead)\\b`, "i")).exec(s); if (m && !o[k]) { const c = m[1] || { brunette: "brown", redhead: "red" }[m[2].toLowerCase()] || m[2]; o[k] = { say: c.toLowerCase(), v: huesIn(c) }; } } }
  return o;
};
const ageOf = (t) => { const s = String(t ?? "").trim(), m = /^(\d{1,3})(?:\s*(?:years?(?: old)?|yo|y\/o))?$/i.exec(s); return m ? +m[1] : NUM.get(s.toLowerCase()); };

/* people: { id, name, words: the names that mean only them, she: "she", look, age }. pages: { id, blocks } */
export function facts(people, pages, fine = new Set()) {
  const r = pages.map((p) => ({ p, l: readBlocks(p.blocks) })), who = new Map(); for (const c of people) for (const w of c.words) who.set(w.toLowerCase(), c.id);
  const names = [...who.keys()].sort((a, b) => b.length - a.length), out = []; if (!names.length) return out;
  const ANY = `(?<![\\p{L}\\p{N}])(${names.map(esc).join("|")})(?![\\p{L}\\p{N}])`, by = new Map(people.map((c) => [c.id, c])), got = new Map();
  const put = (id, k, say, v, page, t) => { /* red eyes have usually been crying */ if (k === "eyes" && say === "red") return; const m = got.get(id) || got.set(id, {}).get(id); (m[k] ||= []).push({ say, v, page, t: t.trim() }); };
  const idOf = (n) => who.get(n.toLowerCase().replace(/[\u2010\u2011\u2013]/g, "-").replace(/’/g, "'"));
  const rx = (s) => new RegExp(s, "giu"), rs = {
    has: (w) => rx(`${ANY}['’]s? (${MOD}(${COL})(?:,? [\\p{Ll}-]+)? ${w})(?![\\p{L}-])`),
    is: (w) => rx(`${ANY}['’]s? (${w} (?:was|were|is|are) (?:(?:a|an|the|so|very|as) )?(?:[\\p{Ll}-]+ ){0,2}?(${COL}))(?![\\p{L}-])`),
    had: (w) => rx(`${ANY} (?:had|has) (?:(?:a|the) )?(${MOD}(${COL})(?:,? [\\p{Ll}-]+)? ${w})(?![\\p{L}-])`),
    own: (w) => rx(`${ANY} (?:[\\p{Ll}]+ly )?(?:${OWN}) (?:[\\p{Ll}]+ ){0,3}?(his|her|their) (${MOD}(${COL})(?:,? [\\p{Ll}-]+)? ${w})(?![\\p{L}-])`),
    adj: (w) => rx(`(?<![\\p{L}-])((${COL})-${w === "eyes" ? "eyed" : "haired"}) ${ANY}`),
  };
  const R = ["eyes", "hair"].map((w) => [w, Object.fromEntries(Object.entries(rs).map(([k, f]) => [k, f(w)]))]), one = rx(ANY);
  const old = [rx(`${ANY} (?:was|is) (?:(?:only|just|barely) )?${AGE}(?= years old|[.,;!?]| and (?:he|she|they|had|still|already))`), rx(`${AGE}[- ]year[- ]old ${ANY}`)];
  for (const { p, l } of r) for (const b of l) for (const s of b.s) {
    const t = s.t; one.lastIndex = 0; const here = new Set([...t.matchAll(one)].map((m) => idOf(m[1]))); if (!here.size) continue;
    if (/\b(?:eye|hair)/i.test(t) && !NOT.test(t)) for (const [k, q] of R) {
      for (const f of ["has", "is", "had"]) for (const m of t.matchAll(q[f])) put(idOf(m[1]), k, m[3].toLowerCase(), huesIn(m[3]), p.id, m[2]);
      for (const m of t.matchAll(q.adj)) put(idOf(m[3]), k, m[2].toLowerCase(), huesIn(m[2]), p.id, m[1]);
      /* “Mira pushed back her black hair” is hers, as long as nobody else is in the sentence and the word fits her */
      if (here.size === 1) for (const m of t.matchAll(q.own)) { const c = by.get(idOf(m[1])), h = MINE[c?.she]; if (h ? h === m[2].toLowerCase() : false) put(c.id, k, m[4].toLowerCase(), huesIn(m[4]), p.id, m[3]); }
    }
    if (/years?|\b(?:was|is)\b/i.test(t) && !/\b(?:when|almost|nearly|about|around|if|not|once|back then|used to)\b/i.test(t)) { for (const m of t.matchAll(old[0])) put(idOf(m[1]), "age", String(num(m[2])), num(m[2]), p.id, m[0]); for (const m of t.matchAll(old[1])) put(idOf(m[2]), "age", String(num(m[1])), num(m[1]), p.id, m[0]); }
  }
  for (const c of people) {
    const g = got.get(c.id) || {}, on = sheet(c.look), a = ageOf(c.age); if (a) on.age = { say: String(a), v: a };
    for (const k of ["eyes", "hair", "age"]) {
      const l = g[k] || []; if (!l.length) continue; const all = [...(on[k] ? [{ ...on[k], page: "" }] : []), ...l], fits = (x, y) => (k === "age" ? x.v === y.v : same(k, x.v, y.v)); if (all.every((x) => all.every((y) => fits(x, y)))) continue;
      const m = new Map(); for (const x of all) { const key = x.say + "|" + x.page, o = m.get(key) || { say: x.say, page: x.page, t: x.t || "", n: 0 }; o.n++; m.set(key, o); }
      const key = `fact:${c.id}:${k}:${[...new Set(all.map((x) => x.say))].sort().join("/")}`; if (!fine.has(key)) out.push({ key, k, id: c.id, name: c.name, l: [...m.values()] });
    }
  }
  return [...out, ...spelled(names, who, r, fine)];
}
/* a name that is off by one letter, and much rarer than the right one */
const off = (a, b) => { if (a === b || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); };
const spelled = (names, who, r, fine) => {
  const good = new Map(); for (const n of names) for (const w of n.split(/\s+/)) if (w.length > 4) good.set(w, who.get(n)); const seen = new Map(), small = new Set(), count = new Map();
  for (const { p, l } of r) for (const b of l) for (const x of b.w) { if (/^\p{Ll}/u.test(x.raw)) { small.add(x.w); continue; } const w = x.w.replace(/'s$/, ""); if (good.has(w)) count.set(w, (count.get(w) || 0) + 1); else if (w.length > 3 && !x.first) { const o = seen.get(w) || seen.set(w, { raw: x.raw.replace(/['’]s$/, ""), at: new Map() }).get(w); o.at.set(p.id, (o.at.get(p.id) || 0) + 1); } }
  const out = []; for (const [w, o] of seen) { if (small.has(w)) continue; const n = [...o.at.values()].reduce((a, b) => a + b, 0), g = [...good.keys()].find((k) => off(w, k) && w !== k + "s" && k !== w + "s" && (count.get(k) || 0) >= n * 3); if (!g) continue; const key = `fact:${good.get(g)}:name:${o.raw}`; if (!fine.has(key)) out.push({ key, k: "name", id: good.get(g), name: o.raw, right: g, l: [...o.at].map(([page, k]) => ({ say: o.raw, page, t: o.raw, n: k })) }); }
  return out;
};
