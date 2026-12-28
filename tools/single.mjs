/* The whole app in one HTML file, for a phone. It also goes on the website as phone.txt, where the copies on the phones find their updates (a page would be altered by the website, a text isn't).
   Run after the normal build, so both have the same version: node tools/single.mjs [file] */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
const list = JSON.parse(readFileSync("dist/version.json", "utf8"));
if (!process.env.HAVEN_AT) process.exit(spawnSync(process.execPath, [new URL(import.meta.url).pathname, ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, HAVEN_AT: String(list.at) } }).status);
const { build } = await import("vite"), out = "dist-single";
await build({ mode: "single", logLevel: "error", build: { outDir: out, emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false, copyPublicDir: false, rolldownOptions: { input: "index.html", output: { codeSplitting: false } } } });
const l = readdirSync(out + "/assets"), js = l.filter((f) => f.endsWith(".js")), css = l.filter((f) => f.endsWith(".css"));
if (js.length !== 1) throw Error("More than one script: " + js);
/* starts the newest version this phone has: the one in the file, or one it fetched later. One that failed to start twice is left alone from then on */
const boot = (own) => {
  const go = () => { const s = document.createElement("script"); s.type = "module"; s.textContent = document.getElementById("code").textContent; document.body.append(s); };
  const ready = (f) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", f, { once: true }) : f());
  if (window.HAVEN_RUN) return ready(go);
  window.HAVEN_RUN = own;
  ready(() => {
    let done = false; const start = (r) => {
      if (done) return; done = true;
      try {
        if (r && r.at > own && localStorage.getItem("haven-self-bad") !== String(r.at)) {
          const [at, n] = (localStorage.getItem("haven-self-try") || "").split(":"), tries = at === String(r.at) ? +n : 0;
          if (tries > 1) localStorage.setItem("haven-self-bad", r.at); else { localStorage.setItem("haven-self-try", r.at + ":" + (tries + 1)); document.open(); document.write(r.html); document.close(); return; }
        }
      } catch {}
      go();
    };
    setTimeout(start, 4000);
    try { const q = indexedDB.open("haven-self", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onerror = () => start(); q.onsuccess = () => { const g = q.result.transaction("k").objectStore("k").get("app"); g.onsuccess = () => { q.result.close(); start(g.result); }; g.onerror = () => start(); }; } catch { start(); }
  });
};
const read = (f) => readFileSync(`${out}/assets/${f}`, "utf8"), safe = (t) => t.replaceAll("</script", "<\\/script").replaceAll("<!--", "\\x3C!--");
let h = readFileSync(out + "/index.html", "utf8").replace(/<script[^>]*><\/script>/g, "").replace(/<link[^>]*rel="(stylesheet|manifest|icon|apple-touch-icon)"[^>]*>/g, "");
h = h.replace("</head>", () => css.map((f) => `<style>${read(f).replaceAll("</style", "<\\/style")}</style>`).join("") + `<script>(${boot})(${list.at})</script></head>`).replace("</body>", () => `<script type="text/plain" id="code">${safe(read(js[0]))}</script></body>`);
if (process.argv[2]) writeFileSync(process.argv[2], h);
writeFileSync("dist/phone.txt", h);
writeFileSync("dist/version.json", JSON.stringify({ ...list, phone: [createHash("sha256").update(h).digest("hex"), Buffer.byteLength(h)] }));
rmSync(out, { recursive: true });
