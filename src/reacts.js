/* Reactions to chat messages. Everyone has one per message, kept under the message and the device it came from */
import { S, sp, list, put, str, toast } from "./store.js";
import { isMe, messages } from "./people.js";

export const QUICK = ["❤️", "😂", "👍", "😮", "😢", "🎉"];
export const MORE = ["🥰", "😍", "😊", "😉", "😎", "🤔", "🙃", "😅", "🤣", "😭", "😱", "😡", "🥺", "😴", "🤯", "🫠", "👏", "🙌", "🙏", "👀", "💯", "🔥", "✨", "💔", "🖤", "💜", "✍️", "📖", "☕", "🌙", "🌹", "🗡️"];
const ALL = new Set([...QUICK, ...MORE]);
/* message → [emoji, who, is it mine] of everybody who reacted. Somebody with two devices counts once */
export const reactions = () => {
  const m = new Map();
  for (const r of list(sp.reacts).sort((a, b) => (a.at || 0) - (b.at || 0))) {
    if (!ALL.has(r.e)) continue; const mine = isMe(r.by), who = mine ? "You" : str(r.n, "Someone").slice(0, 30); if (!m.has(r.msg)) m.set(r.msg, new Map());
    m.get(r.msg).set(who, { e: r.e, who, mine });
  }
  return new Map([...m].map(([k, v]) => [k, [...v.values()]]));
};
export const react = (msg, e) => sp.doc.transact(() => {
  const mine = list(sp.reacts).filter((r) => r.msg === msg && isMe(r.by)), had = mine.some((r) => r.e === e);
  mine.forEach((r) => sp.reacts.delete(r.id)); if (!had) put(sp.reacts, `${msg}|${S.pid}`, { msg, by: S.pid, n: S.nick || "Someone", e, at: Date.now() });
});
/* a word about it when the chat isn't in view. No sound, because it's only a small thing */
export const listenReacts = () => sp.reacts.observeDeep((l, tr) => {
  if (tr.local || document.hidden || document.querySelector(".chat")) return; const s = sp;
  const r = list(s.reacts).filter((x) => ALL.has(x.e) && !isMe(x.by) && Date.now() - x.at < 6e4 && l.some((e) => (e.target === s.reacts ? e.keysChanged.has(x.id) : e.path[0] === x.id)) && messages().some((m) => m.id === x.msg && isMe(m.by))).at(-1);
  if (r) toast(`${str(r.n, "Someone").slice(0, 30)} reacted ${r.e} to your message.`);
});
