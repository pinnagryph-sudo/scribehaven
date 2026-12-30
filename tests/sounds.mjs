/* Every nudge sound is loaded and measured: it has to be heard, not too loud, and over in time. Run: node tests/sounds.mjs */
import { createRequire } from "node:module";
import { createServer } from "vite";
const { chromium } = createRequire("/opt/node22/lib/node_modules/")("playwright"), v = await createServer({ server: { port: 4207 }, logLevel: "error" }); await v.listen();
const b = await chromium.launch(), p = await b.newPage(); await p.goto("http://localhost:4207/sw.js"); let bad = 0;
const r = await p.evaluate(async () => { const m = await import("/src/sounds.js"), o = {}; for (const n of [...Object.keys(m.SOUNDS), ...Object.keys(m.CHATS), ...Object.keys(m.PLACES)]) o[n] = await m.measure(n); return [o, { ...m.GROUPS, "Chat messages": Object.keys(m.CHATS), Places: Object.keys(m.PLACES) }]; });
for (const [g, l] of Object.entries(r[1])) { console.log(g); for (const n of l) { const [top, end] = r[0][n], chat = g === "Chat messages", y = g === "Places" ? top > 0.05 && top < 0.9 && end > 20 : chat ? top > 0.02 && top < 0.45 && end > 0.02 && end < 1.6 : top > (g === "FOR MY WIFE" ? 0.05 : 0.08) && top < 0.98 && end > 0.15 && end < (g === "FOR MY WIFE" ? 6 : 2.9); if (!y) bad++; console.log(y ? "  ok  " : " FAIL ", n.padEnd(27), top.toFixed(2), end.toFixed(1) + " s"); } }
await b.close(); await v.close(); console.log(bad ? `\n${bad} didn't work` : "\nAll good"); process.exit(bad ? 1 : 0);
