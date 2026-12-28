/* Straight to the end of one section, from a nudge or a notification. */
import { S, sp, ui, get, go, draw, openSpace, pickProject, pickPage, toast } from "./store.js";
import { toEnd } from "./where.js";
let turn = 0;
export async function jump(page, code = sp?.code) {
  const me = ++turn;
  if (sp?.code !== code) { if (!S.spaces.some((s) => s.code === code)) return; await openSpace(code); }
  /* it may be so new that it is still on its way here */
  for (let i = 0; i < 240 && me === turn; i++) {
    const g = get(sp.pages, page);
    if (g) { pickProject(g.proj); pickPage(g.id); ui.sheet = ui.read = false; go("write"); toEnd(20000); draw(); return; }
    if (!i) toast("That section isn't on this device yet. It opens as soon as it arrives.");
    await new Promise((r) => setTimeout(r, 500));
  }
}
