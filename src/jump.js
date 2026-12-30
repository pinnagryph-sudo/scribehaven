/* Straight to the end of one section, from a nudge or a notification. */
import { S, sp, ui, get, go, draw, openSpace, pickProject, pickPage, toast, save } from "./store.js";
import { toEnd } from "./where.js";
import { phone } from "./phone.js";
let turn = 0;
export async function jump(page, code = sp?.code) {
  const me = ++turn;
  if (sp?.code !== code) { if (!S.spaces.some((s) => s.code === code)) return; await openSpace(code); }
  if (page === "chat") { S.sideTab = "chat"; if (phone()) ui.sheet = true; else S.side = ui.sideAsk = true; ui.read = false; S.focus = false; save(); draw(); return; }
  /* it may be so new that it is still on its way here */
  for (let i = 0; i < 240 && me === turn; i++) {
    const g = get(sp.pages, page);
    if (g) { pickProject(g.proj); pickPage(g.id); ui.sheet = ui.read = false; go("write"); toEnd(20000); draw(); return; }
    if (!i) toast("That section hasn't reached this device yet. It will open as soon as it does.");
    await new Promise((r) => setTimeout(r, 500));
  }
}
