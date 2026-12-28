/* A backup of Scriptorium (or Writing Coach) becomes projects, characters and a world here. */
import { sp, add, addPage, put, list, text, uid } from "./store.js";
import { pour } from "./editor.js";
import { addFiles } from "./media.js";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/* its text has light marks: **bold**, *italic*, __underlined__, ~~struck~~, ->centered<- and * * * between scenes */
export const marks = (t) => String(t || "").split(/\n/).map((l) => {
  if (!l.trim()) return "";
  if (/^\s*\*\s\*\s\*\s*$/.test(l)) return "<hr>";
  const mid = /^->(.*)<-\s*$/.exec(l), keep = [];
  let h = esc(mid ? mid[1] : l).replace(/\\([*_~\\])/g, (m, c) => { keep.push(c); return `\u0001${keep.length - 1}\u0002`; });
  for (const [m, k] of [["\\*\\*", "strong"], ["__", "u"], ["~~", "s"], ["\\*", "em"]]) h = h.replace(new RegExp(`${m}(?=\\S)(.+?)(?<=\\S)${m}`, "g"), `<${k}>$1</${k}>`);
  h = h.replace(/\u0001(\d+)\u0002/g, (m, i) => keep[i]);
  return mid ? `<p style="text-align: center">${h}</p>` : `<p>${h}</p>`;
}).join("") || "<p></p>";

const KIND = { settlement: "Place", region: "Region", faction: "Group", culture: "Culture", religion: "Religion", magic: "Magic", creature: "Creature", artifact: "Object", event: "Event", tavern: "Tavern", hook: "Job", note: "Place" };
const NAMES = {
  settlement: { type: "Kind of place", size: "How many live there", known: "Known for", ruler: "Who runs it", problem: "Trouble", landmark: "Landmark", mood: "Atmosphere", rumor: "Rumor" },
  region: { terrain: "Land", climate: "Weather", resource: "Riches", danger: "Dangers", wonder: "Wonder" },
  faction: { type: "What they are", goal: "What they want", methods: "How they get it", leader: "Leader", symbol: "Symbol", secret: "What they hide" },
  culture: { value: "What matters most", tradition: "A custom", taboo: "What is never done", food: "Food", clothing: "Clothes", greeting: "Greeting", festival: "Festival", art: "Art" },
  religion: { form: "What is believed", domain: "Watches over", symbol: "Symbol", practice: "Ritual", afterlife: "After death", clergy: "Clergy", schism: "What divides them" },
  magic: { source: "Where it comes from", cost: "What it costs", who: "Who can do it", limit: "What it can't do", learning: "How it is learned", society: "What people think of it", forbidden: "What is forbidden", sign: "How it shows" },
  creature: { type: "What it is", habitat: "Where it lives", behavior: "How it acts", weakness: "Weakness", belief: "What locals believe", danger: "How dangerous" },
  artifact: { form: "What it is", origin: "Where it came from", power: "What it does", curse: "What it asks", location: "Where it is" },
  event: { what: "What happened", when: "When", consequence: "What it changed", disagreement: "What people argue about" },
  tavern: { vibe: "Atmosphere", keeper: "Who keeps it", special: "Known for", tonight: "Tonight" },
  hook: { task: "What has to be done", twist: "The catch", reward: "What it pays" },
};
const PERSON = { role: "role", age: "age", look: "look", personality: "personality", motivation: "wants", secret: "secret", flaw: "flaw", quirk: "quirk", voice: "voice" };
const S = (x, n = 600) => (typeof x === "string" ? x.trim().slice(0, n) : "");
const arr = (x) => (Array.isArray(x) ? x : []);

const pictures = async (l, media, about) => {
  const at = new Map();
  for (const m of arr(l)) {
    const d = media?.[m?.id]; if (typeof d !== "string" || !/^data:image\/(png|jpeg|webp|gif);base64,/.test(d)) continue;
    const bin = atob(d.slice(d.indexOf(",") + 1)), b = Uint8Array.from(bin, (c) => c.charCodeAt(0)), type = /data:([^;]+)/.exec(d)[1];
    const [id] = await addFiles([new File([b], S(m.name, 120) || "picture", { type })], { ...about, section: S(m.section, 60) || "Pictures" });
    if (id) { put(sp.media, id, { cap: S(m.caption, 300) }); at.set(m.id, id); }
  }
  return at;
};
export async function fromScriptorium(raw) {
  const j = JSON.parse(raw), d = j?.data || j; if (!d || typeof d !== "object" || !d.settings || !(Array.isArray(d.worlds) || Array.isArray(d.drafts))) throw Error("Not a Scriptorium backup");
  const { genreName } = await import("./content/prompts.js"), n = { stories: 0, people: 0, world: 0 }; let first = "";
  const page = (proj, title, t, kind = "chapter") => { const id = addPage(proj, S(title, 160) || "Untitled", kind); put(sp.pages, id, { state: "draft", words: pour(id, marks(t)) }); return id; };
  for (const p of arr(d.projects)) {
    const id = add(sp.projects, { title: S(p.title, 120) || "Untitled project", genre: genreName(p.genre), about: "", goal: +p.goal || 0 }); first ||= id; n.stories++;
    for (const c of arr(p.chapters)) page(id, c.title, arr(c.scenes).map((s) => s.text || "").join("\n* * *\n"));
  }
  const drafts = arr(d.drafts).filter((x) => S(x.text));
  if (drafts.length) { const id = add(sp.projects, { title: "Drafts from Scriptorium", genre: "", about: "" }); first ||= id; n.stories++; for (const x of drafts.slice().reverse()) page(id, x.title, x.text); }
  const notes = (id, t) => { if (S(t)) text(id, "notes").insert(0, String(t)); };
  for (const w of arr(d.worlds)) {
    const same = list(sp.projects).find((p) => p.title === S(w.name, 120)), proj = same?.id || add(sp.projects, { title: S(w.name, 120) || "Untitled world", genre: genreName(w.genre), about: S(w.summary) }); first ||= proj;
    if (!same) { page(proj, "Chapter one", ""); n.stories++; }
    await pictures(w.media, j.media, { owner: "board", proj });
    for (const e of arr(w.entries)) {
      const f = e.fields || {}, person = e.type === "character", o = { name: S(e.name, 80) }; let id;
      if (person) { for (const k in PERSON) if (S(f[k])) o[PERSON[k]] = S(f[k]); id = add(sp.cast, o); put(sp.looks, `${id}|${proj}`, { char: id, proj, title: "", order: Date.now() }); n.people++; }
      else { const names = NAMES[e.type] || {}; for (const [k, v] of Object.entries(f)) if (k !== "text" && S(v)) o["f:" + (names[k] || S(k, 40))] = S(v); id = add(sp.world, { ...o, kind: KIND[e.type] || "Place", proj }); n.world++; }
      notes(id, [S(f.text, 50000), S(e.notes, 50000)].filter(Boolean).join("\n\n"));
      const at = await pictures(e.media, j.media, { owner: id, proj: "" }), c = at.get(e.cover) || [...at.values()][0]; if (c) put(person ? sp.cast : sp.world, id, { cover: c });
    }
  }
  for (const p of arr(d.savedPrompts)) { const t = S(p?.text, 1000); if (t) add(sp.links, { kind: "prompt", t, genre: "" }, uid()); }
  return { ...n, first };
}
