/* Takes the parts of Scriptorium that this app uses out of Scriptorium.html and writes them to src/content/.
   node tools/from-scriptorium.mjs path/to/Scriptorium.html
   The lessons, the passages and the typing course stay out. */
import fs from "node:fs";
import vm from "node:vm";
const html = fs.readFileSync(process.argv[2], "utf8");
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const box = { console };
box.window = box;
vm.createContext(box);
const start = scripts.findIndex((s) => /window\.WCApp\s*=/.test(s));
for (const s of [...scripts.slice(0, start), ...scripts.slice(start).filter((s) => /WC\.lessons\s*=/.test(s))]) vm.runInContext(s, box, { timeout: 5000 });
const W = box.WC, out = new URL("../src/content/", import.meta.url).pathname;
const genres = W.genres.map(({ id, name, combo, from, adult, adultsOnly }) => ({ id, name, combo, from, adult, adultsOnly }));
fs.writeFileSync(out + "prompt-data.json", JSON.stringify({ genres, promptShared: W.promptShared, promptGenres: W.promptGenres, promptTropes: W.promptTropes, promptCombos: W.promptCombos }));
fs.writeFileSync(out + "world-data.json", JSON.stringify({ tables: Object.fromEntries(Object.entries(W.worldTables).map(([k, t]) => [k, t.items])), kinds: W.worldGenerators, sparks: W.sparks }));
fs.writeFileSync(out + "glossary-data.json", JSON.stringify({ cats: W.glossaryCats.map(({ id, name }) => ({ id, name })), words: JSON.parse(JSON.stringify(W.glossary).replaceAll("In Scriptorium's prompts", "In the prompts here").replaceAll("Scriptorium uses", "the prompts here use")) }));
const gates = scripts.find((s) => s.includes("WC.omegaGates = [")), rules = gates.slice(gates.indexOf("WC.omegaRuleDefs = ["), gates.indexOf("(function", gates.indexOf("WC.omegaGates = [")));
/* the part of Scriptorium that builds a prompt, word for word, so everything it has learned about what fits together stays */
const app = scripts.find((s) => /window\.WCApp\s*=/.test(s) && /const SLOTS = \[/.test(s));
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); if (i < 0 || j < 0) throw Error("Not found: " + a); return app.slice(i, j); };
fs.writeFileSync(out + "prompt-engine.js", `/* Made by tools/from-scriptorium.mjs. This is the prompt engine of Scriptorium, unchanged. */
import WC from "./prompt-data.json";
export const db = { settings: { adult: true, promptStyle: "complex", promptExtras: ["other", "twist"], promptExtrasSimple: [] }, promptRecent: {} };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
${rules}${cut("const pick = (a, rnd", "function seeded")}${cut("function seeded", "const safeName")}${cut("const genreById", "const genreFamily")}const availableGenres = () => WC.genres;
${cut("// Core sections are always part", "function promptCount")}${cut("// Splits a built character", "function promptHTML")}
export { seeded, makePrompt, rerollPart, promptParts, genreById, slotLabel, extrasFor, SLOTS, EXTRAS, LABELS, usesOmega, omegaRules, WC };
`);
