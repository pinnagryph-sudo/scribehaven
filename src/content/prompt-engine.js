/* Made by tools/from-scriptorium.mjs. This is the prompt engine of Scriptorium, unchanged. */
import WC from "./prompt-data.json";
export const db = { settings: { adult: true, promptStyle: "complex", promptExtras: ["other", "twist"], promptExtrasSimple: [] }, promptRecent: {} };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
WC.omegaRuleDefs = [
  { key: 'designations', label: 'Designations', options: [['abo', 'Alpha, beta and omega'], ['extended', 'Extra designations too (gamma, delta, enigma)']] },
  { key: 'society', label: 'Society', options: [['regulated', 'Registries, designation laws and discrimination'], ['open', 'Designations are public and ordinary'], ['hidden', 'Designations are hidden from most people']] },
  { key: 'bonds', label: 'Bonds', options: [['permanent', 'A bonding bite is permanent'], ['breakable', 'Bonds can be broken, at a cost'], ['none', 'No bonds']] },
  { key: 'carrying', label: 'Pregnancy', options: [['any', 'Omegas of any gender can carry'], ['female', 'Only female omegas can carry'], ['none', 'No pregnancy plots']] },
  { key: 'ruts', label: 'Ruts', options: [['yes', 'Alphas have ruts'], ['no', 'No ruts']] },
  { key: 'voice', label: 'Command voice', options: [['no', 'No command voice'], ['yes', 'Alphas have a command voice']] },
  { key: 'scentMatch', label: 'Scent matches', options: [['yes', 'Scent matches exist'], ['no', 'No scent matches']] },
  { key: 'animal', label: 'Animal side', options: [['none', 'No animal side'], ['shifter', 'They also shift']] },
  { key: 'presentAge', label: 'Earliest presentation age', number: true, min: 18, max: 40 }
];
WC.omegaRuleDefaults = { designations: 'abo', society: 'regulated', bonds: 'permanent', carrying: 'any', ruts: 'yes', voice: 'no', scentMatch: 'yes', animal: 'none', presentAge: 18 };

