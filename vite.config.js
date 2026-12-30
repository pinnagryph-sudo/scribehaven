import { defineConfig } from "vite";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { NAME } from "./src/name.js";
/* which version this is. The time decides which of two is newer, the number is for people */
const BUILD = { version: JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version, at: +process.env.HAVEN_AT || Date.now() };
/* the list the update button reads: every file with its fingerprint, and which window the Windows app needs for it */
/* where the app lives on the web. It stands in one place only, desktop/update.cjs */
const SITE = /"(https:\/\/[^"]+\/)", SHELL/.exec(readFileSync(new URL("./desktop/update.cjs", import.meta.url), "utf8"))[1];
const versionFile = () => { const l = []; const go = (d, p) => { for (const f of readdirSync(d, { withFileTypes: true })) f.isDirectory() ? go(`${d}/${f.name}`, p + f.name + "/") : l.push(p + f.name); }; go("dist", ""); const shell = +/SHELL = (\d+)/.exec(readFileSync("desktop/update.cjs", "utf8"))[1]; /* the website adds things of its own to pages, so they no longer match their fingerprint. The list brings them along unchanged */
  const html = Object.fromEntries(l.filter((f) => f.endsWith(".html")).map((f) => [f, readFileSync("dist/" + f, "utf8")])); writeFileSync("dist/version.json", JSON.stringify({ ...BUILD, shell, html, files: l.filter((f) => !["version.json", "sw.js", "_headers"].includes(f)).sort().map((f) => [f, createHash("sha256").update(readFileSync("dist/" + f)).digest("hex")]) })); };
/* tells the offline part which files belong to this version. The fonts of the app and of the page come along. The other fonts and the PDF maker are big, so they are kept once they've been used. */
const offline = () => { try { const l = readdirSync("dist/assets").filter((f) => /\.(js|css)$|^(figtree|gabarito|literata)-latin-\d.*woff2$/.test(f) && statSync("dist/assets/" + f).size < 7e5), f = "dist/sw.js"; writeFileSync(f, readFileSync(f, "utf8").replace("%VERSION%", Date.now().toString(36)).replace('["%FILES%"]', JSON.stringify(["./", "./manifest.webmanifest", "./icon-192.png", ...l.map((x) => "./assets/" + x)]))); } catch {} };
/* puts the name of the app where the code can't reach: the page itself and what a phone reads when you install it */
/* the test of the sounds starts a server with this file too. That must not touch what was built */
let dev = false;
const name = (single) => ({ name: "name", transformIndexHtml: (h) => h.replaceAll("%NAME%", NAME), configResolved(c) { dev = c.command !== "build"; }, closeBundle() { if (single || dev) return; try { const f = "dist/manifest.webmanifest"; writeFileSync(f, readFileSync(f, "utf8").replaceAll("%NAME%", NAME)); } catch {} offline(); versionFile(); } });
export default defineConfig(({ mode }) => ({ base: "./", define: { __BUILD__: JSON.stringify(BUILD), __SITE__: JSON.stringify(SITE) }, plugins: [name(mode === "single")], build: { target: "es2022", chunkSizeWarningLimit: 3000, assetsInlineLimit: 0, rolldownOptions: { input: mode === "single" ? "index.html" : ["index.html", "pop.html"] } } }));
