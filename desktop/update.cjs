/* Newer versions of the app's own files, fetched from the website. The window around them stays as it is, so nothing has to be installed again.
   They only ever come from this one address, whatever address the page or an invitation names. */
const { app, net } = require("electron");
const path = require("node:path"), fs = require("node:fs"), { createHash } = require("node:crypto");
const FROM = (!app.isPackaged && process.env.HAVEN_UPDATES) || "https://pinnagryph-sudo.github.io/scribehaven/", SHELL = 2;
const BUILT = path.join(__dirname, "app"), DIR = path.join(app.getPath("userData"), "versions");
const read = (d) => { try { const v = JSON.parse(fs.readFileSync(path.join(d, "version.json"), "utf8")); return Number.isFinite(v.at) ? v : null; } catch { return null; } };
const sum = (b) => createHash("sha256").update(b).digest("hex");
const okName = (p) => typeof p === "string" && /^[\w@.-]+(\/[\w@.-]+)*$/.test(p) && !p.split("/").some((x) => /^\.+$/.test(x));
const okList = (v) => v && Number.isFinite(v.at) && typeof v.version === "string" && /^[\w.-]{1,30}$/.test(v.version) && Array.isArray(v.files) && v.files.length > 0 && v.files.length < 3000 && v.files.every((f) => Array.isArray(f) && okName(f[0]) && /^[0-9a-f]{64}$/.test(f[1])) && v.files.some((f) => f[0] === "index.html");

exports.updater = (mem, remember) => {
  let list = null;
  /* the newest version on this computer that is known to start */
  const best = () => {
    const mine = read(BUILT)?.at || 0; let l = []; try { l = fs.readdirSync(DIR).filter((n) => /^\d+$/.test(n)); } catch {}
    const good = l.map(Number).filter((n) => n > mine && n !== mem.bad && read(path.join(DIR, String(n)))).sort((a, b) => b - a)[0];
    for (const n of l) if (+n !== good) fs.rm(path.join(DIR, n), { recursive: true, force: true }, () => {});
    /* it was opened twice and never got as far as showing something: back to the one before */
    if (good && mem.tries?.at === good && mem.tries.n >= 2) { remember({ bad: good, tries: null }); return BUILT; }
    if (good) remember({ tries: { at: good, n: (mem.tries?.at === good ? mem.tries.n : 0) + 1 } });
    return good ? path.join(DIR, String(good)) : BUILT;
  };
  const me = { files: best() };
  me.pick = () => { me.files = best(); };
  me.alive = () => { if (mem.tries) remember({ tries: null }); };
  /* the version that is open now didn't start */
  me.fail = () => { if (me.files === BUILT) return false; remember({ bad: +path.basename(me.files), tries: null }); me.files = BUILT; return true; };
  const load = async (u) => { const r = await net.fetch(FROM + u, { cache: "no-store", bypassCustomProtocolHandlers: true, credentials: "omit", signal: AbortSignal.timeout(60000) }); return r; };
  me.check = async () => {
    let r; try { r = await load("version.json"); } catch { return { why: "offline" }; }
    if (r.status === 401 || r.status === 403) return { why: "login" };
    let v = null; try { if (r.ok) v = JSON.parse(await r.text()); } catch {}
    if (!okList(v)) return { why: "none" };
    list = v;
    /* a version that needs a newer window than this one is left alone, the person gets a new installer instead */
    if ((v.shell || 1) > SHELL) return { version: v.version, newer: false, shell: v.version };
    return { version: v.version, newer: v.at > (read(me.files)?.at || 0) && v.at !== mem.bad };
  };
  let busy = null;
  me.get = (tell) => (busy ||= (async () => {
    const v = list; if (!v) return { why: "none" };
    const end = path.join(DIR, String(v.at)), tmp = end + ".part"; if (read(end)) return {};
    try {
      fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
      let i = 0, done = 0;
      const one = async () => { while (i < v.files.length) {
        const [name, want] = v.files[i++], to = path.join(tmp, name); let b = null;
        try { b = fs.readFileSync(path.join(me.files, name)); if (sum(b) !== want) b = null; } catch {}
        /* the website changes pages on the way, so those come with the list */
        if (!b && typeof v.html?.[name] === "string") { b = Buffer.from(v.html[name], "utf8"); if (sum(b) !== want) b = null; }
        if (!b) { const r = await load(name).catch(() => null); if (!r) throw Object.assign(Error(), { why: "offline" }); b = r.ok ? Buffer.from(await r.arrayBuffer()) : null; if (!b || sum(b) !== want) throw Object.assign(Error(), { why: "damaged" }); }
        fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, b); tell(Math.round((++done / v.files.length) * 100));
      } };
      const r = await Promise.allSettled([one(), one(), one(), one()]), no = r.find((x) => x.status === "rejected"); if (no) throw no.reason;
      fs.writeFileSync(path.join(tmp, "version.json"), JSON.stringify(v)); fs.renameSync(tmp, end); return {};
    } catch (e) { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} return { why: e.why || (e.code ? "disk" : "damaged") }; }
  })().finally(() => { busy = null; }));
  return me;
};
exports.SHELL = SHELL; exports.FROM = FROM;
