/* Whose turn it is, nudges and the chat. All of it is part of the space, so it is remembered. */
import { NAME } from "./name.js";
import { jump } from "./jump.js";
import { S, save, sp, info, ui, uid, put, get, list, draw, str, okColor, toast, COLORS } from "./store.js";
import { people, tell } from "./sync.js";
import { ring, chime, SOUNDS, CHATS, audio } from "./sounds.js";
import { ringThem, shareBell, round, mail, notify, rings } from "./mailbox.js";

export const me = () => ({ pid: S.pid, nick: S.nick || "Someone", color: S.color });
/* two people with the same color can't be told apart, so one of them gets another, unless they chose it */
export const tellApart = () => {
  const o = list(sp.people).filter((p) => p.id !== S.pid);
  if (S.ownColor || !o.some((p) => p.color === S.color && p.id < S.pid)) return;
  S.color = COLORS.find((c) => !o.some((p) => p.color === c)) || S.color; save(); tellMe(); tell();
};
export const tellMe = () => { const p = get(sp.people, S.pid); if (S.nick && (p?.nick !== S.nick || p?.color !== S.color)) put(sp.people, S.pid, { nick: S.nick, color: S.color, order: p?.order || Date.now() }); if (S.nick) shareBell(); };
export const folk = () => { const here = people(); return list(sp.people).map((p) => ({ pid: p.id, nick: str(p.nick, "Someone").slice(0, 30), color: okColor(p.color), here: p.id === S.pid || here.some((h) => h.pid === p.id) })); };
export const others = () => folk().filter((p) => p.pid !== S.pid);
/* somebody may be here twice, on a computer and on a phone. That is one person to nudge, and all their devices ring */
const like = (n) => str(n).trim().toLowerCase(); export const isMe = (pid) => pid === S.pid || (like(get(sp.people, pid)?.nick) === like(S.nick) && !!S.nick);
export const mates = () => { const m = new Map(); for (const p of others()) { const k = like(p.nick), o = m.get(k); if (k !== like(S.nick) && (!o || (p.here && !o.here))) m.set(k, p); } return [...m.values()]; };
export const myTurn = () => { const w = sp.now.get("turn"); return !!w && isMe(w); };
/* the sound of a nudge: the one of the section it is about, else that of the story, else one's own */
export const soundOf = (proj, page) => [page && get(sp.pages, page)?.sound, get(sp.projects, proj)?.sound].find((s) => SOUNDS[s]) || S.sound;
export const whose = () => folk().find((p) => p.pid === sp.now.get("turn"));

const post = (o) => { const id = uid(); sp.chat.push([{ id, by: S.pid, n: S.nick || "Someone", c: S.color, at: Date.now(), ...o }]); return id; };
/* a message goes to the devices of everyone who isn't looking at the app right now, unless they don't want that */
export const talk = (t, to) => {
  t = t.trim().slice(0, 4000); if (!t) return;
  const id = post(to ? { t, re: { id: to.id, n: str(to.n, "Someone").slice(0, 30), t: str(to.t).slice(0, 160) } } : { t }), up = new Set(people().filter((p) => !p.away).map((p) => like(p.nick))), mine = like(S.nick); seen();
  if (info()?.open) for (const d of list(sp.people)) if (d.bell && !d.hush && !isMe(d.id) && like(d.nick) !== mine && !up.has(like(d.nick))) ringThem(d, { k: "chat", id, who: S.nick || "Someone", c: S.color, t: t.slice(0, 300), space: info().name, code: sp.code });
};
let last = 0;
export const nudge = (to, t = "", turn = true, page = "", sound = "") => {
  if (Date.now() - last < 4000) return toast("You just nudged them. Give it a few seconds before you try again.");
  last = Date.now();
  const g = get(sp.pages, page), s = SOUNDS[sound] ? sound : g ? soundOf(g.proj, g.id) : S.sound, about = g ? { page: g.id, story: str(get(sp.projects, g.proj)?.title, "Untitled").slice(0, 60), part: str(g.title, "Untitled").slice(0, 60) } : {};
  let id = ""; sp.doc.transact(() => { if (turn) sp.now.set("turn", to); id = post({ k: "nudge", to, turn, s, t: t.slice(0, 200), ...about }); });
  ring(s);
  const p = folk().find((x) => x.pid === to), who = p?.nick || "They", bells = list(sp.people).filter((x) => x.id !== S.pid && x.bell && (x.id === to || like(x.nick) === like(p?.nick)));
  if (p?.here) toast(`${who} just heard your nudge.`);
  const open = mail.key ? `${who} will hear it when they open the app.` : `${who} will hear it next time you are both online.`;
  if (!bells.length) { round(); return p?.here || toast(open); }
  /* also when they are here: the app may be open on the computer while the phone is in their hand */
  Promise.all(bells.map((d) => ringThem(d, { k: "nudge", id, s, c: S.color, who: S.nick || "Someone", t: t.slice(0, 200), turn, space: info().name, ...about, code: sp.code }))).then((l) => p?.here || toast(l.includes(true) ? `${who} will get a notification.` : l.includes("later") ? "You're offline. Your nudge will be sent when you're back online." : open));
};
export const messages = () => sp.chat.toArray().filter((m) => m && typeof m.id === "string").slice(-400);
export const unread = () => { const r = S.read[sp.code] || 0; return messages().filter((m) => m.by !== S.pid && m.at > r).length; };
export const seen = () => { const l = messages().at(-1); if (l && (S.read[sp.code] || 0) < l.at) { S.read[sp.code] = Math.min(l.at, Date.now() + 60000); save(); } };

