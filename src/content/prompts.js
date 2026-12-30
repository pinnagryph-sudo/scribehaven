/* Prompts: the lines and the engine come from Scriptorium (see tools/from-scriptorium.mjs) and are fetched when first needed. */
import { draw } from "../store.js";

export const GENRES = [["literary", "Literary fiction"], ["contemporary", "Contemporary"], ["fantasy", "Fantasy"], ["magic", "Magic & witchcraft"], ["dark-fantasy", "Dark fantasy"], ["magical-realism", "Magical realism"], ["fairytale", "Fairytale"], ["worldbuilding", "Worldbuilding"], ["scifi", "Sci-fi"], ["scifi-thriller", "Sci-fi thriller"], ["romance", "Romance"], ["romantasy", "Romantasy"], ["supernatural-romance", "Supernatural romance"], ["shifter-romance", "Shifter romance"], ["scifi-romance", "Sci-fi romance"], ["supernatural", "Supernatural"], ["shifters", "Shifters"], ["supernatural-mystery", "Supernatural mystery"], ["supernatural-thriller", "Supernatural thriller"], ["gothic", "Gothic"], ["horror", "Horror"], ["mystery", "Mystery"], ["thriller", "Thriller"], ["adventure", "Adventure"], ["ya", "Young adult"], ["nonfiction", "Non-fiction"], ["erotica", "Erotica"], ["dark", "Dark"], ["omegaverse", "Omegaverse"], ["dark-romance", "Dark romance"], ["paranormal-erotica", "Paranormal erotica"], ["shifter-erotica", "Shifter erotica"], ["fantasy-erotica", "Fantasy erotica"]];
export const genreName = (id) => GENRES.find(([k]) => k === id)?.[1] || "";
/* what a project can be: the genres above, and whatever it was called before */
export const genreList = (now) => { const l = GENRES.map(([, n]) => n); return now && !l.includes(now) ? [now, ...l] : l; };

let E = null, busy = null;
export const ready = () => !!E || (busy ||= Promise.all([import("./prompt-engine.js"), import("./prompt-data.json"), import("./own-genres.js")]).then(([e, d, o]) => {
  for (const [n, parts] of Object.entries(o.OWN)) { d.default.genres.push({ id: n.toLowerCase(), name: n }); d.default.promptGenres[n.toLowerCase()] = { sharedParts: ["constraint", "stakes", "object", "other", "tone", "when", "twist"], ...parts }; }
  E = e; draw();
}).catch((x) => { console.warn(x); busy = null; }), false);

