/* The world builder: what an entry of each kind has, and ideas for every field. */
import W from "./world-data.json";
const T = W.tables;
const A = ["Ash", "Vael", "Mor", "Thorn", "Isel", "Cor", "Bryn", "Oss", "Lun", "Ere", "Hal", "Sable", "Wyn", "Kest", "Dun", "Ilar"], B = ["mere", "hollow", "wick", "oris", "gate", "moor", "fell", "aine", "haven", "reach", "dral", "ford", "spire", "eth", "watch", "wen"];
const F = ["Isolde", "Corin", "Maren", "Tavish", "Oriel", "Bastian", "Wren", "Lucan", "Seraphine", "Edric", "Nerys", "Calder", "Ione", "Rafe", "Sunniva", "Emrys", "Thea", "Osric"], L = ["Vane", "Ashdown", "Merrow", "Thorne", "Quill", "Harrow", "Fenwick", "Sable", "Lorne", "Greaves", "Winter", "Blackwood"];
const one = (l) => l[(Math.random() * l.length) | 0];
export const placeName = () => (Math.random() < 0.5 ? one(A) + one(B) : from("place.prefix") + from("place.suffix"));
export const personName = (s) => (s ? single(s) + (Math.random() < 0.5 ? " " + single(s) : "") : Math.random() < 0.6 ? one(F) + " " + one(L) : single());
const from = (k, used) => { const l = (T[k] || []).filter((x) => !used?.has(x)), v = one(l.length ? l : T[k]); used?.add(v); return v; };
/* names in five manners, and the ones above */
export const STYLES = { "": "Any style", soft: "Flowing", harsh: "Harsh", desert: "Desert", northern: "Northern", imperial: "Imperial" };
const single = (s) => { s ||= one(["soft", "harsh", "desert", "northern", "imperial"]); const n = (from(`name.${s}.start`) + (Math.random() < 0.4 ? from(`name.${s}.middle`) : "") + from(`name.${s}.end`)).toLowerCase().replace(/(.)\1\1+/g, "$1$1"); return n[0].toUpperCase() + n.slice(1); };
export const KINDS = {
  Place: { icon: "castle-turret", pics: ["Views", "Maps", "Landmarks"], name: placeName, f: {
    "Kind of place": ["a river town on stilts", "a walled city with nine gates", "a mining village gone quiet", "a floating market", "a fortress turned school", "a harbor that never sleeps"],
    "Known for": ["its bells", "bread baked with ash", "the best liars in the country", "blue glass", "a duel held every spring", "never having been conquered"],
    "Who runs it": ["a council that hasn't agreed in years", "a duchess no one has seen", "the guild of bakers", "whoever holds the bridge", "a boy king and his aunt"],
    Atmosphere: ["damp stone and lamplight", "loud, bright and slightly dangerous", "polite in a way that worries people", "salt, tar and gossip", "quiet as a held breath"],
    Trouble: ["the wells are turning sweet", "children draw the same door", "two families, one bridge", "the tax collector came back changed", "the harvest is a month early"] } },
  Region: { icon: "mountains", pics: ["Maps", "Landscapes"], name: () => "The " + one(["Sunken", "Hollow", "Amber", "Long", "Weeping", "Silver", "Unkind"]) + " " + one(["Marches", "Coast", "Downs", "Vale", "Steppe", "Isles"]), f: {
    Land: ["chalk hills cut by black rivers", "salt flats that mirror the sky", "terraced rice and old shrines", "pine forest down to the sea", "broken basalt and hot springs"],
    Weather: ["three false springs", "rain that smells of iron", "long blue evenings", "a wind with a name", "snow, then more snow"],
    Riches: ["amber", "whale oil", "a flower that keeps memories", "good horses", "secrets"],
    Dangers: ["the ground remembers footsteps", "river spirits with manners", "bandits who used to be soldiers", "fog that leads people home, wrongly"] } },
  Group: { icon: "flag-banner", pics: ["Symbols and banners", "Members", "Strongholds"], name: () => "The " + one(["Quiet", "Ninth", "Gilded", "Drowned", "Lantern", "Paper"]) + " " + one(["Hand", "Court", "Order", "Choir", "Company", "Guild"]), f: {
    "What they want": ["the throne, politely", "to finish what their founder began", "to be left alone", "every copy of one book", "the old border back"],
    "How they get it": ["favors that are never forgotten", "marriages", "patience and poison", "charity with strings", "songs that change minds"],
    Leader: ["a retired general who gardens", "three sisters who take turns", "someone who died last year", "a charming accountant"],
    Symbol: ["a white moth", "an open hand with an eye", "a broken bell", "two keys crossed"],
    "What they hide": ["they are bankrupt", "the enemy funds them", "their saint is alive", "the leader wants out"] } },
  Culture: { icon: "mask-happy", pics: ["Clothing", "Art and objects", "Daily life"], name: () => "The " + one(A) + one(["i", "ani", "en", "esh"]), f: {
    "What matters most": ["keeping your word", "hospitality, to a fault", "knowing your dead by name", "beauty made by hand", "winning well"],
    "A custom": ["guests are given the best chair and a small lie", "grief is worn as a color for a year", "names change at marriage, war and forgiveness", "children choose their godparents"],
    "What is never done": ["whistling after dark", "asking the price first", "turning away a traveler", "saying a baby is pretty"],
    Clothes: ["layers of indigo and one bright seam", "embroidered sleeves that tell a family story", "fur collars, bare hands", "bells at the hem"],
    Food: ["smoked fish and plum jam", "dumplings folded by the whole street", "black tea with butter", "honey bread for bad news"] } },
  Religion: { icon: "star-four", pics: ["Symbols", "Temples and rituals"], name: () => one(["The Mother of", "The Church of", "The Followers of", "The Keepers of"]) + " " + one(["Tides", "Small Fires", "the Closed Eye", "Ninefold Mercy", "the Last Light"]), f: {
    "What is believed": ["the world is a debt", "the gods are asleep and must not be woken", "every river is a person", "there were two suns, and one was right"],
    Ritual: ["a candle for each secret", "walking backwards into the temple", "bread shared in silence", "names spoken into water"],
    "After death": ["you become weather", "a long table and everyone you owe", "nothing, and that is a comfort", "you wait until you are forgotten"],
    "What divides them": ["whether mercy can be earned", "a missing page", "who may sing", "a saint half of them call a traitor"] } },
  Magic: { icon: "magic-wand", pics: ["Spell effects", "Diagrams and runes"], name: () => one(["Thread", "Bone", "Salt", "Mirror", "Breath", "Ember"]) + one(["craft", "singing", "work", "reading", "binding"]), f: {
    "Where it comes from": ["grief, distilled", "the bones of the first animals", "promises kept", "a second moon only some can see"],
    "What it costs": ["a memory each time", "warmth", "years, but not always your own", "the taste of food", "you can't lie for a day"],
    "Who can do it": ["anyone who has nearly drowned", "youngest children", "those who are taught, and few are", "people who have been forgiven"],
    "What it can't do": ["bring anyone back", "cross running water", "work on someone who is laughing", "undo itself"],
    "What is forbidden": ["using it on the sleeping", "writing it down", "doing it for love", "teaching it to kings"] } },
  Creature: { icon: "paw-print", pics: ["Pictures", "Forms", "Anatomy and tracks"], name: () => one(["Lantern", "Hollow", "Marsh", "Glass", "Widow", "Thorn"]) + " " + one(["hound", "stag", "wyrm", "heron", "cat", "moth"]), f: {
    Looks: ["a deer with moss for fur", "too many joints, all graceful", "a heron the size of a door", "smoke that keeps the shape of a dog"],
    "Where it lives": ["under bridges people avoid", "in chimneys of empty houses", "wherever a promise was broken", "the deep end of lakes"],
    "How it acts": ["follows the lonely home", "collects teeth and is polite about it", "only hunts liars", "mates for life and mourns for longer"],
    Weakness: ["its true name", "music", "it has to count spilled seeds", "it can't refuse an invitation"] } },
  Object: { icon: "key", pics: ["Pictures", "Details and markings"], name: () => "The " + one(["Weeping", "Seventh", "Borrowed", "Crooked", "Honest", "Sleeping"]) + " " + one(["Blade", "Crown", "Bell", "Mirror", "Cup", "Compass"]), f: {
    Looks: ["plain, until it is wet", "silver gone black at the edges", "warm to the touch", "made for a smaller hand"],
    "What it does": ["points to what you regret", "makes one listener believe you", "keeps a door closed, any door", "remembers its owners"],
    "What it asks": ["to be carried, never set down", "a secret a day", "the holder's sleep", "nothing. That is what worries people"],
    "Where it is": ["in a pawnshop under a false name", "sewn into a coat", "in the enemy's nursery", "at the bottom of the well"] } },
  Event: { icon: "hourglass", pics: ["Pictures"], name: () => "The " + one(["Night", "Winter", "Treaty", "Fall", "Feast", "Drowning"]) + " of " + placeName(), f: {
    When: ["three generations ago", "the year without summer", "ten years ago this spring", "before anyone wrote things down"],
    "What happened": ["the river took half the city in one night", "two armies refused to fight", "a queen was crowned twice", "the stars went out for an hour"],
    "What it changed": ["nobody builds near the water", "the word for blue is a curse", "there are two calendars", "widows may vote"],
    "What people argue about": ["who opened the gate", "whether it happened at all", "how many died", "who was the hero"] } },
  Rumor: { icon: "ear", pics: ["Pictures"], name: () => "A rumor from " + placeName(), f: {
    "What people say": ["the lord's portrait has started to age", "somebody is buying up all the salt", "the old road is open again", "the hanged man was seen dancing"],
    "Who tells it": ["a peddler with new boots", "children, as a skipping rhyme", "the priest, when drunk", "a letter with no sender"],
    "What is true about it": ["all of it, but it's tomorrow", "the name, nothing else", "less than they say, and worse", "it was started on purpose"] } },
};
Object.assign(KINDS, {
  Tavern: { icon: "beer-stein", pics: ["Inside", "Outside", "Keeper and regulars"], name: () => `The ${from("tavern.adj")} ${from("tavern.noun")}`, f: { Atmosphere: T["tavern.vibe"], "Who keeps it": T["tavern.keeper"], "Known for": T["tavern.special"], Tonight: T["tavern.tonight"] } },
  Job: { icon: "briefcase", pics: ["Pictures"], name: () => "A job from " + from("hook.giver"), f: { "What has to be done": T["hook.task"], "The catch": T["hook.twist"], "What it pays": T["hook.reward"] } },
});
/* more ideas for each kind, and more to say about it: [field, table] */
const MORE = {
  Place: [["Kind of place", "settlement.type"], ["Known for", "settlement.known"], ["Who runs it", "settlement.ruler"], ["Atmosphere", "settlement.mood"], ["Trouble", "settlement.problem"], ["How many live there", "settlement.size"], ["Landmark", "settlement.landmark"], ["Rumor", "settlement.rumor"]],
  Region: [["Land", "region.terrain"], ["Weather", "region.climate"], ["Riches", "region.resource"], ["Dangers", "region.danger"], ["Wonder", "region.wonder"]],
  Group: [["What they are", "faction.type"], ["What they want", "faction.goal"], ["How they get it", "faction.methods"], ["Leader", "faction.leader"], ["Symbol", "faction.symbol"], ["What they hide", "faction.secret"]],
  Culture: [["What matters most", "culture.value"], ["A custom", "culture.tradition"], ["What is never done", "culture.taboo"], ["Clothes", "culture.clothing"], ["Food", "culture.food"], ["Greeting", "culture.greeting"], ["Festival", "culture.festival"], ["Art", "culture.art"]],
  Religion: [["What is believed", "religion.form"], ["Watches over", "religion.domain"], ["Ritual", "religion.practice"], ["Symbol", "religion.symbol"], ["Clergy", "religion.clergy"], ["After death", "religion.afterlife"], ["What divides them", "religion.schism"]],
  Magic: [["Where it comes from", "magic.source"], ["What it costs", "magic.cost"], ["Who can do it", "magic.who"], ["What it can't do", "magic.limit"], ["What is forbidden", "magic.forbidden"], ["How it is learned", "magic.learning"], ["What people think of it", "magic.society"], ["How it shows", "magic.sign"]],
  Creature: [["What it is", "creature.type"], ["Where it lives", "creature.habitat"], ["How it acts", "creature.behavior"], ["Weakness", "creature.weakness"], ["What locals believe", "creature.belief"], ["How dangerous", "creature.danger"]],
  Object: [["What it is", "artifact.form"], ["Where it came from", "artifact.origin"], ["What it does", "artifact.power"], ["What it asks", "artifact.curse"], ["Where it is", "artifact.location"]],
  Event: [["When", "event.when"], ["What happened", "event.what"], ["What it changed", "event.consequence"], ["What people argue about", "event.disagreement"]],
};
for (const k in MORE) for (const [f, t] of MORE[k]) KINDS[k].f[f] = [...new Set([...(KINDS[k].f[f] || []), ...T[t]])];
const NAMES = { Region: () => `The ${from("region.adj")} ${from("region.landform")}`, Group: () => `The ${from("faction.adj")} ${from("faction.noun")}`, Culture: () => `The ${single()} people`, Religion: () => `The Faith of ${single()}`, Magic: () => from("magic.name"), Creature: () => from("creature.prefix") + from("creature.suffix"), Object: () => `The ${from("artifact.adj")} ${from("artifact.noun")}`, Event: () => `The ${from("event.noun")} of ${from("event.of")}` };
for (const k in NAMES) { const a = KINDS[k].name; KINDS[k].name = () => (Math.random() < 0.3 ? a() : NAMES[k]()); }
export const idea = (kind, field, not) => { const l = (KINDS[kind]?.f[field] || []).filter((x) => x !== not); return l.length ? one(l) : ""; };
export const PERSON = {
  personality: ["warm, until it matters", "patient, watchful, terrible at rest", "says yes too fast", "funny at the wrong moment", "careful with words, careless with money"],
  wants: ["to be chosen first, once", "to get home before the thaw", "to be forgiven by someone who can't", "a quiet life and a loud name"],
  fears: ["being ordinary", "the sound of the sea", "turning into their father", "that it was never love"],
  secret: ["they can read, and hide it", "they were there that night", "the scar is self-made", "they write to the enemy"],
  voice: ["short sentences, long pauses", "answers questions with questions", "swears beautifully", "too formal when angry"],
};
export const LOOKS = ["Portraits", "Outfits", "Other forms", "Weapons and things"];
for (const [k, l] of Object.entries({ wants: "npc.want", secret: "npc.secret", voice: "npc.voice", role: "npc.role", age: "npc.age", look: "npc.look", flaw: "npc.flaw", quirk: "npc.quirk" })) PERSON[k] = [...(PERSON[k] || []), ...T[l]];
export const personIdea = (k, not) => { if (k === "personality" && Math.random() < 0.6) { const u = new Set(); return `${from("npc.trait", u)}, ${from("npc.trait", u)} and ${from("npc.trait", u)}`; } return one(PERSON[k].filter((x) => x !== not)); };

