/* Whose turn it is, nudges and the chat. All of it is part of the space, so it is remembered. */
import { NAME } from "./name.js";
import { jump } from "./jump.js";
import { S, save, sp, info, ui, uid, put, get, list, draw, str, okColor, toast, COLORS } from "./store.js";
import { people, tell } from "./sync.js";
import { ring, SOUNDS } from "./sounds.js";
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
const like = (n) => str(n).trim().toLowerCase(), isMe = (pid) => pid === S.pid || (like(get(sp.people, pid)?.nick) === like(S.nick) && !!S.nick);
export const mates = () => { const m = new Map(); for (const p of others()) { const k = like(p.nick), o = m.get(k); if (k !== like(S.nick) && (!o || (p.here && !o.here))) m.set(k, p); } return [...m.values()]; };
export const myTurn = () => { const w = sp.now.get("turn"); return !!w && isMe(w); };
/* the sound of a nudge: the one of the project it is about, else one's own */
export const soundOf = (proj) => { const s = get(sp.projects, proj)?.sound; return SOUNDS[s] ? s : S.sound; };
export const whose = () => folk().find((p) => p.pid === sp.now.get("turn"));

const post = (o) => sp.chat.push([{ id: uid(), by: S.pid, n: S.nick || "Someone", c: S.color, at: Date.now(), ...o }]);
export const talk = (t) => { t = t.trim().slice(0, 4000); if (t) { post({ t }); seen(); } };
let last = 0;
export const nudge = (to, t = "", turn = true, page = "", sound = "") => {
  if (Date.now() - last < 4000) return toast("You just nudged them. Wait a few seconds.");
  last = Date.now();
  const g = get(sp.pages, page), s = SOUNDS[sound] ? sound : g ? soundOf(g.proj) : S.sound, about = g ? { page: g.id, story: str(get(sp.projects, g.proj)?.title, "Untitled").slice(0, 60), part: str(g.title, "Untitled").slice(0, 60) } : {};
  sp.doc.transact(() => { if (turn) sp.now.set("turn", to); post({ k: "nudge", to, turn, s, t: t.slice(0, 200), ...about }); });
  ring(s);
  const p = folk().find((x) => x.pid === to), who = p?.nick || "They", bells = list(sp.people).filter((x) => x.id !== S.pid && x.bell && (x.id === to || like(x.nick) === like(p?.nick)));
  if (p?.here) toast(`${who} just heard your nudge.`);
  const open = mail.on ? `${who} will hear it when they open the app.` : `${who} will hear it next time you are both online.`;
  if (!bells.length) { round(); return p?.here || toast(open); }
  /* also when they are here: the app may be open on the computer while the phone is in their hand */
  Promise.all(bells.map((d) => ringThem(d, { who: S.nick || "Someone", t: t.slice(0, 200), turn, space: info().name, ...about, code: sp.code }))).then((l) => l.some(Boolean)).then((y) => p?.here || toast(y ? `${who} gets a notification.` : open));
};
export const messages = () => sp.chat.toArray().filter((m) => m && typeof m.id === "string").slice(-400);
export const unread = () => { const r = S.read[sp.code] || 0; return messages().filter((m) => m.by !== S.pid && m.at > r).length; };
export const seen = () => { const l = messages().at(-1); if (l && (S.read[sp.code] || 0) < l.at) { S.read[sp.code] = Math.min(l.at, Date.now() + 60000); save(); } };

let flash = 0;
export const listen = () => {
  const look = () => {
    const l = messages().slice(-60).filter((m) => m.k === "nudge" && m.by !== S.pid && (m.to === S.pid || (isMe(m.to) && !isMe(m.by) && Date.now() - m.at < 6e5)) && !S.handled.includes(m.id));
    if (!l.length) return;
    S.handled = [...S.handled, ...l.map((m) => m.id)].slice(-300); save();
    const m = l.at(-1), who = str(m.n, "Someone").slice(0, 30);
    ring(S.override || m.s);
    ui.bell = { who, c: okColor(m.c), t: str(m.t), turn: m.turn, page: str(m.page), about: m.page ? `${str(m.story)}, ${str(m.part)}` : "" };
    if (document.hidden) {
      clearInterval(flash); let k = 0;
      flash = setInterval(() => { document.title = k++ % 2 ? NAME : `${m.turn ? "Your turn!" : "A nudge!"} ${who}`; }, 1100);
      if (!rings()) { const code = sp.code; notify(m.turn ? "Your turn to write" : `${who} nudged you`, { body: [m.page && `${str(m.story)}, ${str(m.part)}`, str(m.t)].filter(Boolean).join("\n") || `${who} is waiting in ${info().name}.`, tag: "nudge", renotify: true, vibrate: [120, 80, 120], data: { go: m.page && /^\w+$/.test(code + str(m.page)) ? `${code}.${str(m.page)}` : "" } }, () => { window.haven?.show?.(); focus(); ui.bell = null; if (m.page) jump(str(m.page), code); }).catch(() => {}); }
    }
    draw();
  };
  sp.chat.observe(look); look();
};
document.addEventListener("visibilitychange", () => { if (!document.hidden) { clearInterval(flash); document.title = NAME; } });
