/* Backups that make themselves. There are two kinds:
   inside: the last five days of every space, kept in this app. They hold no photos, only their names, because the photos are here anyway.
   outside: whole backup files, in a folder somebody chose or, in the Windows app, in Documents.
   Opening one never changes the space it was made from. */
import * as Y from "yjs";
import { S, sp, ui, save, draw, loadDoc, list, today, toast, canSave, newSpace, pickProject } from "./store.js";
import { pack } from "./bring.js";
import { clean } from "./files.js";

const haven = globalThis.haven, DAYS = 5, HOUR = 36e5;
/* the window of the Windows app can do it since version 1.26. An older one needs the installer once more */
export const byApp = !!haven?.keep, oldApp = !!haven && !haven.keep, canPick = !haven && typeof globalThis.showDirectoryPicker === "function";
/* why: "" all is well, "ask" the browser wants a yes, "gone" the folder isn't there, "bad" it couldn't be written */
export const C = { folder: "", why: "", at: 0, l: [], of: "", busy: false };
export const outside = () => (byApp ? S.autoCopy !== false : !!C.folder);

const base = new Promise((ok) => { try { const q = indexedDB.open("haven-copies", 1); q.onupgradeneeded = () => { q.result.createObjectStore("copies"); q.result.createObjectStore("k"); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => ok(null); } catch { ok(null); } });
const tx = async (s, mode, f) => { const d = await base; if (!d) return null; return new Promise((ok, no) => { try { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); } catch (e) { no(e); } }); };
const kept = (k) => tx("k", "readonly", (s) => s.get(k)), keepK = (k, v) => tx("k", "readwrite", (s) => (v === undefined ? s.delete(k) : s.put(v, k)));
const span = (code) => IDBKeyRange.bound(code + "|", code + "|\uffff");
const sum = (u) => { let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); return (h >>> 0) + "." + u.length; };
const wordsIn = (doc) => list(doc.getMap("pages")).reduce((n, p) => n + (p.words | 0), 0);
const worth = (doc) => wordsIn(doc) > 0 || ["cast", "world", "media"].some((k) => doc.getMap(k).size > 0);
/* two spaces can have the same name, and then the second one gets a number */
const nameOf = (s) => { const n = clean(s.name), l = S.spaces.filter((x) => clean(x.name).toLowerCase() === n.toLowerCase()), i = l.findIndex((x) => x.code === s.code); return i > 0 ? `${n} (${i + 1})` : n; };

let dir = null;
const mayWrite = async () => { try { return (await dir.queryPermission({ mode: "readwrite" })) === "granted"; } catch { return false; } };
const writeOut = async (name, blob, drop) => {
  if (byApp) { const r = await haven.keep({ name, data: new Uint8Array(await blob.arrayBuffer()), drop }); if (!r?.ok) throw Error("disk"); return; }
  const f = await dir.getFileHandle(name, { create: true }), w = await f.createWritable(); try { await w.write(blob); await w.close(); } catch (e) { await w.abort?.().catch(() => {}); throw e; }
  for (const n of drop) await dir.removeEntry(n).catch(() => {});
};
const due = (log, h) => !log || (log.sum !== h && (log.day !== today() || Date.now() - log.at > (window.HAVEN_COPY ? 0 : HOUR)));

