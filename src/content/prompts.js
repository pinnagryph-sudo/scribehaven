/* Prompts: the lines and the engine come from Scriptorium (see tools/from-scriptorium.mjs) and are fetched when first needed. */
import { BETWEEN, clashes, relations } from "./between.js";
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
/* people: [{ id, name, no, ties: [{ id, name, how, type }] }], places: [name]. want: who it is about (who), who else is there (other, "-" for nobody) and what they are to each other in this prompt (rel, "?" for any) */
export const mine = (genre, people, places, want = {}) => {
  const use = { twist: true, heat: true, ending: true, consent: true }, grown = grownUps(genre), alone = want.other === "-", you = alone ? null : people.find((x) => x.id === want.other), can = (a, b) => a !== b && !a.no.has(b.id);
  const who = people.find((x) => x.id === want.who) || one(you ? people.filter((x) => can(x, you)) : people), tie = (b) => (b ? who.ties.find((t) => t.id === b.id) : null);
  let other = null, rel = "", how = "", p;
  if (who && !alone) {
    const all = people.filter((x) => can(who, x)), known = all.filter(tie);
    /* those who mean something to each other come up more often, but not always */
    other = you && can(who, you) ? you : one(!want.rel && known.length && Math.random() < 0.65 ? known : all) || null;
    if (other) { const t = tie(other); if (want.rel) { rel = want.rel === "?" ? one(relations(grown))[0] : want.rel; how = BETWEEN[rel][1](who.name); } else if (t) { rel = t.type; how = t.how; } }
  }
  /* some events bring their own place along. With places of one's own, those are the exception */
  for (let i = 0; i < 40; i++) { p = E.makePrompt({ genre }, { genre: true }); if (clashes(rel, [p.conflict, p.when, p.twist, p.ending].join(" | "))) continue; if (p.setting || !places.length || i > 12) break; }
  for (const k of ["twist", "ending"]) if (clashes(rel, p[k] || "")) p[k] = "";
  if (who) p.character = who.name;
  if (p.setting && places.length && Math.random() < 0.8) p.setting = inThe(one(places));
  const head = E.promptParts({ ...p, shown: [] }).main, rest = say({ ...p, use }).slice(head.length), more = BETWEEN[rel]?.[2];
  return head + (other ? `\nWith: ${other.name}${how ? `, ${how}` : ""}.${more ? "\n" + line("Between them", one(more)) : ""}` : p.other && !who ? "\n" + line("With", p.other) : "") + rest;
};
