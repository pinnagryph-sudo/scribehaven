/* Reads a text the way an editor would and says what stands out. Nothing here changes the text.
   A block is one paragraph: { t: its text, from: where it begins in the document }. Every finding has a key, by which the writers can leave it out for good. */
import { FILLER, DISTANT, TAGS, NOT_LY, WORN, COMMON } from "./content/habits.js";
import { PAIR, VERY, AGAIN, SWAP, LEAVE, STANCE, PLAIN, TIP, TIPS } from "./content/instead.js";

const WORD = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
const low = (w) => w.toLowerCase().replace(/’/g, "'");
const stem = (w) => { const x = w.replace(/'s$|'$/, ""); let s = x.replace(/(?:ing|ed)$/, ""); if (s.length < 3) s = x; if (s === x) s = x.replace(/ies$/, "y").replace(/(s|x|z|ch|sh)es$/, "$1").replace(/([^s])s$/, "$1"); if (s.length < 3) s = x; return s.replace(/([^aeiouls])\1$/, "$1").replace(/e$/, ""); };
const SEG = globalThis.Intl?.Segmenter ? new Intl.Segmenter("en", { granularity: "sentence" }) : null;
const pieces = (t) => (SEG ? [...SEG.segment(t)].map((s) => s.segment) : t.match(/[^.!?…\n]+[.!?…]*["'”’)\]]*\s*|\n/g) || []);
/* Mr. Harrow is one sentence, and so is “Go!” she said */
const sentences = (t) => { const l = []; let at = 0; for (const s of pieces(t)) { const b = l.at(-1); if (b && (/\b(?:Mr|Mrs|Ms|Dr|St|Prof|Jr|Sr|vs)\.\s*$/.test(b.t) || (/^\p{Ll}/u.test(s) && !/\n\s*$/.test(b.t)))) b.t += s; else l.push({ at, t: s }); at += s.length; } return l.map((s) => { const a = s.t.search(/\S/); return a < 0 ? null : { at: s.at + a, t: s.t.trim() }; }).filter(Boolean); };
/* what is spoken, as stretches of the paragraph. A quote that is never closed runs to the end */
const spoken = (t) => { const l = []; let a = -1; for (let i = 0; i < t.length; i++) { const c = t[i]; if (a < 0 ? c === "“" || c === '"' : c === "”" || c === '"') { if (a < 0) a = i; else { l.push([a, i + 1]); a = -1; } } } if (a >= 0) l.push([a, t.length]); return l; };
const inside = (l, i) => l.some(([a, b]) => i >= a && i < b);

export const readBlocks = (blocks) => blocks.filter((b) => b.t.trim() && !b.head).map((b) => {
  const s = sentences(b.t); let k = 0;
  const w = [...b.t.matchAll(WORD)].map((m) => { while (k + 1 < s.length && s[k + 1].at <= m.index) k++; return { w: low(m[0]), raw: m[0], a: m.index, b: m.index + m[0].length, s: k, first: false }; });
  w.forEach((x, i) => { x.first = !i || w[i - 1].s !== x.s || /[“"]\s*$/.test(b.t.slice(0, x.a)); });
  return { ...b, s: s.map((x, i) => ({ ...x, n: w.filter((y) => y.s === i).length })), w, say: spoken(b.t) };
});
const group = () => { const m = new Map(); return { add: (key, label, spot) => { const x = m.get(key) || { key, names: new Map(), spots: [] }; x.names.set(label, (x.names.get(label) || 0) + 1); x.spots.push(spot); m.set(key, x); }, list: () => [...m.values()].map(({ names, ...x }) => ({ ...x, label: [...names].sort((a, b) => b[1] - a[1])[0][0], n: x.spots.length })) }; };
const most = (a, b) => b.n - a.n;
const spot = (b, i, j, fix) => ({ a: b.from + i, b: b.from + j, id: b.id, ...(fix === undefined ? {} : { fix, was: b.t.slice(i, j) }) });
/* ---- what could stand there instead. Each choice knows how far it reaches beyond the words that are marked ---- */
const cap = (like, w) => (/^\p{Lu}/u.test(like) ? w[0].toUpperCase() + w.slice(1) : w), vowel = (w) => /^(?:[aeiou]|hour|honest)/i.test(w) && !/^(?:uni|use|usu|one\b|once|eu)/i.test(w);
const choice = (b, i, j, x, y, to, label) => ({ pre: i - x, post: y - j, was: b.t.slice(x, y), to, label });
/* a or an before a word that changes */
const article = (b, x, next) => { const m = /(?<![\p{L}'’])(an?)(\s+)$/iu.exec(b.t.slice(0, x)); return m ? [x - m[0].length, cap(m[1], vowel(next) ? "an" : "a") + m[2]] : [x, ""]; };
const swap = (b, i, j, l, x = i, y = j) => l.map((w) => { const [from, a] = article(b, x, w); return choice(b, i, j, from, y, a + (a ? w : cap(b.t.slice(x), w)), w); });
const without = (b, i, j) => {
  const before = b.t.slice(0, i), after = b.t.slice(j), next = /^\s+([\p{L}\p{N}'’]+)/u.exec(after)?.[1] || "";
  if (/(?:n['’]t|\b(?:not|never|the|that|this|how|as|so|too|only|than|or))\s+$/i.test(before) || /^(?:than|as|much|then|then?|few|enough|or|so)$/i.test(next)) return [];
  const start = !before.trim() || /[.!?…“"”]\s*$/.test(before);
  if (start) { const m = /^,?\s+(?=[\p{L}\p{N}])/u.exec(after); return m ? [choice(b, i, j, i, j + m[0].length + 1, after[m[0].length].toUpperCase(), "Leave it out")] : []; }
  if (/,\s+$/.test(before) && /^,/.test(after)) return [choice(b, i, j, i - /,\s+$/.exec(before)[0].length, j + 1, "", "Leave it out")];
  if (!/\s$/.test(before)) return []; const [from, a] = next ? article(b, i, next) : [i, ""];
  return a ? [choice(b, i, j, from, j + /^\s+/.exec(after)[0].length, a, "Leave it out")] : [choice(b, i, j, i - 1, j, "", "Leave it out")];
};
const instead = (b, i, j) => {
  const t = low(b.t.slice(i, j)), before = b.t.slice(0, i), m = /^(\s+)([\p{L}-]+)/u.exec(b.t.slice(j));
  return [...((t === "very" || t === "really") && m && VERY.has(low(m[2])) ? swap(b, i, j, VERY.get(low(m[2])), i, j + m[0].length) : []), ...(SWAP.has(t) && (!STANCE.has(t) || !before.trim() || /[.!?…“"”]\s*$/.test(before) || (t === "probably" && m)) ? swap(b, i, j, SWAP.get(t)) : []), ...(LEAVE.has(t) ? without(b, i, j) : [])];
};
export const tipFor = (kind, key) => { const w = key.slice(key.indexOf(":") + 1); return TIP[w] || (kind === "adverbs" && STANCE.has(w) ? TIPS.filler : TIPS[kind]) || ""; };
/* names are meant to come back: words that have a capital letter in the middle of a sentence, and those the characters go by */
const namesIn = (r, known) => { const up = new Set(), lo = new Set(); for (const b of r) for (const x of b.w) { if (/^\p{Ll}/u.test(x.raw)) lo.add(x.w); else if (!x.first) up.add(x.w.replace(/'s$/, "")); } return (w) => { const x = w.replace(/'s$/, ""); return (up.has(x) && !lo.has(x)) || known(x); }; };

const slips = (r) => {
  const g = group();
  r.forEach((b, i) => {
    const put = (key, label, a, z, fix) => g.add(key, label, spot(b, a, z, fix));
    for (let k = 1; k < b.w.length; k++) { const p = b.w[k - 1], x = b.w[k]; if (p.w === x.w && p.s === x.s && /^[ \u00a0]+$/.test(b.t.slice(p.b, x.a)) && !/^(?:had|that|so|very|no|ha|bye|now|there|oh|yes|hey|knock|really|please|far|many|much|long|never|more|again|is|her|\d+)$/.test(x.w)) put("twice:" + x.w, `“${p.raw} ${x.raw}”`, p.a, x.b, p.raw); }
    for (const m of b.t.matchAll(/[ \u00a0]+([,.;:!?])(?![.\d)(DP])/g)) if (!/^\.\.|^\s*\. \./.test(b.t.slice(m.index).trim())) put("gap", "A space before a punctuation mark", m.index, m.index + m[0].length, m[1]);
    for (const m of b.t.matchAll(/(?<=\S) {2,}(?=\S)/g)) put("wide", "Two spaces in a row", m.index, m.index + m[0].length, " ");
    for (const m of b.t.matchAll(/(?<=\p{Ll}{2})[,;!?](?=\p{L})|(?<=\p{Ll}{2})\.(?=\p{Lu}\p{Ll})/gu)) put("tight", "A missing space after a punctuation mark", m.index, m.index + 1, m[0] + " ");
    for (const m of b.t.matchAll(/(?<=^|[\s“"(])i(?=$|[\s,;!?”"]|['’](?:m|d|ll|ve)\b)/g)) put("small-i", "A small “i” that should be “I”", m.index, m.index + 1, "I");
    /* when somebody goes on talking in the next paragraph, the quote stays open on purpose */
    const curly = b.say.at(-1), next = r[i + 1]?.t.trimStart()[0]; if (curly && curly[1] === b.t.length && !/[”"]\s*$/.test(b.t) && next !== "“" && next !== '"') put("open", "A quote that is never closed", curly[0], Math.min(b.t.length, curly[0] + 24));
  });
  return g.list().sort(most);
};
/* the same word again before the reader has forgotten it: twice within a few words, or three times within a few lines */
const echoes = (r, name) => {
  const by = new Map(); let n = 0; for (const b of r) for (const x of b.w) { n++; if (x.w.length < 4 || COMMON.has(x.w) || STANCE.has(x.w) || FILLER.includes(x.w) || /^\d/.test(x.w) || name(x.w)) continue; const k = stem(x.w); if (!by.has(k)) by.set(k, []); by.get(k).push({ n, x, b }); }
  const g = group();
  for (const [k, l] of by) { const on = new Set(); for (let i = 1; i < l.length; i++) { if (l[i].n - l[i - 1].n <= 14 && l[i].n - l[i - 1].n > 1) on.add(i - 1).add(i); if (i > 1 && l[i].n - l[i - 2].n <= 55) on.add(i - 2).add(i - 1).add(i); } for (const i of on) g.add("echo:" + k, l[i].x.w, { ...spot(l[i].b, l[i].x.a, l[i].x.b), tries: swap(l[i].b, l[i].x.a, l[i].x.b, AGAIN.get(l[i].x.w) || []) }); }
  return g.list().sort(most);
};
const wornRx = new RegExp(`(?<![\\p{L}'])(?:${WORN.join("|")})(?![\\p{L}])`, "giu");
const worn = (r) => { const g = group(); for (const b of r) for (const m of b.t.replace(/’/g, "'").matchAll(wornRx)) g.add("worn:" + low(m[0]), low(m[0]), spot(b, m.index, m.index + m[0].length)); return g.list().sort(most); };
/* the same few words in the same order. The longest version counts, so “at the edge of the bed” isn't also “the edge of the” */
export const phrases = (r, wide) => {
  const used = new Set(), out = [];
  for (let len = 7; len >= 3; len--) {
    const m = new Map();
    r.forEach((b, bi) => { for (let i = 0; i + len <= b.w.length; i++) { const s = b.w.slice(i, i + len); if (s[0].s !== s[len - 1].s || /[,;:.!?“”"()—–\n]/.test(b.t.slice(s[0].a, s[len - 1].b))) continue; const real = s.filter((x) => !COMMON.has(x.w) && x.w.length > 2).length; if (real < (len > 4 ? 1 : len === 4 ? 1 : 2)) continue; const k = s.map((x) => x.w).join(" "); if (!m.has(k)) m.set(k, []); const l = m.get(k), z = l.at(-1); if (!z || z[0] !== bi || z[1] + len <= i) l.push([bi, i]); } });
    const need = wide ? (len > 4 ? 3 : 4) : len > 4 ? 2 : 3;
    for (const [k, l] of [...m].sort((a, b) => b[1].length - a[1].length)) { if (l.length < need) continue; const free = l.filter(([b, i]) => { for (let j = i; j < i + len; j++) if (!used.has(b + ":" + j)) return true; return false; }); if (free.length < need) continue; for (const [b, i] of l) for (let j = i; j < i + len; j++) used.add(b + ":" + j); out.push({ key: "phrase:" + k, label: k, n: l.length, spots: l.map(([b, i]) => spot(r[b], r[b].w[i].a, r[b].w[i + len - 1].b)) }); }
  }
  return out.sort(most);
};
const fillRx = new RegExp(`(?<![\\p{L}'’\\-])(?:${[...FILLER].sort((a, b) => b.length - a.length).join("|")})(?![\\p{L}'’\\-])`, "giu");
const filler = (r) => {
  const g = group(), add = (b, k, i, j) => { if (!inside(b.say, i)) g.add(k, low(b.t.slice(i, j)), { ...spot(b, i, j), tries: instead(b, i, j) }); };
  for (const b of r) { for (const m of b.t.matchAll(fillRx)) add(b, "word:" + low(m[0]), m.index, m.index + m[0].length); for (const x of b.w) if (STANCE.has(x.w) && !FILLER.includes(x.w)) add(b, "adverb:" + x.w, x.a, x.b); }
  return g.list().filter((x) => x.n > (x.key.startsWith("adverb:") ? 2 : 1)).sort(most);
};
const farRx = new RegExp(`(?<![\\p{L}'’])(i|he|she|they|we|you|\\p{L}+) (${Object.keys(DISTANT).sort((a, b) => b.length - a.length).join("|")})(?![\\p{L}'’])`, "giu");
const distant = (r, name) => { const g = group(); for (const b of r) for (const m of b.t.matchAll(farRx)) { if (inside(b.say, m.index) || !(/^(?:i|he|she|they|we|you)$/i.test(m[1]) || name(low(m[1])))) continue; const v = DISTANT[low(m[2])]; g.add("far:" + v, v, spot(b, m.index, m.index + m[0].length)); } return g.list().filter((x) => x.n > 1).sort(most); };
const tagRx = new RegExp(`^(?:${TAGS})$`);
const adverbs = (r) => {
  const g = group(), said = group();
  for (const b of r) b.w.forEach((x, i) => { if (x.w.length < 5 || !x.w.endsWith("ly") || NOT_LY.has(x.w) || FILLER.includes(x.w) || STANCE.has(x.w) || PLAIN.has(x.w) || inside(b.say, x.a)) return; const p = b.w[i - 1], q = b.w[i - 2], t = [p, q].find((y) => y && y.s === x.s && tagRx.test(y.w) && !/[,;]/.test(b.t.slice(y.b, x.a))); 
    /* a verb right beside its adverb, for which there is one word */
    const v = [p, b.w[i + 1]].find((y) => y && y.s === x.s && PAIR.has(y.w + " " + x.w) && /^\s+$/.test(b.t.slice(Math.min(y.b, x.b), Math.max(y.a, x.a)))); if (v) { const i0 = Math.min(v.a, x.a), j0 = Math.max(v.b, x.b); return said.add(`pair:${v.w} ${x.w}`, `${v.w} ${x.w}`, { ...spot(b, i0, j0), tries: swap(b, i0, j0, PAIR.get(v.w + " " + x.w)) }); }
    if (t) said.add("said:" + x.w, `${t.w} … ${x.w}`.replace(t === p ? " … " : /$^/, " "), spot(b, t.a, x.b)); else g.add("adverb:" + x.w, x.w, spot(b, x.a, x.b)); });
  return [...said.list(), ...g.list().filter((x) => x.n > 2)].sort(most);
};
const long = (r) => r.flatMap((b) => b.s.filter((s) => s.n > 42).map((s) => ({ key: "long:" + low(s.t.slice(0, 60)), label: s.t.length > 64 ? s.t.slice(0, 60).trimEnd() + "…" : s.t, n: s.n, words: true, spots: [spot(b, s.at, s.at + s.t.length)] }))).sort(most);
/* several sentences in a row that begin with the same word */
const starts = (r) => {
  const l = r.flatMap((b) => b.s.map((s, i) => ({ b, x: b.w.find((x) => x.s === i) })).filter((y) => y.x)), g = new Map(); let i = 0;
  while (i < l.length) { let j = i + 1; while (j < l.length && l[j].x.w === l[i].x.w) j++; const w = l[i].x; if (j - i >= (/^(?:i|he|she|they|we|you|it|the|a)$/.test(w.w) ? 4 : 3)) { const k = "start:" + w.w, o = g.get(k) || { key: k, label: `${j - i} sentences in a row start with “${w.raw}”`, n: 0, spots: [] }; o.spots.push(...l.slice(i, j).map((y) => spot(y.b, y.x.a, y.x.b))); o.n = o.spots.length; g.set(k, o); } i = j; }
  return [...g.values()].sort(most);
};
export const KINDS = [
  ["slips", "Small mistakes", "Typing slips such as doubled words, missing spaces and quotes that are never closed."],
  ["echo", "Words close together", "The same word comes back within a few lines, so a reader may notice it."],
  ["phrases", "Repeated phrases", "The same few words in the same order, more than once."],
  ["worn", "Well-worn phrases", "Readers have seen these in many other books. Your own way of saying it may be stronger."],
  ["filler", "Words you may not need", "Try reading the sentence without the word. Dialogue isn't counted, because people do talk like this."],
  ["starts", "Sentences that start the same", "Several sentences in a row begin with the same word."],
  ["long", "Very long sentences", "These have more than 42 words. Read them aloud to hear if they're still easy to follow."],
  ["distant", "Told from a distance", "“She heard the door slam” can often just be “The door slammed”. That puts the reader right there."],
  ["adverbs", "Adverbs", "These describe how somebody does something. One precise verb can often say it, so “said quietly” could be “whispered”."],
];
export const check = (blocks, { known = () => false, fine = new Set() } = {}) => {
  const r = readBlocks(blocks), name = namesIn(r, known), raw = { slips: slips(r), echo: echoes(r, name), phrases: phrases(r), worn: worn(r), filler: filler(r), starts: starts(r), long: long(r), distant: distant(r, name), adverbs: adverbs(r) };
  const groups = KINDS.map(([k, title, why]) => ({ k, title, why, items: raw[k].filter((x) => !fine.has(x.key)) })).filter((g) => g.items.length);
  const beat = r.flatMap((b) => b.s.map((s) => s.n)).filter(Boolean);
  return { groups, beat, words: r.reduce((n, b) => n + b.w.length, 0), n: groups.reduce((n, g) => n + g.items.length, 0) };
};
/* the whole project: what adds up over many sections */
export const checkAll = (pages, { known = () => false, fine = new Set() } = {}) => {
  const each = pages.map((p) => ({ p, res: check(p.blocks, { known, fine }) })), r = pages.flatMap((p) => readBlocks(p.blocks)), all = { phrases: phrases(r, true), worn: worn(r).filter((x) => x.n > 1), filler: filler(r).filter((x) => x.n > 4) };
  return { each, groups: KINDS.filter(([k]) => all[k]).map(([k, title, why]) => ({ k, title, why, items: all[k].filter((x) => !fine.has(x.key)).map((x) => ({ ...x, pages: [...new Set(x.spots.map((s) => s.id))] })) })).filter((g) => g.items.length) };
};
