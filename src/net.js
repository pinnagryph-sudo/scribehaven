/* Who is here, and what they say to each other. Browser to browser, over PeerJS.
   This is the room code of Duet (src/player/rooms.js) without the parts that carry music. */
import { Peer } from "peerjs";

export const Net = (() => {
  const tag = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
  const newCode = () =>
    [...crypto.getRandomValues(new Uint8Array(14))].map((x) => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join("");
  const okCode = (c) => /^[a-z0-9]{14}$/.test(c);
  const on = { peers() {}, msg() {}, state() {}, want: () => null, who: () => "" };
  let lane = null;
  const MAX = 8;
  /* Outside Claude: WebRTC. A room has eight seats, a to h. Whoever comes in takes the first free one and calls the people who are already there, so everybody is connected to each of the others directly.
     Everyone also tells the others who they can reach. That way two people who missed each other still find one another.
     A Duology from before this only knows seats a and b, and gets on with whoever reaches it first */
  function p2p(code) {
    const SEATS = "abcdefgh";
    const at = (s) => "duology-" + code + "-" + s;
    const seatOf = (id) => /-([a-h])$/.exec(id || "")?.[1] || "";
    let peer = null;
    let seat = "a";
    let timer = 0;
    let dead = false;
    let ticks = 0;
    let was = "";
    let told = "";
    /* one entry for every other seat. c: the connection in use, all: every one that is open or on its way, id: who sits there, l: the seats they can reach, not: leave it alone until then */
    const L = new Map();
    const link = (s) => {
      let k = L.get(s);
      if (!k) {
        L.set(
          s,
          (k = {
            s,
            c: null,
            all: new Set(),
            id: null,
            me: "",
            v: 0,
            l: "",
            not: 0,
            gap: 0,
          }),
        );
      }
      return k;
    };
    const live = () => [...L.values()].filter((k) => k.id && k.c?.open);
    const byId = (id) => live().find((k) => k.id === id);
    const tx = (c, o) => {
      if (c?.open) {
        try {
          c.send(typeof o === "string" ? o : JSON.stringify(o));
        } catch {}
      }
    };
    const say = (o, to) => {
      const x = JSON.stringify(o);
      for (const k of live()) {
        if (to === undefined || k.id === to) {
          tx(k.c, x);
        }
      }
    };
    const reach = () =>
      live()
        .map((k) => k.s)
        .sort()
        .join("");
    /* who is here. The app hears about it only when it really changes */
    const people = () => {
      if (dead) {
        return;
      }
      const l = live();
      const r = reach();
      const x = l
        .map((k) => k.s + k.id)
        .sort()
        .join();
      if (r !== told) {
        told = r;
        for (const k of l) {
          if (k.v > 1) {
            tx(k.c, {
              seats: r,
            });
          }
        }
      }
      if (x !== was) {
        was = x;
        on.peers(l.map((k) => k.id));
      }
      if (l.length) {
        on.state(
          "on",
          [...L.values()].some((k) => k.old > Date.now())
            ? "Someone here is using an older version that only works for two people. They need to update the app."
            : "",
        );
      }
    };
    /* somebody is no longer at that seat */
    const empty = (k) => {
      k.c = null;
      k.id = null;
      k.me = "";
      k.l = "";
      k.v = 0;
    };
    const shut = (c) => {
      try {
        c.close();
      } catch {}
      c.gone?.();
    };
    /* a connection, whoever made it. It counts once the other side has said who they are */
    const take = (c, mine) => {
      const s = seatOf(c.peer);
      if (!s || s === seat || dead) {
        c.close();
        return;
      }
      const k = link(s);
      let hb = 0;
      c.mine = mine;
      c.t0 = c.beat = Date.now();
      k.all.add(c);
      const up = () => {
        if (c.up) {
          return;
        }
        c.up = true;
        tx(c, {
          hello: tag,
          v: 2,
          me: on.who(),
          l: reach(),
        });
        hb = setInterval(() => {
          tx(c, {
            ping: 1,
          });
          if (Date.now() - c.beat > 14000) {
            shut(c);
          }
        }, 4000);
      };
      if (c.open) {
        up();
      } else {
        c.on("open", up);
      }
      c.gone = () => {
        clearInterval(hb);
        if (!k.all.delete(c) || k.c !== c) {
          return;
        }
        const o = [...k.all].find((x) => x.open && x.tag === k.id);
        if (o) {
          k.c = o;
        } else {
          empty(k);
          people();
          if (!dead && !live().length) {
            on.state("wait");
            tick(true);
          }
        }
      };
      c.on("close", c.gone);
      c.on("error", c.gone);
      c.on("data", (raw) => {
        c.beat = Date.now();
        let d;
        try {
          d = JSON.parse(raw);
        } catch {
          return;
        }
        if (!d || typeof d !== "object" || !k.all.has(c)) {
          return;
        }
        if (d.full) {
          /* an older Duology that already has somebody */ k.not = Date.now() + 45000;
          k.old = Date.now() + 60000;
          if (!live().length) {
            on.state(
              "wait",
              "Two people here are using an older version, so you can't join yet. Everyone needs to update the app. We'll keep trying to connect.",
            );
          } else {
            people();
          }
          return;
        }
        if (d.ping) {
          return;
        }
        if (typeof d.hello === "string") {
          return hello(k, c, d);
        }
        if (!c.tag || c.tag !== k.id) {
          return;
        }
        if (typeof d.seats === "string") {
          k.l = d.seats;
          return meet();
        }
        on.msg(k.id, d);
      });
    };
    const hello = (k, c, d) => {
      const id = d.hello.slice(0, 20);
      if (!id || id === tag) {
        shut(c);
        return;
      }
      c.tag = id;
      k.v = d.v | 0;
      k.old = 0;
      k.l = typeof d.l === "string" ? d.l : "";
      const me = typeof d.me === "string" ? d.me.slice(0, 30) : "";
      if (k.c?.open && k.c !== c && k.id === id) {
        /* both called at the same moment. Both sides keep the call that came from the later seat, and the other one stays open until everything on its way has arrived */
        const late = k.s > seat;
        const keep = [k.c, c].find((x) => x.mine !== late) || c;
        const lose = keep === c ? k.c : c;
        k.c = keep;
        setTimeout(() => shut(lose), 1500);
        return;
      }
      const old = k.c;
      if (k.id && k.id !== id) {
        empty(k);
      }
      k.c = c;
      k.id = id;
      k.me = me;
      k.gap = 0;
      if (old && old !== c) {
        setTimeout(() => shut(old), 0);
      }
      /* the same person on another seat, silent for a while: that was them before they came back */
      if (me) {
        for (const o of live()) {
          if (o !== k && o.me === me && Date.now() - o.c.beat > 5500) {
            shut(o.c);
          }
        }
      }
      people();
      meet();
    };
    /* somebody can reach a seat that I can't. The later seat calls the earlier one. If that hasn't worked after a while, the earlier one tries too */
    const meet = () => {
      const l = new Set(
        live()
          .map((k) => k.l)
          .join(""),
      );
      l.delete(seat);
      for (const s of l) {
        if (!SEATS.includes(s)) {
          continue;
        }
        const k = link(s);
        if (k.c?.open) {
          k.gap = 0;
          continue;
        }
        k.gap ||= Date.now();
        if (s < seat || Date.now() - k.gap > 7000) {
          dial(s);
        }
      }
    };
    const dial = (s) => {
      if (dead || !peer?.open || s === seat) {
        return;
      }
      const k = link(s);
      const n = Date.now();
      if (k.c?.open || n < k.not || [...k.all].some((c) => c.open || n - c.t0 < 9000)) {
        return;
      }
      const c = peer.connect(at(s), {
        reliable: true,
      });
      if (!c) {
        return;
      }
      take(c, true);
      k.not = n + 6000 + Math.random() * 2000;
      setTimeout(() => {
        if (!c.open) {
          shut(c);
        }
      }, 20000);
    };
    const open = (s) => {
      if (dead) {
        return;
      }
      seat = s;
      const i = SEATS.indexOf(s);
      const p = (peer = new Peer(at(s), window.DUOLOGY_PEER || {}));
      for (const k of L.values()) {
        k.not = 0;
      }
      p.on("open", () => {
        if (p !== peer) {
          return;
        } /* every seat before mine was taken a moment ago */
        for (const x of SEATS.slice(0, i)) {
          dial(x);
        }
        for (const x of SEATS.slice(i + 1, Math.max(i + 1, 4))) {
          dial(x);
        }
        setTimeout(() => {
          if (p === peer && !live().length) {
            for (const x of SEATS) {
              dial(x);
            }
          }
        }, 3500);
      });
      p.on("connection", (c) => {
        const id = c.metadata?.file;
        if (id === undefined) {
          return take(c, false);
        }
        /* a file: only from somebody in the room, and only one that was asked for */
        const o = L.get(seatOf(c.peer));
        const k = o?.c?.open && typeof id === "string" ? on.want(id, o.id) : null;
        if (!k) {
          c.close();
          return;
        }
        let n = 0;
        let done = false;
        let parts = [];
        let big = [];
        let held = 0;
        let idle = 0;
        const end = (e) => {
          if (done) {
            return;
          }
          done = true;
          clearInterval(idle);
          k.end(e ? null : new Blob([...big, ...parts]), e);
          setTimeout(() => c.close(), e ? 0 : 800);
        };
        let last = Date.now();
        idle = setInterval(() => {
          if (Date.now() - last > 20000) {
            end("The transfer stopped");
          }
        }, 3000);
        k.stop = () => end("Canceled");
        c.on("data", (d) => {
          if (done) {
            return;
          }
          last = Date.now();
          const b =
            d instanceof ArrayBuffer
              ? d
              : ArrayBuffer.isView(d)
                ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)
                : null;
          if (!b) {
            return;
          }
          n += b.byteLength;
          if (n > k.size) {
            return end("The file didn't match");
          }
          parts.push(b);
          held += b.byteLength;
          if (held > 8000000) {
            big.push(new Blob(parts));
            parts = [];
            held = 0;
          }
          k.got(n);
          if (n === k.size) {
            end();
          }
        });
        c.on("close", () => end("The connection dropped"));
        c.on("error", () => end("The connection dropped"));
      });
      p.on("error", (e) => {
        if (dead || p !== peer) {
          return;
        } /* trouble with the matchmaking service must never end a connection that already works */
        if (live().length && e.type !== "peer-unavailable") {
          return;
        }
        if (e.type === "unavailable-id") {
          if (p.open) {
            return;
          } /* somebody sits here: try the next seat */
          p.destroy();
          if (i < MAX - 1) {
            open(SEATS[i + 1]);
          } else {
            peer = null;
            on.state("wait", `This space is full. Only ${MAX} people can be here at once. The app will keep trying.`);
          }
          return;
        }
        if (e.type === "peer-unavailable") {
          /* nobody sits there */
          const x = seatOf(/duology-[a-z0-9]+-[a-h]/.exec(e.message || "")?.[0]);
          const k = x && L.get(x);
          if (k) {
            for (const c of [...k.all]) {
              if (!c.open) {
                shut(c);
              }
            }
          }
          /* all alone, further back than needed: move up to the first seat, where newcomers look first */
          if (
            x === "a" &&
            seat !== "a" &&
            !live().length &&
            ![...L.values()].some((o) => [...o.all].some((c) => c.open || Date.now() - c.t0 < 7000))
          ) {
            p.destroy();
            peer = null;
            setTimeout(() => !dead && !peer && open("a"), 500 + Math.random() * 1500);
          }
          return;
        }
        on.state("wait", "Can't connect right now. The app will keep trying.");
      });
    };
    const tick = (soon) => {
      if (dead) {
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(tick, soon === true ? 600 : 4500 + Math.random() * 1500);
      if (soon === true) {
        return;
      }
      ticks++;
      if (!peer || peer.destroyed) {
        return open("a");
      }
      if (peer.disconnected) {
        try {
          peer.reconnect();
        } catch {}
        return;
      }
      const l = live();
      if (!l.length) {
        for (const s of SEATS) {
          if (s < seat && (s === "a" || ticks % 3 === 0)) {
            dial(s);
          }
        }
        return;
      }
      meet(); /* somebody new sits down at the front. Whoever is closest to it keeps looking there */
      if (seat !== "a" && !l.some((k) => k.s < seat) && ticks % 4 === 0) {
        dial("a");
      }
    };
    open("a");
    timer = setTimeout(tick, 5000);
    on.state("wait");
    const bye = () => {
      peer?.destroy();
    };
    const back = (e) => {
      if (e.persisted) {
        peer = null;
        open("a");
      }
    };
    const wake = () => {
      if (!document.hidden && !dead && peer?.disconnected && !peer.destroyed) {
        try {
          peer.reconnect();
        } catch {}
      }
    };
    document.addEventListener("visibilitychange", wake);
    addEventListener("pagehide", bye);
    addEventListener("pageshow", back);
    return {
      say,
      me: () => tag,
      async sendFile(id, f, tell, to) {
        const k = byId(to);
        if (!k || !peer?.open) {
          throw Error("They aren't here");
        }
        const c = peer.connect(at(k.s), {
          reliable: true,
          serialization: "raw",
          metadata: {
            file: id,
          },
        });
        await new Promise((r, j) => {
          const t = setTimeout(() => j(Error("Couldn't connect")), 15000);
          c.on("open", () => {
            clearTimeout(t);
            r();
          });
          c.on("error", () => j(Error("Couldn't connect")));
          c.on("close", () => j(Error("Canceled")));
        });
        let gone = false;
        c.on("close", () => (gone = true));
        const ch = c.dataChannel;
        const C = 16384;
        ch.bufferedAmountLowThreshold = 262144;
        for (let a = 0; a < f.size; a += C * 64) {
          const b = await f.slice(a, a + C * 64).arrayBuffer();
          for (let i = 0; i < b.byteLength; i += C) {
            while (ch.bufferedAmount > 1048576 && !gone) {
              await new Promise((r) => {
                const t = setTimeout(r, 500);
                ch.addEventListener(
                  "bufferedamountlow",
                  () => {
                    clearTimeout(t);
                    r();
                  },
                  {
                    once: true,
                  },
                );
              });
            }
            if (gone || ch.readyState !== "open") {
              throw Error("Canceled");
            }
            ch.send(b.slice(i, i + C));
          }
          tell(Math.min(f.size, a + C * 64) - ch.bufferedAmount);
        }
        while (ch.bufferedAmount > 0 && !gone) {
          await new Promise((r) => setTimeout(r, 120));
          tell(f.size - ch.bufferedAmount);
        }
      },
      leave() {
        dead = true;
        clearTimeout(timer);
        for (const k of L.values()) {
          for (const c of [...k.all]) {
            shut(c);
          }
        }
        document.removeEventListener("visibilitychange", wake);
        removeEventListener("pagehide", bye);
        removeEventListener("pageshow", back);
        peer?.destroy();
      },
    };
  }
  return {
    tag, newCode, okCode, on, MAX,
    join(code) { lane?.leave(); lane = p2p(code); },
    leave() { lane?.leave(); lane = null; },
    say(o, to) { lane?.say(o, to); },
    sendFile: (id, f, tell, to) => (lane ? lane.sendFile(id, f, tell, to) : Promise.reject(Error("Not connected"))),
  };
})();