/* Story sparks: a scene, a rumor or a betrayal out of the characters and places that are already there. What is missing is made up. */
const REF = { c: ["cast"], s: ["Place"], g: ["Region"], f: ["Group"], cu: ["Culture"], r: ["Religion"], m: ["Magic"], cr: ["Creature"], a: ["Object"], e: ["Event"] };
const FIELD = { c: { motivation: "wants", secret: "secret", flaw: "flaw" }, s: { problem: "Trouble" }, f: { goal: "What they want", methods: "How they get it" }, cu: { festival: "Festival" }, r: { schism: "What divides them" }, m: { source: "Where it comes from", cost: "What it costs" }, cr: { type: "What it is", behavior: "How it acts", weakness: "Weakness" }, a: { curse: "What it asks" }, e: { consequence: "What it changed", disagreement: "What people argue about" } };
export const SPARKS = W.sparks.map((s) => [s.id, s.name]);
export function spark(cast, world, only, not) {
  const s = one(W.sparks.filter((x) => (only ? x.id === only : x.id !== not))), got = {}, made = [], used = new Set();
  const ent = (p, n) => (got[p + n] ||= (() => {
    const kind = REF[p][0], l = (kind === "cast" ? cast : world.filter((w) => w.kind === kind)).filter((x) => x.name && !used.has(x.name));
    let e = l.length ? one(l) : null;
    if (!e) { e = { kind, name: kind === "cast" ? personName() : KINDS[kind].name() }; made.push(e); }
    used.add(e.name); return e;
  })());
  let t = s.text.replace(/\{(cu|cr|c|s|g|f|r|m|a|e)(\d)\.(\w+)\}/g, (m, p, n, f) => {
    const e = ent(p, n); if (f === "name") return e.name;
    const k = FIELD[p][f], at = p === "c" ? k : "f:" + k;
    return String(e[at] || (e[at] = p === "c" ? personIdea(k) : idea(REF[p][0], k))).replace(/[.]+$/, "");
  });
  t = t.replace(/\{([\w.]+)\}/g, (m, k) => (T[k] ? from(k) : m)).replace(/([^.!?:] )The (?=[A-Z])/g, "$1the ");
  return { id: s.id, t: t[0].toUpperCase() + t.slice(1), made };
}
