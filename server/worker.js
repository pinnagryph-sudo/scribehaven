/* The mailbox. It holds what one writer changed until the other opens the app, and passes nudges on to a phone that has the app closed.
   Everything in it was encrypted on the writer's own device. The name of a room is made from the invitation code but doesn't give the code away. */
const MAXPART = 1.5e6, MAXALL = 4.3e8, DAY = 864e5;
const HEAD = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,PUT,DELETE", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", "cache-control": "no-store" };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...HEAD, "content-type": "application/json" } });
const url64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const words = (s) => url64(new TextEncoder().encode(s));
/* the only places a browser's notifications come from */
const PUSH = /^https:\/\/(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w-]+\.notify\.windows\.com|[\w-]+\.push\.apple\.com)\//;

let made = false;
const tables = async (db) => {
  if (made) return;
  await db.batch([
    "CREATE TABLE IF NOT EXISTS own (k TEXT PRIMARY KEY, v TEXT)",
    "CREATE TABLE IF NOT EXISTS mail (n INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, g TEXT NOT NULL, i INTEGER NOT NULL, parts INTEGER NOT NULL, at INTEGER NOT NULL, size INTEGER NOT NULL, v TEXT NOT NULL)",
    "CREATE INDEX IF NOT EXISTS mail_room ON mail (room, n)",
    "CREATE TABLE IF NOT EXISTS files (room TEXT NOT NULL, id TEXT NOT NULL, i INTEGER NOT NULL, parts INTEGER NOT NULL, at INTEGER NOT NULL, size INTEGER NOT NULL, v TEXT NOT NULL, PRIMARY KEY (room, id, i))",
  ].map((q) => db.prepare(q)));
  made = true;
};
/* the key that nudges are signed with. It makes itself the first time */
const signer = async (db) => {
  let v = await db.prepare("SELECT v FROM own WHERE k = 'push'").first("v");
  if (!v) {
    const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    await db.prepare("INSERT OR IGNORE INTO own (k, v) VALUES ('push', ?)").bind(JSON.stringify({ jwk: await crypto.subtle.exportKey("jwk", p.privateKey), pub: url64(await crypto.subtle.exportKey("raw", p.publicKey)) })).run();
    v = await db.prepare("SELECT v FROM own WHERE k = 'push'").first("v");
  }
  return JSON.parse(v);
};
const push = async (db, site, { to, body }) => {
  if (typeof to !== "string" || !PUSH.test(to) || typeof body !== "string" || body.length > 5500) return json({ error: "bad" }, 400);
  const { jwk, pub } = await signer(db), key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const claim = `${words(JSON.stringify({ typ: "JWT", alg: "ES256" }))}.${words(JSON.stringify({ aud: new URL(to).origin, exp: ((Date.now() / 1000) | 0) + 43200, sub: site }))}`;
  const sig = url64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(claim)));
  const r = await fetch(to, { method: "POST", headers: { authorization: `vapid t=${claim}.${sig}, k=${pub}`, "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "259200", urgency: "high" }, body: Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) });
  return json({ status: r.status });
};
const full = async (db) => ((await db.prepare("SELECT (SELECT COALESCE(SUM(size),0) FROM mail) + (SELECT COALESCE(SUM(size),0) FROM files) AS s").first("s")) || 0) > MAXALL;

export async function box(req, env) {
  const u = new URL(req.url), db = env.DB, m = req.method, path = u.pathname.replace(/^.*?\/box\/?/, ""), q = (k) => Math.max(0, parseInt(u.searchParams.get(k), 10) || 0);
  if (m === "OPTIONS") return new Response(null, { status: 204, headers: HEAD });
  if (!db) return json({ error: "no database" }, 503);
  await tables(db);
  if (path === "") return json({ box: 1, key: (await signer(db)).pub });
  if (path === "push" && m === "POST") return push(db, u.origin, await req.json());
  const [, room, , id] = /^([0-9a-f]{32})(\/files(?:\/([\w-]{1,64}))?)?$/.exec(path) || [];
  if (!room) return json({ error: "not found" }, 404);
  const part = async () => { const v = await req.text(), i = q("i"), of = q("of") || 1; return v.length && v.length <= MAXPART && /^[A-Za-z0-9+/=]+$/.test(v) && i < of && of <= 64 ? { v, i, of } : null; };
  if (!path.includes("/")) {
    if (m === "GET") {
      const { results: l } = await db.prepare("SELECT n, size FROM mail WHERE room = ? AND n > ? ORDER BY n LIMIT 200").bind(room, q("after")).all();
      let size = 0, end = 0; for (const r of l) { if (end && size + r.size > 3e6) break; size += r.size; end = r.n; }
      const got = end ? (await db.prepare("SELECT n, g, i, parts, at, v FROM mail WHERE room = ? AND n > ? AND n <= ? ORDER BY n").bind(room, q("after"), end).all()).results : [];
      return json({ l: got, more: l.length > got.length || l.length === 200, last: got.length ? end : (await db.prepare("SELECT MAX(n) AS n FROM mail WHERE room = ?").bind(room).first("n")) || 0 });
    }
    if (m === "POST") {
      const p = await part(), g = (u.searchParams.get("g") || "").slice(0, 40); if (!p || !g) return json({ error: "bad" }, 400);
      if (await full(db)) return json({ error: "full" }, 507);
      const l = [db.prepare("INSERT INTO mail (room, g, i, parts, at, size, v) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(room, g, p.i, p.of, Date.now(), p.v.length, p.v)];
      /* one whole copy takes the place of all the small changes before it, but only once all of that copy is here */
      if (q("upto") && p.i === p.of - 1) l.push(db.prepare("DELETE FROM mail WHERE room = ? AND n <= ? AND (SELECT COUNT(*) FROM mail WHERE room = ? AND g = ?) = ?").bind(room, q("upto"), room, g, p.of));
      const [r] = await db.batch(l);
      return json({ n: r.meta.last_row_id });
    }
  } else if (!id) {
    if (m === "GET") return json({ l: (await db.prepare("SELECT id, parts, COUNT(*) AS n, MAX(at) AS at FROM files WHERE room = ? GROUP BY id, parts").bind(room).all()).results.filter((f) => f.n === f.parts).map((f) => [f.id, f.parts, f.at < Date.now() - DAY]) });
  } else {
    if (m === "GET") { const v = await db.prepare("SELECT v FROM files WHERE room = ? AND id = ? AND i = ?").bind(room, id, q("i")).first("v"); return v ? new Response(v, { headers: { ...HEAD, "content-type": "text/plain" } }) : json({ error: "not found" }, 404); }
    if (m === "PUT") { const p = await part(); if (!p) return json({ error: "bad" }, 400); if (await full(db)) return json({ error: "full" }, 507); await db.prepare("INSERT OR REPLACE INTO files (room, id, i, parts, at, size, v) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(room, id, p.i, p.of, Date.now(), p.v.length, p.v).run(); return json({ ok: 1 }); }
    if (m === "DELETE") { await db.prepare("DELETE FROM files WHERE room = ? AND id = ? AND at < ?").bind(room, id, Date.now() - DAY).run(); return json({ ok: 1 }); }
  }
  return json({ error: "not allowed" }, 405);
}
export default {
  async fetch(req, env) {
    if (!/\/box(\/|$)/.test(new URL(req.url).pathname)) return env.ASSETS ? env.ASSETS.fetch(req) : new Response("This is the mailbox of Scribehaven. It is running.");
    try { return await box(req, env); } catch (e) { console.error(e); return json({ error: "try later" }, 500); }
  },
};