async function one(s) {
  const here = s.code === sp.code, x = here ? null : await loadDoc(s.code), doc = here ? sp.doc : x.doc;
  try {
    if (!worth(doc)) return;
    const u = Y.encodeStateAsUpdate(doc), h = sum(u), day = today(), a = await kept("in:" + s.code).catch(() => null);
    if (due(a, h)) {
      await tx("copies", "readwrite", (t) => { t.put({ code: s.code, name: s.name, day, at: Date.now(), words: wordsIn(doc), u }, `${s.code}|${day}`); const q = t.getAllKeys(span(s.code)); q.onsuccess = () => q.result.slice(0, -DAYS).forEach((k) => t.delete(k)); return q; });
      await keepK("in:" + s.code, { sum: h, day, at: Date.now() });
    }
    if (!outside() || (!byApp && !dir)) return;
    const b = await kept("out:" + s.code).catch(() => null); if (!due(b, h) && !C.why) return;
    if (!byApp && !(await mayWrite())) { C.why = "ask"; return; }
    const name = `${nameOf(s)} ${day}.haven`, names = [...(b?.names || []).filter((n) => n !== name), name], drop = names.slice(0, -DAYS);
    try {
      await writeOut(name, await pack({ code: s.code, doc, name: s.name, open: s.open }), drop);
      await keepK("out:" + s.code, { sum: h, day, at: Date.now(), names: names.slice(-DAYS) });
      C.why = ""; C.at = Date.now(); S.backed = { ...S.backed, [s.code]: Date.now() }; save();
    } catch (e) { console.warn(e); C.why = e?.name === "NotFoundError" ? "gone" : e?.name === "NotAllowedError" ? "ask" : "bad"; }
  } finally { if (x) { await x.idb.destroy(); x.doc.destroy(); } }
}
/* every space once after the start, and from then on the ones that were open */
const open = new Set(); let first = true, again = false;
export async function copyNow() {
  if (C.busy) { again = true; return; } if (!sp || !(await canSave)) return;
  C.busy = true;
  const go = async () => { do { again = false; if (first) S.spaces.forEach((s) => open.add(s.code)); first = false; open.add(sp.code); for (const c of [...open]) { const s = S.spaces.find((x) => x.code === c); try { if (s) await one(s); } catch (e) { console.warn(e); } if (c !== sp.code) open.delete(c); } } while (again); };
  /* two windows of the app take turns */
  try { if (navigator.locks) await navigator.locks.request("haven-copies", go); else await go(); } finally { C.busy = false; C.of = ""; draw(); }
}
/* the copies of the space that is open, newest first */
export const copies = () => { const c = sp.code; if (C.of !== c) { C.of = c; C.l = []; tx("copies", "readonly", (s) => s.getAll(span(c))).then((l) => { if (sp.code !== c) return; C.l = (l || []).reverse().map(({ u, ...x }) => x); draw(); }).catch(() => {}); } return C.l; };
export async function openCopy(c) {
  const x = await tx("copies", "readonly", (s) => s.get(`${c.code}|${c.day}`)).catch(() => null); if (!x) return toast("This copy couldn't be opened.");
  await asOwn(x.name, x.day, x.u);
}
const asOwn = async (name, day, u) => { const top = () => { const p = list(sp.projects)[0]; if (p) pickProject(p.id); }; const n = `${name} (${day})`.slice(0, 80); await newSpace(n, false, "none"); Y.applyUpdate(sp.doc, u); sp.meta.set("name", n); top(); ui.view = "desk"; draw(); toast(`“${n}” is open as a separate space. Only you can see it.`); };
/* when a space is taken off this device, its copies in here go too */
export const forget = async (code) => { try { await tx("copies", "readwrite", (s) => s.delete(span(code))); await keepK("in:" + code); await keepK("out:" + code); } catch {} };

export async function chooseFolder() {
  let d; try { d = await showDirectoryPicker({ id: "backups", mode: "readwrite", startIn: "documents" }); } catch (e) { if (e?.name !== "AbortError") toast("This browser didn't allow it. You can still download a backup yourself."); return; }
  dir = d; C.folder = d.name; C.why = ""; await keepK("dir", d).catch(() => {});
  for (const s of S.spaces) { await keepK("out:" + s.code).catch(() => {}); open.add(s.code); }
  draw(); await copyNow(); toast(C.why ? "The backup couldn't be saved in that folder. Try another one." : `Done. Your backups will be saved in “${d.name}”.`);
}
/* a browser may ask again after a restart, and only right after a click */
export async function allowFolder() { let r = ""; try { r = await dir.requestPermission({ mode: "readwrite" }); } catch {} if (r !== "granted") return toast("The browser didn't allow it. You can choose the folder again in Settings."); C.why = ""; S.spaces.forEach((s) => open.add(s.code)); draw(); await copyNow(); if (!C.why) toast("Your backups are up to date."); }
export async function stopFolder() { dir = null; C.folder = C.why = ""; await keepK("dir").catch(() => {}); draw(); }
export const setAutoCopy = (on) => { S.autoCopy = on; C.why = ""; save(); draw(); if (on) { S.spaces.forEach((s) => open.add(s.code)); copyNow(); } };

export async function beginCopies() {
  if (canPick) { dir = (await kept("dir").catch(() => null)) || null; C.folder = dir?.name || ""; if (dir && !(await mayWrite())) C.why = "ask"; draw(); }
  setTimeout(() => { copyNow(); setInterval(copyNow, window.HAVEN_COPY || 6e5); }, window.HAVEN_COPY || 15000);
}
