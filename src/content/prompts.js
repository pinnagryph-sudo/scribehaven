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
export const say = (p) => {
  const x = E.promptParts({ ...p, shown: Object.keys(p.use).filter((k) => p.use[k]) });
  return [x.main, ...[...x.extras, ...x.labels.filter((e) => p.use[e.key])].map((e) => `${e.label}: ${e.value}.`), p.use.constraint && x.constraint ? `Rule: ${x.constraint}.` : ""].filter(Boolean).join(" ");
};
/* the same prompt for everyone on the same day */
let last = { day: "" };
export const daily = (day) => {
  if (last.day === day) return last;
  const r = E.seeded("daily-" + day), genre = GENRES[(r() * GENRES.length) | 0][0];
  return (last = { ...E.makePrompt({ genre }, { genre: true }, r), day, use: { twist: true }, keep: {} });
};