const LABELED = ["heat", "ending", "consent"];
/* how designations work in this space, the same for everyone who writes in it */
export const omega = (g) => E.usesOmega(g) && { defs: E.WC.omegaRuleDefs, now: E.omegaRules() };
export const omegaRules = (o) => { if (E) E.db.settings.omegaRules = { ...o, presentAge: Math.max(18, +o?.presentAge || 18) }; };
const ALWAYS = ["character", "setting", "conflict"];
/* the parts of this prompt as [key, label, text, can it be left out] */
export const partsOf = (p) => ["character", "setting", "conflict", ...E.extrasFor(p.genre), ...LABELED.filter((k) => p[k]), "constraint"].map((k) => [k, k === "constraint" ? "A rule" : k === "conflict" ? "What happens" : E.slotLabel(k, p.genre), p[k] || "", !ALWAYS.includes(k)]);
const any = () => GENRES[(Math.random() * GENRES.length) | 0][0];
export const roll = (old, genre = old?.genre || any()) => {
  const keep = old?.keep || {}, n = E.makePrompt({ ...old, genre }, { ...keep, genre: true });
  /* a locked part that another genre doesn't know is let go */
  return { ...n, use: old?.use || { other: true, twist: true, heat: true, ending: true, consent: true }, keep: Object.fromEntries(Object.entries(keep).filter(([k, v]) => v && old?.[k] === n[k])) };
};
export const reroll = (p, k) => { const n = E.rerollPart(p, k, p.keep); return n && { ...n, use: p.use, keep: p.keep }; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/* "4 of 5: explicit" and "a beginning: the last line" have a colon of their own. After a label that would be the second one */
const line = (k, v) => `${k}: ${cap(v.replace(/^(\d of \d|[^:]{1,20}): (.)/, (_, a, b) => (/^\d/.test(a) ? `${a}, ${b}` : `${a}. ${b.toUpperCase()}`)))}${/[.!?]$/.test(v) ? "" : "."}`;
/* the first line is the idea itself, every further line is "label: detail" */
export const say = (p) => {
  const x = E.promptParts({ ...p, shown: Object.keys(p.use).filter((k) => p.use[k]) });
  return [x.main, ...[...x.extras, ...x.labels.filter((e) => p.use[e.key])].map((e) => line(e.label, e.value)), p.use.constraint && x.constraint ? line("Rule", x.constraint) : ""].filter(Boolean).join("\n");
};
/* the same prompt for everyone on the same day */
let last = { day: "" };
export const daily = (day) => {
  if (last.day === day) return last;
  const r = E.seeded("daily-" + day), genre = GENRES[(r() * GENRES.length) | 0][0];
  return (last = { ...E.makePrompt({ genre }, { genre: true }, r), day, use: { twist: true }, keep: {} });
};

/* ---- a genre, with people and places out of one's own world ---- */
export const OWN_GENRES = GENRES.filter(([k]) => !/^(worldbuilding|nonfiction)$/.test(k));
/* Romance and the 18+ genres never get anybody who is, or in one version was, under 18. The 18+ ones also want to know: whoever has no age is left out. */
const MINOR = /\b(child|kid|kids|teen|teens|teenage|teenaged|teenager|minor|baby|toddler|infant|newborn|schoolboy|schoolgirl|boy|girl|preteen|adolescent|underage|(?:six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)(?! (?:hundred|thousand|centuries)))\b/i;
const GROWN = /\b(eighteen|nineteen|twent\w+|thirt(?:y|ies)\w*|fort(?:y|ies)\w*|fift(?:y|ies)\w*|sixt(?:y|ies)\w*|sevent(?:y|ies)\w*|eight(?:y|ies)\w*|ninet(?:y|ies)\w*|hundreds?|thousands?|centur\w+|adult|ancient|immortal|ageless|middle-?aged|elderly)\b/i;
const nums = (a) => (a.match(/\d+/g) || []).map(Number);
export const fits = (genre, ages, role = "") => {
  const g = E.genreById(genre); if (!g?.adult && !g?.adultsOnly) return true;
  if (MINOR.test(role) || ages.some((a) => MINOR.test(a) || nums(a).some((n) => n < 18))) return false;
  return !g.adult || nums(ages[0] || "").length > 0 || GROWN.test(ages[0] || "");
};
export const isAdult = (genre) => !!E?.genreById(genre)?.adult;
export const grownUps = (genre) => { const g = E?.genreById(genre); return !!(g?.adult || g?.adultsOnly); };
const one = (l) => l[(Math.random() * l.length) | 0], inThe = (n) => "in " + n.replace(/^The /, "the ");
/* what can't happen between two who are a couple already */
const NEW_LOVE = /stranger|one[- ]night|\brival|\bex\b|years ago|friend|neighbor|a beginning:|they part|anonymous|(blind|first) date|first kiss|\bspouse|marr(y|ies|ied|iage)|fake|pretend|fall(s|ing)? (for|in love)|drawn to|crush|matchmak/i;
/* people: [{ name, ties: [{ name, how }] }], places: [name] */
export const mine = (genre, people, places, first) => {
  const who = first ? people[0] : one(people), use = { twist: true, heat: true, ending: true, consent: true }; let p;
  const other = who && (who.ties.length ? one(who.ties) : one(people.filter((x) => x !== who && !who.no.has(x.id))));
  /* some events bring their own place along. With places of one's own, those are the exception */
  for (let i = 0; i < 40; i++) { p = E.makePrompt({ genre }, { genre: true }); if (other?.pair && NEW_LOVE.test([p.conflict, p.twist, p.ending].join(" | "))) continue; if (p.setting || !places.length || i > 12) break; }
  if (other?.pair) for (const k of ["twist", "ending"]) if (NEW_LOVE.test(p[k] || "")) p[k] = "";
  if (who) p.character = who.name;
  if (p.setting && places.length && Math.random() < 0.8) p.setting = inThe(one(places));
  const [head, ...rest] = [E.promptParts({ ...p, shown: [] }).main, say({ ...p, use })];
  return head + (other ? `\nWith: ${other.name}${other.how ? `, ${other.how}` : ""}.` : p.other && !who ? "\n" + line("With", p.other) : "") + rest[0].slice(head.length);
};
