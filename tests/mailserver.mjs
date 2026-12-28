/* The mailbox on this computer, for tests: the same code that runs online, with Node's own SQLite in place of the database there. */
import { createServer } from "node:http"; import { DatabaseSync } from "node:sqlite"; import { readFileSync, existsSync } from "node:fs"; import { extname } from "node:path";
import worker from "../server/worker.js";
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
export function serve(port, dist) {
  const sql = new DatabaseSync(":memory:"), rung = [];
  const st = (q, a = []) => { const p = () => sql.prepare(q); return { q, a, bind: (...b) => st(q, b), all: async () => ({ results: p().all(...a) }), first: async (k) => { const r = p().get(...a); return r ? (k ? r[k] : r) : null; }, run: async () => ({ meta: { last_row_id: Number(p().run(...a).lastInsertRowid) } }) }; };
  const env = { DB: { prepare: (q) => st(q), batch: async (l) => { sql.exec("BEGIN"); const o = []; for (const s of l) o.push(await s.run()); sql.exec("COMMIT"); return o; } }, ASSETS: { fetch: async (r) => { const p = new URL(r.url).pathname, f = dist + (p === "/" ? "/index.html" : p); return existsSync(f) ? new Response(readFileSync(f), { headers: { "content-type": TYPE[extname(f)] || "application/octet-stream" } }) : new Response("", { status: 404 }); } } };
  const real = globalThis.fetch; globalThis.fetch = async (u, o) => (String(u).startsWith("https://fcm.googleapis.com/") ? (rung.push({ u, ...o }), new Response("", { status: String(u).includes("gone") ? 410 : 201 })) : real(u, o));
  const s = createServer(async (q, a) => { const b = []; for await (const c of q) b.push(c); const r = await worker.fetch(new Request(`http://localhost:${port}${q.url}`, { method: q.method, headers: q.headers, body: b.length ? Buffer.concat(b) : undefined }), env); a.writeHead(r.status, Object.fromEntries(r.headers)); a.end(Buffer.from(await r.arrayBuffer())); }).listen(port);
  return { sql, rung, close: () => { s.close(); s.closeAllConnections(); globalThis.fetch = real; } };
}
