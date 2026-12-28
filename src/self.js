/* The single file for phones can't change itself on disk, so it keeps the newest version in its own storage and starts that one (see tools/single.mjs). */
const SITE = window.HAVEN_SITE || __SITE__, LS = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };
let now = null, tell = () => {};
const keep = (o) => new Promise((ok, no) => { const r = indexedDB.open("haven-self", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onerror = no; r.onsuccess = () => { const t = r.result.transaction("k", "readwrite"); t.objectStore("k").put(o, "app"); t.oncomplete = () => { r.result.close(); ok(); }; t.onerror = t.onabort = no; }; });
export const own = import.meta.env.MODE !== "single" ? null : {
  async check() {
    let r; try { r = await fetch(SITE + "version.json", { cache: "no-cache", signal: AbortSignal.timeout(20000) }); } catch { return { why: "offline" }; }
    if (r.status === 401 || r.status === 403) return { why: "login" };
    try { if (!r.ok) throw 0; now = await r.json(); } catch { return { why: "none" }; }
    return { version: now.version, newer: !!now.phone && now.at > __BUILD__.at && LS.get("haven-self-bad") !== String(now.at) };
  },
  async get() {
    let html;
    try {
      const r = await fetch(SITE + "phone.txt?" + now.at, { cache: "no-cache" }), l = []; if (!r.ok) throw 0;
      let n = 0; for (const s = r.body.getReader(); ;) { const { done, value } = await s.read(); if (done) break; l.push(value); n += value.length; tell(Math.min(99, Math.round((n / now.phone[1]) * 100))); }
      const b = new Uint8Array(await new Blob(l).arrayBuffer());
      if (b.length !== now.phone[1] || (crypto.subtle && [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("") !== now.phone[0])) throw 0;
      html = new TextDecoder().decode(b);
    } catch { return { why: "damaged" }; }
    try { await keep({ at: now.at, html }); } catch { return { why: "nowhere" }; }
    return {};
  },
  swap: () => location.reload(), hidden: async () => document.hidden, alive: () => LS.del("haven-self-try"), onGot: (f) => { tell = f; },
};
