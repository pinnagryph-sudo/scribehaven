/* Photos, sound files and documents. The files stay on the devices; the space only knows their names. Whoever misses one asks the others for it. */
import { Net } from "./net.js";
import { sp, add, get, list, draw, toast } from "./store.js";

const MAXFILE = 60e6;
const PIC = /^image\/(png|jpeg|webp|gif)$/, SND = /^audio\/[\w.+-]+$/;
export const isPic = (m) => PIC.test(m?.type), isSound = (m) => SND.test(m?.type);
const base = new Promise((ok, no) => {
  if (!window.indexedDB) return no(Error("Nothing can be saved here"));
  const r = indexedDB.open("duology-files", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const tx = async (mode, f) => {
  const s = (await base).transaction("files", mode).objectStore("files"), q = f(s);
  return new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
};
base.catch(() => {});
/* without storage, files stay in memory until the app is closed */
const loose = new Map();
export const blobOf = (id) => tx("readonly", (s) => s.get(id)).catch(() => loose.get(id) || null);
export const keep = (id, b) => tx("readwrite", (s) => s.put(b, id)).catch(() => { loose.set(id, b); });

const urls = new Map(), wait = new Map();
/* the address of a file, or "" while it is on its way */
export const urlOf = (id) => {
  if (!id) return "";
  if (urls.has(id)) return urls.get(id) || "";
  urls.set(id, "");
  blobOf(id).then((b) => { if (b) { urls.set(id, URL.createObjectURL(b)); draw(); } else need(id); });
  return "";
};
export const ready = async (id) => (await blobOf(id)) || new Promise((ok) => { need(id); wait.get(id).then.push(ok); });
export const hungry = { ask() {} };
const need = (id) => { if (!wait.has(id)) { wait.set(id, { then: [], got: 0, busy: false }); hungry.ask(); } Net.say({ need: id }); };
/* for the mailbox: what is still missing here, and a photo that came from there */
export const missing = () => [...wait].filter(([, w]) => !w.busy).map(([id]) => id);
export async function arrived(id, m, u) { const w = wait.get(id); if (!w) return; const f = new Blob([u], { type: PIC.test(m.type) ? m.type : "application/octet-stream" }); await keep(id, f).catch(() => {}); wait.delete(id); urls.set(id, URL.createObjectURL(f)); w.then.forEach((g) => g(f)); draw(); }
export const askAgain = () => { for (const [id, w] of wait) if (!w.busy) Net.say({ need: id }); };
export const progress = (id) => { const w = wait.get(id), m = get(sp?.media, id); return w?.busy && m ? Math.round((w.got / m.size) * 100) : 0; };

Net.on.want = (id) => {
  const w = wait.get(id), m = get(sp?.media, id);
  if (!w || w.busy || !(m?.size > 0) || m.size > MAXFILE) return null;
  w.busy = true;
  return {
    size: m.size,
    got(n) { w.got = n; },
    async end(b, e) {
      w.busy = false;
      if (e || !b) return;
      const file = new Blob([b], { type: PIC.test(m.type) || SND.test(m.type) ? m.type : "application/octet-stream" });
      await keep(id, file).catch(() => {});
      wait.delete(id);
      urls.set(id, URL.createObjectURL(file));
      w.then.forEach((f) => f(file));
      draw();
    },
  };
};
const sending = new Set();
export async function give(id, to) {
  const k = id + to;
  if (typeof id !== "string" || sending.has(k) || !get(sp?.media, id)) return;
  sending.add(k);
  try { const b = await blobOf(id); if (b) await Net.sendFile(id, b, () => {}, to); } catch {}
  sending.delete(k);
}

/* photos are made smaller, so that a space with many of them stays quick */
async function shrink(f) {
  if (!PIC.test(f.type) || f.type === "image/gif") return f;
  const b = await createImageBitmap(f), k = Math.min(1, 1800 / Math.max(b.width, b.height));
  if (k === 1 && f.size < 700000) return f;
  const c = document.createElement("canvas");
  c.width = b.width * k; c.height = b.height * k;
  c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((x) => ok(x || f), "image/webp", 0.86));
}
export async function addFiles(files, about) {
  const ids = [];
  for (const f of files) {
    try {
      if (f.size > MAXFILE) { toast(`${f.name} is larger than 60 MB. Choose a smaller file.`); continue; }
      const b = await shrink(f), id = add(sp.media, { name: f.name.slice(0, 120), type: b.type || "application/octet-stream", size: b.size, cap: "", section: "", proj: "", owner: "", ...about });
      await keep(id, b);
      urls.set(id, URL.createObjectURL(b));
      ids.push(id);
    } catch { toast(`${f.name} couldn't be read. Try a JPG, PNG, WebP or GIF.`); }
  }
  draw();
  return ids;
}
export const picsOf = (owner, f = () => true) => list(sp.media).filter((m) => m.owner === owner && isPic(m) && f(m));
export const download = (blob, name) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
/* a photo that only this device uses, such as the background */
export async function keepOwn(f) { try { const b = await shrink(f), id = "own-" + Date.now(); await keep(id, b); urls.set(id, URL.createObjectURL(b)); return id; } catch { toast("That photo couldn't be read. Try a JPG, PNG or WebP."); return ""; } }
export const used = async () => { let n = 0; for (const m of list(sp.media)) { const b = await blobOf(m.id); n += b?.size || 0; } return n; };
