/* Comments on words in the text. They are kept beside the text and never in it, so nothing of them ends up in a download.
   Each one remembers its place the way Yjs does, so it moves along when somebody writes in front of it. */
import { S, sp, ui, list, get, put, add, save, draw, toast, str } from "./store.js";
import { isMe } from "./people.js";

const roots = () => list(sp.notes).filter((n) => !n.to && get(sp.pages, n.page));
export const remarks = (page) => roots().filter((n) => n.page === page && !n.done);
export const allRemarks = (proj) => roots().filter((n) => get(sp.pages, n.page).proj === proj);
export const answers = (id) => list(sp.notes).filter((n) => n.to === id);
export const remark = (o) => add(sp.notes, { by: S.pid, n: S.nick || "Someone", at: Date.now(), ...o, t: str(o.t).trim().slice(0, 4000) });
export const settle = (n, res) => put(sp.notes, n.id, { done: true, res, resBy: S.pid, resAt: Date.now() });
export const dropRemark = (id) => sp.doc.transact(() => { answers(id).forEach((a) => sp.notes.delete(a.id)); sp.notes.delete(id); });
export const newRemarks = () => { const r = S.talked?.[sp.code] || 0; return list(sp.notes).filter((n) => !isMe(n.by) && n.at > r && get(sp.pages, n.to ? get(sp.notes, n.to)?.page : n.page)).length; };
export const sawRemarks = () => { const m = Math.max(0, ...list(sp.notes).map((n) => +n.at || 0)); if (m > (S.talked?.[sp.code] || 0)) { S.talked = { ...S.talked, [sp.code]: m }; save(); } };
/* a short message when one arrives while the app is open */
export const hearRemarks = () => {
  const start = Date.now();
  sp.notes.observeDeep((l, tr) => { if (tr.local) return; for (const e of l) { if (e.target === sp.notes || !e.keys?.has("res")) continue; const n = get(sp.notes, e.path[0]); if (n && n.res && isMe(n.by) && !isMe(n.resBy) && Date.now() - n.resAt < 6e4) toast(`${str(get(sp.people, n.resBy)?.nick, "Someone").slice(0, 30) || "Someone"} ${n.res === "yes" ? "accepted" : "declined"} your suggestion.`); } });
  sp.notes.observe((e, tr) => {
    if (tr.local || document.querySelector(".remarks")) return;
    const l = [...e.keysChanged].map((k) => get(sp.notes, k)).filter((n) => n && !isMe(n.by) && n.at > start && Date.now() - n.at < 6e4); if (!l.length) return;
    const n = l.at(-1); toast(n.kind === "edit" ? `${str(n.n, "Someone").slice(0, 30)} suggested a change.` : `${str(n.n, "Someone").slice(0, 30)} ${n.to ? "answered a comment" : "commented"}: “${str(n.t).slice(0, 60)}${str(n.t).length > 60 ? "…" : ""}”`); draw();
  });
};