let flash = 0;
/* what has already been heard on this device. A notification and the message itself come on two ways, but it only rings once */
const heard = new Set();
/* the part in the background asks whether the app can play its own sound. It says yes only when that is certain, otherwise the phone plays its own */
navigator.serviceWorker?.addEventListener?.("message", async (e) => {
  const m = e.data?.ring; if (!m || !e.ports[0]) return;
  if (heard.has(m.id) || S.handled.includes(m.id)) return e.ports[0].postMessage(true);
  const c = audio(); if (c.state !== "running") await Promise.race([c.resume().catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
  if (c.state !== "running") return;
  if (!heard.has(m.id)) { heard.add(m.id); if (m.k === "chat") chime(S.chatSound); else ring(S.override || m.s); }
  e.ports[0].postMessage(true);
});
/* messages that were read here don't stay in the phone's list */
const tidy = async () => { if (document.hidden || !sp) return; const code = sp.code, r = await navigator.serviceWorker?.getRegistration?.().catch(() => null); (await r?.getNotifications?.({ tag: "chat-" + code }).catch(() => []))?.forEach((n) => n.close()); };
document.addEventListener("visibilitychange", tidy);
let chimed = 0;
/* old messages make no sound when the app opens, and a handful at once make only one */
const chats = () => {
  const s = sp, known = new Set(messages().map((m) => m.id));
  return () => {
    const l = messages().filter((m) => !known.has(m.id)); l.forEach((m) => known.add(m.id));
    const n = l.filter((m) => m.k !== "nudge" && !isMe(m.by) && !heard.has(m.id) && Date.now() - m.at < 6e5); if (!n.length || sp !== s) return;
    n.forEach((m) => heard.add(m.id));
    if (Date.now() - chimed > 2500) { chimed = Date.now(); chime(S.chatSound, !document.hidden && document.querySelector(".chat") ? 0.6 : 1); }
    if (document.hidden && S.chatTell && !rings()) { const m = n.at(-1), code = s.code; notify(str(m.n, "Someone").slice(0, 30), { body: str(m.t).slice(0, 300), tag: "chat-" + code, silent: S.chatSound in CHATS && audio().state === "running", data: { go: `${code}.chat` } }, () => { window.haven?.show?.(); focus(); jump("chat", code); }).catch(() => {}); }
  };
};
export const listen = () => {
  tidy();
  const look = () => {
    const l = messages().slice(-60).filter((m) => m.k === "nudge" && m.by !== S.pid && (m.to === S.pid || (isMe(m.to) && !isMe(m.by) && Date.now() - m.at < 6e5)) && !S.handled.includes(m.id));
    if (!l.length) return;
    S.handled = [...S.handled, ...l.map((m) => m.id)].slice(-300); save();
    const m = l.at(-1), who = str(m.n, "Someone").slice(0, 30);
    if (!heard.has(m.id)) { heard.add(m.id); ring(S.override || m.s); }
    ui.bell = { who, c: okColor(m.c), t: str(m.t), turn: m.turn, page: str(m.page), about: m.page ? `${str(m.story)}, ${str(m.part)}` : "" };
    if (document.hidden) {
      clearInterval(flash); let k = 0;
      flash = setInterval(() => { document.title = k++ % 2 ? NAME : `${m.turn ? "Your turn!" : "A nudge!"} ${who}`; }, 1100);
      if (!rings()) { const code = sp.code; notify(m.turn ? `${who}: your turn to write` : `${who} nudged you`, { silent: audio().state === "running", body: [m.page && `${str(m.story)}, ${str(m.part)}`, str(m.t)].filter(Boolean).join("\n") || `In ${info().name}`, tag: "nudge", data: { go: m.page && /^\w+$/.test(code + str(m.page)) ? `${code}.${str(m.page)}` : "" } }, () => { window.haven?.show?.(); focus(); ui.bell = null; if (m.page) jump(str(m.page), code); }).catch(() => {}); }
    }
    draw();
  };
  sp.chat.observe(chats()); sp.chat.observe(look); look();
};
document.addEventListener("visibilitychange", () => { if (!document.hidden) { clearInterval(flash); document.title = NAME; } });