// Which rule a line depends on. A line that matches a gate appears only when the rule allows it.
WC.omegaGates = [
  [/\bbreak(?:ing)? (?:a|the) bond|\bbroken bonds?\b|\bbond broke\b|\bbonds? can break/i, r => r.bonds === 'breakable'],
  [/\b(bond|bonds|bonded|bonding|unbonded|unbondable|bite scar|claiming bite|bonding bite)\b/i, r => r.bonds !== 'none'],
  [/\b(carrying|expecting|pregnan\w*)\b/i, r => r.carrying !== 'none'],
  [/\b(he's|he is) (carrying|expecting|pregnant)\b|\bmale omega who is (carrying|expecting)/i, r => r.carrying === 'any'],
  [/\bruts?\b/i, r => r.ruts === 'yes'],
  [/\bcommand voice\b|\bthe voice\b|\btheir voice on\b/i, r => r.voice === 'yes'],
  [/\bscent[- ]match(?:es|ed)?\b|\bperfect match\b/i, r => r.scentMatch === 'yes'],
  [/\b(registry|registered|unregistered|registration|designation law|hearing|protest|rights|illegal|bans omegas|fires unbonded|forbidden to omegas|black-market|smuggl\w*|forged designation)\b/i, r => r.society === 'regulated'],
  [/\b(designations are real|nobody outside the pack knows|a world that doesn't know)\b/i, r => r.society === 'hidden'],
  [/\b(enigma|enigmas|gamma|delta|sigma)\b/i, r => r.designations === 'extended'],
  [/\b(shift|shifts|shifted|shifting|shifter|full moon|run with the pack)\b/i, r => r.animal === 'shifter'],
  [/\btwenty-nine\b/i, r => (r.presentAge || 18) <= 29], [/\bthirty-one\b/i, r => (r.presentAge || 18) <= 31], [/\bthirty-four\b/i, r => (r.presentAge || 18) <= 34]
];

const pick = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];
function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const genreById = id => WC.genres.find(g => g.id === id);
// Combination genres inherit from their two parents: the first parent's theme colors the page,
// the second's colors accents and panels, and the combo is 18+ / adults-only if either parent is.
(function initGenres() {
  for (const g of WC.genres) {
    if (!g.combo) continue;
    const [a, b] = g.combo.map(genreById);
    if (!a || !b) { g.broken = true; continue; }
    g.theme = g.theme || a.theme; g.accentTheme = g.accentTheme || b.theme;
    g.adult = !!(a.adult || b.adult); g.adultsOnly = !!(g.adult || a.adultsOnly || b.adultsOnly);
  }
  WC.genres = WC.genres.filter(g => !g.broken);
})();
const availableGenres = () => WC.genres;
// Core sections are always part of a prompt; extra sections can be switched on from the Prompts page.
const SLOTS = [
  { key: 'genre', label: 'Genre' }, { key: 'character', label: 'Character' }, { key: 'setting', label: 'Setting' },
  { key: 'conflict', label: 'Conflict' }, { key: 'constraint', label: 'Constraint' }
];
const EXTRAS = [
  { key: 'other', label: 'Also in the story' }, { key: 'object', label: 'Featuring' }, { key: 'stakes', label: 'Stakes' },
  { key: 'twist', label: 'Twist' }, { key: 'tone', label: 'Tone' }
];
// Labels a reader shops by: how explicit, how it ends, and how consent works. Shown whenever a genre has them.
const LABELS = [{ key: 'heat', label: 'Heat level' }, { key: 'ending', label: 'Ending' }, { key: 'consent', label: 'Consent' }];
const ALL_KEYS = [...SLOTS.map(s => s.key), ...EXTRAS.map(e => e.key), ...LABELS.map(l => l.key)];
// Safety backstop: adults-only genres never use a prompt line containing a child-related word,
// even if someone adds one to a content pack by mistake. Assembled characters and settings are checked too.
const CHILD_TERMS = /\b(child|children|childhood|childlike|kid|kids|kiddo|teen|teens|teenage|teenaged|teenager|teenagers|tween|boy|boys|boyish|girl|girls|girlish|lad|lass|student|students|pupil|pupils|school|schools|schoolgirl|schoolboy|schoolyard|classmate|classmates|prodigy|young|younger|youngest|youth|youthful|minor|minors|underage|baby|babies|infant|toddler|daughter|daughters|son|sons|stepdaughter|stepson|niece|nephew|adolescent|adolescence|juvenile|orphan|orphans|freshman|sophomore|preteen|puberty|virgin|innocent|innocence|little|petite|cub|cubs|pup|pups|whelp|whelps|fledgling|hatchling|foal|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)\b|\d+\s*-?\s*years?\s*-?\s*old|year-old/i;
// Adults-only genres also leave out corpse beings and any line that puts a character in animal form.
const ADULT_SKIP = /\b(jiangshi|ghouls?|manananggal|aswang|penanggalan|corpses?|zombies?|rotting|carrion)\b|\b(stuck|trapped) in (?:\w+ )?form\b|\b(can't|won't|couldn't) (change|shift) back\b|\bshape of an? \b|\bin (wolf|animal|horse|fox|bear|beast|seal|cat) form\b|\bstep-?(brother|sister|sibling|father|mother|dad|mom|parent)s?\b/i;
const adultSafe = x => !CHILD_TERMS.test(x) && !ADULT_SKIP.test(x);
const isAdultsOnly = genreId => { const g = genreById(genreId); return !!(g && (g.adult || g.adultsOnly)); };
const genreTables = genreId => (WC.promptGenres && WC.promptGenres[genreId]) || null;
// Which parent each part comes from in a combination genre: characters from the first, conflicts and the second
// character (often a love interest) from the second, everything else from both. A combination can override this
// with `from` ('a', 'b', 'both', or 'own' for only its own lines; see prompt-combos.js).
const COMBO_FROM = { character: 'a', descriptor: 'a', role: 'a', hook: 'a', place: 'both', when: 'both', conflict: 'b', constraint: 'both', twist: 'both', stakes: 'both', object: 'both', other: 'b', tone: 'both' };
const SHARED_KEYS = ['descriptor', 'hook', 'when', 'twist', 'stakes', 'object', 'other', 'tone', 'constraint'];
// The full list for one part of one genre: its own lines, the shared lines it uses, and a combo's parents.
/* ---------- Omegaverse rules ----------
   A writer's ruleset (the default one, or one saved on a world) decides which omegaverse lines can appear. */
function omegaRulesSource() { const id = db.settings.omegaWorld; const w = id && (db.worlds || []).find(x => x.id === id && x.omegaRules); return w || null; }
function omegaRules() { const w = omegaRulesSource(); return { ...(WC.omegaRuleDefaults || {}), ...(w ? w.omegaRules : (db.settings.omegaRules || {})) }; }
const usesOmega = genreId => { const g = genreById(genreId); return genreId === 'omegaverse' || !!(g && g.combo && g.combo.some(usesOmega)); };
const omegaOk = (line, r = omegaRules()) => (WC.omegaGates || []).every(([re, ok]) => !re.test(line) || ok(r));
const omegaSig = () => JSON.stringify(omegaRules());
function partPool(key, genreId) {
  const g = genreById(genreId); const t = genreTables(genreId) || {};
  let pool;
  if (g && g.combo) {
    const from = (g.from && (g.from[key] || ((key === 'place' || key === 'when') && g.from.setting))) || COMBO_FROM[key] || 'both';
    const extra = ((WC.promptCombos || {})[genreId] || {})[key] || [];
    // 'own' means only the combination's own lines: neither parent's.
    pool = [...(t[key] || []), ...extra, ...(from === 'a' || from === 'both' ? partPool(key, g.combo[0]) : []), ...(from === 'b' || from === 'both' ? partPool(key, g.combo[1]) : [])];
  } else {
    const own = key === 'place' ? [...(t.setting || []), ...(t.place || [])] : (t[key] || []);
    const usesShared = t.useShared !== false && SHARED_KEYS.includes(key) && (!t.sharedParts || t.sharedParts.includes(key));
    const shared = usesShared ? [...(WC.promptShared[key] || []), ...(t.speculative ? (WC.promptShared[key + '_spec'] || []) : [])] : [];
    pool = [...own, ...shared];
  }
  pool = [...new Set(pool)];
  if (isAdultsOnly(genreId)) pool = pool.filter(adultSafe);
  if (usesOmega(genreId)) { const r = omegaRules(); pool = pool.filter(x => omegaOk(x, r)); }
  return pool;
}
const genreChoices = () => availableGenres().filter(g => g.combo || genreTables(g.id)).map(g => g.id);
// Kept for older callers and tests: the list a slot draws from.
function slotPool(key, genreId) {
  if (key === 'genre') return genreChoices();
  const pool = partPool(key === 'setting' ? 'place' : key, genreId);
  return pool.length ? pool : (key === 'constraint' ? ['free write: no constraint'] : []);
}
function extrasFor(genreId) {
  const g = genreById(genreId);
  if (g && g.combo) { const a = extrasFor(g.combo[0]), b = extrasFor(g.combo[1]); return EXTRAS.map(e => e.key).filter(k => a.includes(k) || b.includes(k)); }
  const t = genreTables(genreId) || {}; if (t.template) return [];
  return t.extras || EXTRAS.map(e => e.key);
}
function slotLabel(key, genreId) {
  const g = genreById(genreId); const ids = g && g.combo ? [g.combo[1], g.combo[0]] : [genreId];
  for (const id of ids) { const t = genreTables(id); if (t && t.labels && t.labels[key]) return t.labels[key]; }
  return ([...SLOTS, ...EXTRAS, ...LABELS].find(s => s.key === key) || {}).label || key;
}
// Simple and Complex each remember their own extra sections (Simple starts with none).
const extrasKey = () => db.settings.promptStyle === 'simple' ? 'promptExtrasSimple' : 'promptExtras';
const enabledExtras = genreId => { const on = db.settings[extrasKey()] || []; return extrasFor(genreId).filter(k => on.includes(k)); };

// No-repeat memory: each list remembers what it showed recently and skips those lines until most of the list has
// had a turn. The memory is saved, so it holds across sessions. (Seeded picks, like the daily prompt, skip it.)
// `full` is the whole list when `pool` is only the part that fits this prompt: the memory stays sized to the whole list.
function pickFresh(pool, memKey, rnd, full = pool) {
  if (!pool.length) return '';
  if (rnd !== Math.random || !memKey) return pick(pool, rnd);
  const mem = db.promptRecent || (db.promptRecent = {});
  let recent = mem[memKey] || [];
  let fresh = pool.filter(x => !recent.includes(x));
  if (!fresh.length) { recent = recent.filter(x => !pool.includes(x)); fresh = pool; }
  const v = pick(fresh, rnd);
  recent = [...recent, v];
  mem[memKey] = recent.slice(-Math.max(1, Math.min(200, Math.floor(full.length * 0.85))));
  return v;
}
// Simple prompts are short and plain; Complex prompts build characters, settings and conflicts from more parts.
const isComplex = () => db.settings.promptStyle !== 'simple';
// Trope families for Complex conflicts. A combination genre uses the parent its conflicts come from.
function tropePool(genreId) {
  const g = genreById(genreId);
  let list = ((WC.promptTropes || {})[genreId] || []).map(t => ({ ...t, family: genreId + ':' + t.family, join: t.join || ' ' }));
  if (g && g.combo) { const from = (g.from && g.from.conflict) || COMBO_FROM.conflict; const replaced = list.flatMap(t => t.replaces || []); list = [...list, ...[...(from === 'a' || from === 'both' ? tropePool(g.combo[0]) : []), ...(from === 'b' || from === 'both' ? tropePool(g.combo[1]) : [])].filter(t => !replaced.some(r => t.family.endsWith(':' + r)))]; }
  if (isAdultsOnly(genreId)) list = list.map(t => ({ ...t, core: t.core.filter(adultSafe), details: t.details.filter(adultSafe) })).filter(t => t.core.length && t.details.length);
  if (usesOmega(genreId)) { const r = omegaRules(); list = list.map(t => ({ ...t, core: t.core.filter(x => omegaOk(x, r)), details: t.details.filter(x => omegaOk(x, r)) })).filter(t => t.core.length && t.details.length); }
  return list;
}
const tropeLine = (t, core, detail) => /^[,:;]/.test(detail) ? core + detail : core + (t.join === ' ' && /^and /.test(detail) ? ', ' : t.join) + detail;
// Which plot family a one-line conflict belongs to: a trope's listed lines, otherwise lines with mostly the same words.
const famCache = new Map();
const FAM_STOP = new Set('a the to of and in their them they is with for who on at an has from that it by as be are one must after into out up your but or not have'.split(' '));
const famWords = s => new Set(s.toLowerCase().replace(/[^a-z ]/g, ' ').split(/ +/).filter(w => w.length > 3 && !FAM_STOP.has(w)).map(w => w.replace(/(ing|ed|es|s)$/, '')));
function conflictFamilies(genreId) {
  const key = genreId + (db.settings.adult ? '+a' : '') + (usesOmega(genreId) ? omegaSig() : ''); if (famCache.has(key)) return famCache.get(key);
  const pool = partPool('conflict', genreId), fam = new Map();
  for (const t of tropePool(genreId)) for (const l of (t.lines || [])) fam.set(l, t.family);
  const words = pool.map(famWords);
  pool.forEach((l, i) => { if (fam.has(l)) return; for (let j = 0; j < i; j++) { const a = words[i], b = words[j]; const same = [...a].filter(x => b.has(x)).length; const all = new Set([...a, ...b]).size; if (same >= 2 && all && same / all >= 0.34) { fam.set(l, fam.get(pool[j])); return; } } fam.set(l, 'line:' + l); });
  famCache.set(key, fam); return fam;
}
// Picks a conflict, skipping recent lines and recent plot families, so two prompts in a row don't tell the same story.
function pickConflict(genre, rnd, avoid = {}) {
  // Leave out plots that name a place or an occasion when another part already sets it (unless nothing else is left).
  // ...and plots that repeat the character's own role ("a medium ... falls for the medium").
  const roleRe = avoid.role ? new RegExp(`\\b${avoid.role.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') : null;
  // Regency plots ("the end of the Season", "the scandal sheet") only go to characters from that world.
  const SEASON_RE = /\bthe Season\b|scandal sheet/i, HIST_ROLE = /\b(duke|duchess|earl|countess|lady|lord|governess|wallflower|debutante|heiress|viscount|courtesan|marquess)\b/i;
  const eraOk = l => !SEASON_RE.test(l) || HIST_ROLE.test(avoid.role || '');
  const fits = l => eraOk(l) && (avoid.desig === undefined || desigOk(avoid.desig, l)) && !(avoid.place && isPlaced(l)) && !(avoid.time && isTimed(l)) && !(avoid.deadline && hasDeadline(l)) && !(roleRe && roleRe.test(l));
  const allPool = partPool('conflict', genre), fitPool = allPool.filter(fits);
  const pool = fitPool.length ? fitPool : allPool;
  const allTropes = isComplex() ? tropePool(genre) : [];
  const fitTropes = allTropes.map(t => ({ ...t, core: t.core.filter(fits), details: t.details.filter(fits) })).filter(t => t.core.length && t.details.length);
  const tropes = fitTropes.length || !allTropes.length ? fitTropes : allTropes;
  if (!pool.length && !tropes.length) return '';
  const fams = conflictFamilies(genre); const famOf = l => fams.get(l) || 'line:' + l;
  const remember = rnd === Math.random; const mem = db.promptRecent || (db.promptRecent = {});
  const famKey = genre + '|plot', recentFam = remember ? (mem[famKey] || []) : [];
  const nFam = new Set([...pool.map(famOf), ...tropes.map(t => t.family)]).size;
  const noteFam = f => { if (remember) mem[famKey] = [...recentFam, f].slice(-Math.max(1, Math.min(10, Math.floor(nFam * 0.5)))); };
  const lastFam = recentFam[recentFam.length - 1];
  const recentLines = remember ? (mem[genre + '|conflict'] || []) : [];
  // Plain lines that are fresh and not a recent kind of plot.
  const freshPlain = remember ? pool.filter(l => !recentLines.includes(l) && !recentFam.includes(famOf(l))) : pool;
  const useTrope = tropes.length && (!pool.length || rnd() < 0.8 || (remember && !freshPlain.length));
  if (useTrope) {
    const pickFrom = [tropes.filter(t => !recentFam.includes(t.family)), tropes.filter(t => t.family !== lastFam), tropes].find(l => l.length);
    const name = pickFresh(pickFrom.map(t => t.family), remember ? genre + '|trope' : '', rnd); const t = tropes.find(x => x.family === name);
    // Check the joined line too: a place can appear only once core and detail meet.
    let line = ''; for (let i = 0; i < 10; i++) { line = tropeLine(t, pick(t.core, rnd), pickFresh(t.details, remember ? genre + '|detail|' + t.family : '', rnd)); if (fits(line)) break; }
    if (!fits(line) && fitPool.length) line = pick(fitPool, rnd); // rare: no version of this family fits, so use a plain plot that does
    noteFam(t.family); return line;
  }
  if (!remember) return pick(pool, rnd);
  // Never the same kind of plot as last time; after that, prefer lines that haven't come up recently.
  const options = [freshPlain, pool.filter(l => famOf(l) !== lastFam && !recentLines.includes(l)), pool.filter(l => famOf(l) !== lastFam), pool].find(l => l.length);
  const v = pick(options, rnd);
  mem[genre + '|conflict'] = [...recentLines, v].slice(-Math.max(1, Math.min(200, Math.floor(pool.length * 0.85))));
  noteFam(famOf(v)); return v;
}
const article = w => /^(hour|honest|heir|honou?r)/i.test(w) || /^[AEFHILMNORSX][A-Z0-9]+\b/.test(w) ? 'an' : (/^[aeiou]/i.test(w) && !/^(uni|use|usu|eu|one|once|ewe)/i.test(w) ? 'an' : 'a');
function safeCompose(genre, make) { for (let i = 0; i < 30; i++) { const v = make(); if (!isAdultsOnly(genre) || adultSafe(v)) return v; } return ''; }
/* Keeping prompts believable: the character, setting and plot can each bring their own place or time, so only one
   part gets to set the scene. A plot or ready-made character that names a place ("at a funeral", "busking in a train
   station") replaces the setting, and a plot that names an occasion ("on Valentine's Day") drops the setting's time. */
const SCENE_NOUNS = 'village|commune|hometown|dinner|dinner party|book launch|launch party|panic room|escape room|reading of the will|knitting circle|retirement community|baking competition|poetry night|scriptorium|liner|boom town|séance|seance|funeral|wedding|reunion|festival|party|gala|ball|masquerade|auction|conference|convention|retreat|resort|trip|tour|cruise|layover|hotel|motel|inn|tavern|airport|station|platform|train|carriage|ferry|ship|yacht|boat|sailboat|plane|flight|bus|van|taxi|lift|elevator|laundromat|bar|pub|restaurant|caf[eé]|diner|bakery|kitchen|shop|store|boutique|library|bookshop|museum|gallery|hospital|ward|clinic|office|cabin|lodge|castle|dungeon|cellar|attic|basement|island|lighthouse|forest|woods|desert|mountains?|church|chapel|cathedral|temple|monastery|convent|prison|cell|compound|mansion|manor|estate|farm|vineyard|ranch|beach|lake|river|sea|ocean|harbou?r|dock|pier|palace|court|courtroom|club|casino|stadium|arena|theatre|theater|cinema|carnival|circus|fair|market|cemetery|graveyard|crypt|tomb|asylum|lab|laboratory|base|spaceship|starship|submarine|bunker|tower|pass|camp|barracks|battlefield|trench|garden|greenhouse|orchard|allotment|alley|street|bridge|tunnel|subway|mine|quarry|factory|warehouse|studio|set|stage|ballroom|throne room|chamber|suite|apartment|house|home|cottage|bedroom|bathroom|sauna|spa|gym|pool|rink|slope|summit|glacier|tundra|jungle|swamp|marsh|bayou|canyon|cave|cavern|ruins|catacombs?|labyrinth|maze|shelter|hideout|safe house|motorway|highway|road|car|dining car|park|class|lesson|negotiations?|mission|jury|show|border|coronation|banquet|feast|ceremony|vigil|wake|protest|rally|trail|meeting|summit|wedding reception|reception|premiere|opening night|recital|concert|gig|tournament|race|expedition|voyage|journey|pilgrimage|siege|battle|war camp|front line';
const PLACED_RE = new RegExp(`\\b(at|in|on|off|aboard|inside|during|beneath|under|across|through|along|into|to|for|in the middle of)\\s+(?:a|an|the|their|his|her|every|one|this|that)\\s+(?:[\\w'’-]+\\s+){0,5}?(?:${SCENE_NOUNS})s?\\b(?!['’]s)`, 'i');
const OCCASION_RE = /\b(valentine|christmas|new year|halloween|midsummer|midwinter|midnight|a\.m\.|p\.m\.|dawn|dusk|sunrise|sunset|tonight|the night (of|before)|wedding day|wedding night|honeymoon|anniversary|birthday|eclipse|full moon|solstice|first day of|last day of|last night of|first night of|eve of|night before)/i;
// A countdown ("has one week left to live", "by dawn"): a character's and a plot's shouldn't both run at once.
const DEADLINE_RE = /\b((one|two|three|four|five|six|seven|ten|twelve|thirty|forty|\d+)[ -](days?|weeks?|hours?|months?|nights?)|by (dawn|midnight|sunrise|sunset|morning|nightfall|midsummer)|before (dawn|sunrise|sunset|midnight|morning|the full moon|the thaw|the spring thaw)|until (dawn|morning|sunrise)|left to live|countdown|deadline)\b/i;
const hasDeadline = s => DEADLINE_RE.test(s || '');
// Backstory ("raised in a fae court") isn't where the story happens, so it doesn't count.
const isPlaced = s => PLACED_RE.test((s || '').replace(/\b(raised|born|grew up|trained|educated|exiled from|banished from) (in|on|at|from) [^,.]*/gi, ''));
const isTimed = s => OCCASION_RE.test(s || '');
const hasWhen = (genre, setting) => !!setting && partPool('when', genre).some(w => setting.endsWith(' ' + w));
// Twists and other extras that only make sense if the prompt already has something ("the fake relationship was real"
// needs a fake relationship). Each rule: [what the line mentions, what the rest of the prompt must mention].
const NEEDS = [
  [/fake relationship|fake (date|engagement|fianc)/i, /fake|pretend/i], [/\brival\b/i, /rival/i], [/matchmaker/i, /matchmak|set up|blind date|app\b/i],
  [/^the letters?\b|letter was never sent/i, /letter|note|correspond|pen pal|writ/i], [/\bthe ex\b/i, /\bex\b|former lover|divorc|first love|second chance/i],
  [/inheritance/i, /inherit|estate|will\b|heir/i], [/grumpy one/i, /grump|gruff|surly|grouch/i], [/behind masks|masked partner/i, /mask/i],
  [/the arrangement/i, /arrange|contract|deal|bargain|convenience|agree|pretend/i], [/the bet\b/i, /\bbet\b|wager/i], [/vow of celibacy/i, /celiba|vow|priest|monk|nun/i],
  [/the client/i, /client|paid|hire|escort|courtesan|booked/i], [/the third\b/i, /third|couple|marriage|married/i], [/the demon\b|demon is/i, /demon|incubus|succubus|hell/i],
  [/the dominant/i, /domin|control|collar|scene|kink|power/i], [/one-night stand/i, /one-night|one night|stranger|masquerade/i], [/paid to seduce/i, /seduc|paid|hire/i],
  [/revenge target/i, /revenge/i], [/kidnap|ransom|captor|captive|hostage|rescuer|\bcell\b|caged/i, /kidnap|captiv|captor|ransom|hostage|prison|dungeon|cell\b|held|abduct|cage|kept|taken|guest in a house/i],
  [/the dungeon/i, /dungeon/i], [/the cult\b/i, /cult/i], [/the confession/i, /confess/i], [/prophecy/i, /prophec|chosen/i], [/mentor/i, /mentor|teacher|master|apprentic|train/i],
  [/person they're protecting|the person they protect/i, /protect|bodyguard|guard/i], [/the rescue\b/i, /rescue|save|free|escape/i], [/the treasure/i, /treasure|steal|heist|hunt|map|relic/i],
  [/the cure/i, /cure|plague|disease|sick|vaccine|antidote|curse/i], [/crime hasn't happened/i, /crime|case|murder|detect|investigat|kill/i], [/the war ended/i, /war|soldier|battle|army|front/i],
  [/missing person|missing classmate|missing sister/i, /missing|disappear|vanish|lost/i], [/the witness/i, /witness/i], [/photograph/i, /photo|camera|picture/i], [/the deal\b/i, /deal|bargain|contract|pact|promise/i],
  [/they mourned|they're grieving|wrong grave/i, /grie|mourn|dead|funeral|death|lost|widow|ghost|grave/i], [/told to the killer|the killer|the victim|the detective|two murders|the corpse|the accomplice|the butler/i, /murder|kill|detect|case|body|crime|victim|investigat|sleuth|death/i],
  [/the monster/i, /monster|creature|beast|thing/i], [/the map\b/i, /map/i], [/the god\b|god they pray/i, /\bgods?\b|pray|temple|faith|divine/i], [/the curse|curse was/i, /curse|hex|spell|witch/i],
  [/radio/i, /radio|signal|broadcast/i], [/birth parent|stranger was/i, /stranger|adopt|foster|birth parent|orphan/i], [/the house\b/i, /house|home|manor|mansion|cottage|estate|inherit/i],
  [/the diary/i, /diary|journal/i], [/the dragon/i, /dragon/i], [/fae queen/i, /\bfae|fairy|faerie/i], [/dark lord/i, /dark lord|villain|evil|tyrant|empire/i], [/the sword/i, /sword|blade|knight/i],
  [/kingdom they're saving/i, /kingdom|save|crown|realm/i], [/chosen one/i, /chosen|prophec/i], [/they are the AI/i, /\bAI\b|android|synthetic|machine|memor|robot/i], [/the colony/i, /colon/i],
  [/distress signal/i, /distress|signal|call/i], [/the ship\b/i, /\bship|crew|orbit|station/i], [/the mission/i, /mission/i], [/enemy fleet/i, /fleet|war|enemy|armada/i], [/the aliens/i, /alien|contact/i],
  [/invasion/i, /invasion|alien|invad/i], [/popular kid|sending the notes/i, /note|anonymous|bull|secret|messag/i], [/the portal/i, /portal|door|gate/i], [/the teacher/i, /teacher|school|class/i],
  [/the prank/i, /prank/i], [/familiar/i, /familiar|witch/i], [/the spell/i, /spell|curse|hex/i], [/the skeptic/i, /skeptic|believ|doubt|debunk/i], [/the coven/i, /coven|witch/i],
  [/ingredient|the potion/i, /potion|ingredient|recipe|brew|cure|alchem/i], [/the ghost|is a ghost/i, /ghost|spirit|haunt|dead|medium/i], [/exorcist/i, /exorc|possess|demon/i],
  [/the hunter/i, /hunter|hunt/i], [/the alpha/i, /alpha|pack/i], [/mate bond/i, /mate|bond/i], [/\bpack\b/i, /pack/i], [/the target|their handler/i, /handler|spy|agent|target|mission|assassin/i],
  [/the bomb/i, /bomb|explos|attack/i], [/the mole/i, /mole|spy|agent|leak|traitor/i], [/the agency/i, /agency|agent|spy/i], [/conspiracy/i, /conspir|cover-up|cover up/i], [/the heist/i, /heist|steal|thief|rob|vault/i],
  [/their anniversary|only one of them remembered/i, /spouse|married|marriage|partner|anniversar|husband|wife/i], [/the stranger is/i, /stranger/i], [/the rules\b/i, /rule|contract|policy|game/i],
  [/the town\b/i, /town|village|neighbo|county|local/i], [/the city itself/i, /city/i], [/haunting the house/i, /house|home|manor|mansion|cottage/i], [/inside the grave|the call is coming/i, /call|phone|voice|grave/i],
  [/the door only opens/i, /door|room|locked|cell/i], [/the thing in the walls/i, /wall|house|home|apartment/i], [/the hero is the one keeping them/i, /captiv|cage|kept|prisoner|captor|held/i],
  [/the person who paid for the kidnapping/i, /kidnap|abduct|taken/i], [/fellow prisoner|the guard who/i, /prison|cell|dungeon|captiv|held|kept|guard/i], [/the crime boss who owns their debt/i, /debt|crime|mob|cartel|owe/i]
];
NEEDS.push([/\bthe ghost\b/i, /ghost|spirit|dead|séance|seance|haunt/i], [/\ba pride's\b/i, /pride|lion/i], [/\bthe fae\b/i, /\bfae|faerie|fairy/i], [/\bthe dominant\b/i, /dominant|control|contract|scene|kink|club|rope/i]);
NEEDS.push([/the villain/i, /villain|enemy|rival|dark lord|tyrant|nemesis|warlord|killer|monster/i]);
// Creatures, bonds and beings from the shared modules (prompt-modules.js).
NEEDS.push(
  [/the registry/i, /regist|census|government|public/i], [/sealskin|feather cloak/i, /selkie|sealskin|swan|cloak/i], [/the feral shifter/i, /feral/i],
  [/the challenger/i, /challeng|dominance|fight/i], [/never a beta/i, /\bbeta|omega|suppress|scent|designation/i], [/the human spouse/i, /spouse|married|husband|wife/i],
  [/the territory/i, /territor|land/i], [/shifter gene/i, /shift/i], [/their animal side/i, /shift|animal|pack|clan|pride/i],
  [/the offerings/i, /offering|shrine|temple|worship|\bgods?\b|spirit|milk/i], [/the binding/i, /bind|bound/i], [/the soul they were sent/i, /soul|reap|collect|shinigami|psychopomp|ferryman|death/i],
  [/heaven filed/i, /angel|heaven|soul|dead|reaper|\bgods?\b|demon/i], [/the spirit\b/i, /spirit|ghost|haunt|dead|\bgods?\b|shrine|domovoi|duppy/i], [/river god/i, /river|\bgods?\b|dam\b|dammed/i],
  [/the bargain/i, /bargain|deal|favor|wish|promise|name/i], [/changeling|under the hill|\bthe fae\b|what's wearing them/i, /\bfae\b|fair(y|ies)|faerie|changeling|court|\bhill\b|revel|sidhe|seelie|brownie|púca|redcap|wild hunt/i],
  [/the egg\b/i, /\begg|hatch/i], [/the bond\b/i, /bond|rider|dragon|griffin|wyvern|mount|familiar|wolf/i], [/extinct breed/i, /extinct|breed|egg|dragon|griffin/i],
  [/their mount/i, /rider|mount|dragon|griffin|wyvern|pegasus|\broc\b|ride/i], [/war college/i, /college|cadet|trial/i], [/the dragons chose/i, /dragon/i],
  [/side of the river/i, /river|delta|canal|bridge|valley|ferry/i],
  [/the person they're investigating/i, /investigat|digging|sleuth|mystery|missing|podcast|case/i], [/secret society/i, /society|club|initiat/i],
  [/the competition\b/i, /competition|contest|tournament|team|race|prize/i], [/the anonymous notes/i, /note|anonymous|locker|messag/i],
  [/the new kid/i, /new kid|new transfer|new-in-town|moved here|new in town|exchange/i],
  [/the money\b/i, /money|win|lottery|debt|inherit|fortune|pay|cash|business/i], [/the friendship/i, /friend/i],
  [/the nanny/i, /nanny|housekeeper|live-in|family/i], [/the stalker/i, /stalk|follow|watch|online|stranger|neighbor/i], [/the spouse\b/i, /spouse|married|husband|wife|partner/i],
  [/perfect neighbor/i, /neighbor|next door|street|community/i], [/second phone/i, /phone|spouse|partner|husband|wife/i], [/the survivor\b/i, /surviv|crash|attack|hostage|only one/i],
  [/the weapon\b/i, /weapon|murder|kill|gun|knife|poison|body|death|room/i], [/the dead man\b|time of death/i, /dead|death|body|murder|kill|victim|corpse|case/i],
  [/rival investigator/i, /investigat|case|detect|sleuth|clue/i],
  [/the AI\b/, /\bAI\b|android|machine|robot|computer|program|ship's mind/i], [/the signal/i, /signal|message|transmission|broadcast|radio|call/i],
  [/the planet\b/i, /planet|world|colony|terraform|moon/i], [/the time traveler/i, /time|loop|past|future|timeline/i], [/the resistance/i, /resist|uprising|rebel|regime|government/i],
  [/the copy\b/i, /copy|clone|upload|scan|duplicate/i], [/the dead crew member/i, /crew|ship|station/i],
  [/the voice\b/i, /voice|call|hear|radio|message|phone|whisper|static/i], [/the safe room/i, /room|house|lock|hide|shelter|safe/i],
  [/survivors from last time/i, /last|before|again|return|survivor|every year|every winter|camp/i], [/in the car\b/i, /\bcar\b|drive|road|highway|rest stop/i],
  [/the photos\b/i, /photo|camera|picture|phone/i], [/the first death/i, /death|dead|die|kill|body|vanish|missing|sacrifice/i], [/called for help/i, /call|help|rescue|phone|radio/i],
  [/moving things/i, /moved|moving|house|room|stairs|door/i],
  [/the heir\b/i, /heir|crown|prince|princess|throne|king|queen|succession/i], [/the crown is/i, /crown|throne|king|queen|heir/i], [/the hero's|the hero\b/i, /hero|chosen|legend|quest|prophec|knight/i],
  [/the war was/i, /war|battle|army|siege|soldier|front|kingdom|crown/i], [/the treaty/i, /treaty|peace|war|summit|border|alliance/i], [/the quest\b/i, /quest|journey|mission|escort|prophec|chosen/i],
  [/the magic they're protecting/i, /magic|spell|protect|guard|ward/i],
  [/the grimoire/i, /grimoire|spellbook|book/i], [/licensing board/i, /licens|board|inspector|law|exam/i], [/the ritual\b/i, /ritual|summon|spell|coven/i],
  [/somebody's familiar/i, /familiar|witch|coven|magic/i],
  [/the dead have been lying/i, /dead|ghost|spirit|medium|séance/i], [/the medium who trained/i, /medium|psychic|seer|gift/i], [/the deal was made/i, /deal|contract|crossroads|demon|bargain/i],
  [/the living person they're protecting/i, /protect|guard|ghost|spirit|dead/i], [/the haunting started/i, /haunt|ghost|house|spirit|visit|dead/i], [/the angel and the demon/i, /angel|demon|heaven|hell/i],
  [/the same ghost/i, /ghost|spirit|dead|séance|haunt/i], [/the exorcist/i, /exorc|possess|demon|priest/i], [/heaven is a cover/i, /angel|heaven|soul|dead|demon|god/i],
  [/old alpha/i, /alpha|pack|leader/i], [/the one who turned them/i, /turned|bite|bitten|newly/i], [/the bite didn't/i, /bite|bitten|turn/i],
  [/the scent they've/i, /scent|track|follow|hunt|smell/i], [/the healer/i, /healer|herb|medic|\bvet|doctor|nurse/i], [/the human they've been hiding/i, /human|secret|hid/i],
  [/the wolf\b/i, /wolf|wolves/i], [/the laughter/i, /laugh/i], [/the familiar\b/i, /familiar/i]
);
const needsMet = (line, ctx) => NEEDS.every(([what, need]) => !what.test(line || '') || need.test(ctx || ''));
const EXTRA_KEYS = ['other', 'object', 'stakes', 'twist'];
const promptContext = (p, except) => ['character', 'setting', 'conflict', ...EXTRA_KEYS].filter(k => k !== except).map(k => p[k] || '').join(' | ');
const usesTemplate = genre => !!(genreTables(genre) || {}).template;
// The dead and the deathless never get a hook about dying soon ("a ghost with one week left to live").
const UNDEAD_ROLE = /\b(ghost|duppy|revenant|vampire|strigoi|jiangshi|ghoul|poltergeist|banshee|reaper|shinigami|psychopomp|ferryman of the dead|pontianak|rusalka|spirit|golem|gargoyle|wraith|lich|zombie|immortal|deathless|god|angel|demon)\b/i;
const MORTAL_HOOK = /left to live|(days|weeks|months) from a death|declared dead|recently resurrected/i;
const hookClashes = (head, hook) => UNDEAD_ROLE.test(head) && MORTAL_HOOK.test(hook);
// Omegaverse: what a line asks of the main character's designation. Heats and nests are an omega's, ruts an alpha's,
// and only someone who hasn't presented (or a beta) can present late.
const desigOf = s => ((s || '').match(/^(?:an? )?(?:[\w-]+ ){0,2}?(alpha|beta|omega|enigma)\b/i) || [])[1]?.toLowerCase() || '';
const DESIG_NEED = [
  [/\b(their heat|into heat|in heat|heat leave|heat came|their omega designation|turned away from every heat clinic|outside a heat|nest|nests|nest-proud|heat-exhausted|expecting|carrying|first omega)\b/i, ['omega']],
  [/\b(passing as a beta|passes as a beta|hides their designation)\b/i, ['omega', 'alpha', 'enigma']],
  [/\bruts?\b|\bas the alpha at\b|\bcommand voice on\b/i, ['alpha', 'enigma']],
  [/\bpresents as an? (omega|alpha)\b/i, ['beta', '']]
];
const desigOk = (desig, line) => DESIG_NEED.every(([re, ok]) => !re.test(line) || ok.includes(desig));
// A plot that already names the love interest ("falls for the witch who cursed their ex").
const LOVE_PLOT = /\b(falls? for|falling for|in love with|feelings for|mate bond|fated mate|fated bond|bound by magic to|married off|political marriage|married by treaty|marriage of convenience|marry a|dating a|reunited with|fake a relationship with|pose as the mate of|thinking about the|bargain with|crush|seduced by|in bed with|hands off|their spouse|their husband|their wife|their partner|someone else's marriage|many years together|years of marriage|negotiate a scene with|limits, in writing, with|compartment with|overnight with|photographed by|poses for|into bed with|expecting by|pregnant by|one night with|feed from them|only donor|courted by|ends up with the|wakes beside|ghost who|in their dreams|lover every night|bed by mistake|seal a truce with|bed for appearances with|negotiating terms with|night with the|scent of|claiming mark|bound to a mage|bedroll with|companion for the winter|next meal|mating bond|stranded overnight with|reckless night with|captor|kidnapper|holding them|promised in marriage|the groom|obsessed with|object of someone's obsession|takes the bride|traded between|given away|handed over|marries into|contract they can't break|bound by a contract|falling in love|the spouse|starts sleeping with|their ex\b|one that got away|snowed in with|single bed with|poses as the mate of|assigned to guard|anonymous online lover|masked creator|fated mate|mated by treaty|political mating|hunting fantasy|chase with|friends-with-benefits|recognizes their mate|on their wedding day|forced to marry|fake relationship|the rake who|fakes a bond with|pretends to be bonded to|heat contract with|heat leave with|scent-matches with|perfect match for|rut with|locked in with|being courted|courting gift|bond with|broken bond from|one heat with|heat spent with)\b/i;
// Constraints that only work at some heat levels. Each entry: what the constraint says, and the heat levels it allows.
const LOW_HEAT = /^[123] of 5/, HIGH_HEAT = /^[45] of 5/;
const HEAT_CONSTRAINTS = [
  [/suggestive but never explicit|fade to black|keep the heat itself between scenes|write the negotiation, not the act|imply more than you show|closed door/i, LOW_HEAT],
  [/explicit but never crude/i, HIGH_HEAT]
];
const heatNeed = c => (HEAT_CONSTRAINTS.find(([re]) => re.test(c || '')) || [])[1] || null;
// Characters: a ready-made line now and then, otherwise built as [descriptor] [role] [hook].
function makeCharacter(genre, rnd, avoid = {}) {
  const noPlace = l => l.filter(x => !isPlaced(x));
  const whole = avoid.place ? noPlace(partPool('character', genre)) : partPool('character', genre), roles = partPool('role', genre);
  const descs = partPool('descriptor', genre), hooks = avoid.place ? noPlace(partPool('hook', genre)) : partPool('hook', genre);
  return safeCompose(genre, () => {
    const complex = isComplex();
    if (!roles.length || (whole.length && rnd() < (complex ? 0.12 : 0.25))) return pickFresh(whole, genre + '|character', rnd);
    const r = pickFresh(roles, genre + '|role', rnd);
    const omega = usesOmega(genre), dz = desigOf('a ' + r);
    let d = descs.length && rnd() < (complex ? 0.8 : 0.55) ? pickFresh(descs, genre + '|descriptor', rnd) : '';
    if (omega && d && !desigOk(dz, d)) d = '';
    const clash = (h) => hookClashes(`${d} ${r}`, h) || (omega && !desigOk(dz, h));
    let h = complex && hooks.length && rnd() < 0.75 ? pickFresh(hooks, genre + '|hook', rnd) : '';
    for (let i = 0; i < 8 && h && clash(h); i++) h = pickFresh(hooks, genre + '|hook', rnd);
    if (h && clash(h)) h = '';
    const head = d ? `${d} ${r}` : r;
    return `${article(head)} ${head}${h ? ' ' + h : ''}`;
  });
}
// Settings: a place, sometimes with a time or condition ("during a once-a-century eclipse").
const TIMED = /\b(a\.m\.|p\.m\.|midnight|dawn|dusk|night|morning|after|during|winter|summer|harvest|off-season|in fog|in the rain|storm|siege|blizzard|heatwave|closing|hours|recess|tuesday|sunday|valentine)/i;
// Weather that can't happen in a place: no frozen rivers on a Greek sailing trip, no heatwave at a ski lodge.
const COLD_WHEN = /froze|frozen|snow|thaw|winter|blizzard|frost|\bice\b/i, WARM_PLACE = /greek|tropic|desert|beach|island|sailing|summer|caribbean|mediterranean|savanna|jungle|oasis|riviera/i;
const HOT_WHEN = /heatwave|summer|drought/i, COLD_PLACE = /\bski|arctic|antarctic|glacier|snow|\bice\b|tundra|frozen|winter|polar/i;
// Seasons that can't share a scene: no Christmas festival "on the first day of spring", no harvest "on the first snow".
const WINTER_PLACE = /christmas|winter|snow|\bski\b|holiday market|frozen|glacier/i, NOT_WINTER_WHEN = /spring|summer|heatwave|harvest|thaw|drought/i;
const SUMMER_PLACE = /summer|harvest|heatwave|beach/i, WINTER_WHEN = /first snow|winter|christmas|blizzard|longest night|frost/i;
const whenFits = (pl, w) => !(COLD_WHEN.test(w) && WARM_PLACE.test(pl)) && !(HOT_WHEN.test(w) && COLD_PLACE.test(pl))
  && !(WINTER_PLACE.test(pl) && NOT_WINTER_WHEN.test(w)) && !(SUMMER_PLACE.test(pl) && WINTER_WHEN.test(w));
function makeSetting(genre, rnd, opts = {}) {
  const places = partPool('place', genre), allWhens = partPool('when', genre);
  return safeCompose(genre, () => {
    const pl = pickFresh(places, genre + '|place', rnd), whens = allWhens.filter(w => whenFits(pl, w));
    return (isComplex() && !opts.noWhen && !TIMED.test(pl) && whens.length && rnd() < 0.6) ? `${pl} ${pickFresh(whens, genre + '|when', rnd, allWhens)}` : pl;
  });
}
function makeSlot(key, genre, rnd, avoid = {}) {
  if (key === 'character') return makeCharacter(genre, rnd, avoid);
  if (key === 'setting') return makeSetting(genre, rnd, avoid);
  if (key === 'conflict') return safeCompose(genre, () => pickConflict(genre, rnd, avoid));
  let pool = partPool(key, genre);
  if (!pool.length) return key === 'constraint' ? 'free write: no constraint' : '';
  const full = pool;
  // An extra that would assume something the prompt doesn't have is left out rather than shown wrong.
  if (avoid.notRole) { const re = new RegExp(`\\b${avoid.notRole.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'); const other = pool.filter(l => !re.test(l)); if (other.length) pool = other; }
  // A second captor, kidnapper or groom beside the one the plot already names reads as a mistake.
  if (avoid.plot) { const named = (avoid.plot.match(/\b(captor|kidnapper|groom|stalker|blackmailer|hitman|warden|jailer)\b/gi) || []).map(w => w.toLowerCase()); if (named.length) { const other = pool.filter(l => !named.some(w => new RegExp(`\\b${w}\\b`, 'i').test(l))); if (other.length) pool = other; } }
  if (avoid.context !== undefined) { pool = pool.filter(l => needsMet(l, avoid.context)); if (!pool.length) return ''; }
  return pickFresh(pool, genre + '|' + key, rnd, full);
}
// Rerolls one part and keeps the rest, making sure the new part fits. Rerolling a setting that the plot replaced picks
// a setting and a new plot that doesn't name a place. Returns null when a locked part already sets the scene.
function rerollPart(p, k, locks = {}) {
  const others = Object.fromEntries(ALL_KEYS.map(x => [x, x !== k]));
  if (k === 'setting' && !usesTemplate(p.genre) && (isPlaced(p.conflict) || isPlaced(p.character))) {
    const freeConf = !locks.conflict || !isPlaced(p.conflict), freeChar = !locks.character || !isPlaced(p.character);
    if (!freeConf || !freeChar) return null;
    const setting = makeSlot('setting', p.genre, Math.random);
    return refitExtras(makePrompt({ ...p, setting }, { ...others, setting: true, conflict: !isPlaced(p.conflict), character: !isPlaced(p.character) }), locks);
  }
  let q = p; for (let i = 0; i < 6 && q[k] === p[k]; i++) q = makePrompt(p, others);
  return refitExtras(q, { ...locks, [k]: true });
}
// After one part changes, rerolls any unlocked extra whose premise no longer fits ("the ransom note..." with no ransom).
function refitExtras(q, locked = {}) {
  q = { ...q };
  for (const e of EXTRA_KEYS) if (!locked[e] && q[e] && !needsMet(q[e], promptContext(q, e))) q[e] = makeSlot(e, q.genre, Math.random, { context: promptContext(q, e) });
  return q;
}
// Builds a prompt. The genre is decided first; every other part comes only from that genre's lists.
function makePrompt(base = {}, locks = {}, rnd = Math.random) {
  const genres = genreChoices();
  const genre = (locks.genre && genres.includes(base.genre)) ? base.genre : pickFresh(genres, 'genre', rnd);
  // A locked part is kept only if it could have come from this genre's own lists (so nothing from another genre carries over).
  const keep = k => locks[k] && base[k] && belongs(genre, k, base[k]) && (!isAdultsOnly(genre) || adultSafe(base[k]));
  const p = { genre };
  for (const k of ALL_KEYS.slice(1)) p[k] = undefined; // keeps the usual order of parts
  const tpl = usesTemplate(genre);
  const fixedSetting = keep('setting') ? base.setting : null;
  // Character first, then a plot that fits it, then the setting (dropped when the character or plot already sets the scene).
  p.character = keep('character') ? base.character : makeSlot('character', genre, rnd, { place: !tpl && !!fixedSetting });
  const charPlaced = !tpl && isPlaced(p.character);
  const charRole = (parseCharacter(genre, p.character || '') || {}).role || '';
  const desig = usesOmega(genre) ? desigOf(p.character) : undefined;
  p.conflict = keep('conflict') ? base.conflict : makeSlot('conflict', genre, rnd, tpl ? { role: charRole, desig } : { place: charPlaced || !!fixedSetting, time: hasWhen(genre, fixedSetting), deadline: hasDeadline(p.character), role: charRole, desig });
  if (fixedSetting) p.setting = fixedSetting;
  else if (!tpl && (charPlaced || isPlaced(p.conflict))) p.setting = '';
  else p.setting = makeSlot('setting', genre, rnd, { noWhen: !tpl && isTimed(p.conflict) });
  // Extras last, so a twist like "the fake relationship was real" only comes up when there is one. Twist goes after the rest.
  // When the plot already names who they fall for, a separate love interest would make two; it's left out.
  const namesPartner = slotLabel('other', genre) === 'Love interest' && LOVE_PLOT.test(p.conflict || '');
  // The extra character never shares the main character's role ("a night nurse" with "a night nurse who counts the patients twice").
  const role = (parseCharacter(genre, p.character || '') || {}).role || '';
  for (const k of [...EXTRA_KEYS.filter(k => k !== 'twist'), 'twist']) p[k] = keep(k) ? base[k] : (k === 'other' && namesPartner) ? '' : makeSlot(k, genre, rnd, { context: promptContext(p, k), notRole: k === 'other' ? role : '', plot: k === 'other' ? p.conflict : '' });
  for (const k of ALL_KEYS.slice(1)) if (p[k] === undefined) p[k] = keep(k) ? base[k] : makeSlot(k, genre, rnd);
  // Heat and constraint must agree: a constraint that keeps the sex off the page never gets heat 4 or 5,
  // and one that asks for explicit language never gets heat 1 to 3.
  if (p.heat) {
    const need = heatNeed(p.constraint);
    if (need && !need.test(p.heat)) { const fit = partPool('heat', genre).filter(h => need.test(h)); p.heat = fit.length ? pick(fit, rnd) : ''; }
  }
  return p;
}
const ALL_LOCKED = Object.fromEntries(ALL_KEYS.map(k => [k, true]));
// Fills in parts an older prompt is missing and replaces anything an adults-only genre's filter rejects.
const sanitizePrompt = p => (!p || p.text ? p : { ...makePrompt(p, ALL_LOCKED), ...(p.shown ? { shown: p.shown } : {}) });
function dailyPrompt() { return makePrompt({}, {}, seeded('daily-' + today() + (db.settings.adult ? '-a' : ''))); }
// For tests: whether a value could have come from a genre's lists.
function belongs(genre, key, v) {
  // A built character must be exactly [a/an] [descriptor] role [hook], all from this genre's own lists.
  if (key === 'character') {
    if (partPool('character', genre).includes(v)) return true;
    const body = v.replace(/^an? /, ''), descs = partPool('descriptor', genre), hooks = partPool('hook', genre);
    return partPool('role', genre).some(r => { let i = body.indexOf(r); while (i >= 0) { const pre = body.slice(0, i).trim(), post = body.slice(i + r.length).trim(); if ((!pre || descs.includes(pre)) && (!post || hooks.includes(post)) && (i === 0 || body[i - 1] === ' ') && (!post || body[i + r.length] === ' ')) return true; i = body.indexOf(r, i + 1); } return false; });
  }
  if (key === 'setting') { const whens = partPool('when', genre); return partPool('place', genre).some(pl => v === pl || (v.startsWith(pl + ' ') && whens.includes(v.slice(pl.length + 1)))); }
  if (key === 'conflict' && tropePool(genre).some(t => t.core.some(c => t.details.some(d => tropeLine(t, c, d) === v)))) return true;
  return partPool(key, genre).includes(v);
}
// Splits a built character into its head ("a freshly divorced hellhound"), role ("hellhound") and hook, if it was built from parts.
function parseCharacter(genre, v) {
  if (!v || partPool('character', genre).includes(v)) return null;
  const art = (v.match(/^an? /) || [''])[0], body = v.slice(art.length), descs = partPool('descriptor', genre), hooks = partPool('hook', genre);
  for (const r of [...partPool('role', genre)].sort((x, y) => y.length - x.length)) {
    let i = body.indexOf(r);
    while (i >= 0) {
      const pre = body.slice(0, i).trim(), post = body.slice(i + r.length).trim();
      if ((i === 0 || body[i - 1] === ' ') && (!pre || descs.includes(pre)) && (!post || (body[i + r.length] === ' ' && hooks.includes(post))))
        return { head: art + body.slice(0, i + r.length), role: r, hook: post };
      i = body.indexOf(r, i + 1);
    }
  }
  return null;
}
// Turns a hook into the rest of a sentence: "who can taste lies" -> "can taste lies", "with a price on their head" -> "has a price on their head".
function hookSentence(head, hook) {
  if (/^who /.test(hook)) return `${cap(head)} ${hook.slice(4)}.`;
  if (/^whose /.test(hook)) return `${cap(head)}'s ${hook.slice(6)}.`;
  if (/^with /.test(hook)) return `${cap(head)} has ${hook.slice(5)}.`;
  return `${cap(head)} is ${hook}.`;
}
// The main line of a prompt, written as prose. The setting leads its sentence so it can't be misread as part of the
// character, and a character's hook gets its own sentence: "A freshly divorced hellhound is secretly royalty. In a
// country house cut off by flood, the hellhound discovers every witness is lying about the same thing."
function promptMain(p) {
  const t = genreTables(p.genre) || {};
  const where = /^(in|on|at|during|aboard|inside|under|above|beneath|near|orbit)\b/i.test(p.setting || '') ? p.setting : 'in ' + (p.setting || '');
  const conflict = (p.conflict || '').replace(/[.]+$/, '');
  if (t.template) return t.template.replace('{Character}', cap(p.character || '')).replace('{character}', p.character || '').replace('{where}', where).replace('{setting}', p.setting || '').replace('{conflict}', conflict);
  const c = parseCharacter(p.genre, p.character || '');
  // No setting: the plot or the character already says where this happens.
  if (!p.setting) return c && c.hook ? `${hookSentence(c.head, c.hook)} The ${c.role} ${conflict}.` : `${cap(p.character || '')} ${conflict}.`;
  if (c && c.hook) return `${hookSentence(c.head, c.hook)} ${cap(where)}, the ${c.role} ${conflict}.`;
  return `${cap(where)}, ${p.character || ''} ${conflict}.`;
}
function promptParts(p) {
  if (!p) return null;
  const g = genreById(p.genre);
  const main = promptMain(p);
  const shown = (p.shown || enabledExtras(p.genre)).filter(k => extrasFor(p.genre).includes(k));
  const extras = EXTRAS.filter(e => shown.includes(e.key) && p[e.key]).map(e => ({ key: e.key, label: slotLabel(e.key, p.genre), value: p[e.key] }));
  const labels = LABELS.filter(l => p[l.key]).map(l => ({ key: l.key, label: l.label, value: p[l.key] }));
  return { genre: g ? g.name : '', main, constraint: p.constraint, extras, labels };
}
function promptText(p) {
  if (p && p.text) return p.text; // free-text prompts, e.g. story sparks from the World builder
  const x = promptParts(p); if (!x) return '';
  return `${x.genre ? x.genre + ' · ' : ''}${x.main}${x.extras.map(e => ` ${e.label}: ${cap(e.value)}.`).join('')} Constraint: ${x.constraint}.${x.labels.map(e => ` ${e.label}: ${cap(e.value)}.`).join('')}`;
}

export { seeded, makePrompt, rerollPart, promptParts, genreById, slotLabel, extrasFor, SLOTS, EXTRAS, LABELS, usesOmega, omegaRules, WC };
