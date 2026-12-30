/* The bar at the bottom of a phone: four places of one's own choice, and "More" for the rest. */
import { html, btn, ib, pick } from "../ui.js";
import { S, ui, save, draw } from "../store.js";

export const PLACES = { desk: ["Desk", "house"], library: ["Projects", "book-open"], write: ["Write", "pencil-line"], cast: ["Characters", "users-three"], ties: ["Relationships", "tree-structure"], world: ["World", "globe-hemisphere-west"], plot: ["Plot", "kanban"], timeline: ["Timeline", "path"], photos: ["Photos", "images"], prompts: ["Prompts", "sparkle"], glossary: ["Glossary", "book-bookmark"], music: ["Music", "music-notes"], watch: ["Watch", "youtube-logo"], settings: ["Settings", "gear-six"] };
/* the same places in groups, for the menu at the side */
export const GROUPED = [["Writing", ["desk", "library", "write"]], ["Story", ["cast", "ties", "world", "plot", "timeline", "photos"]], ["Ideas", ["prompts", "glossary"]], ["Play", ["music", "watch"]], ["", ["settings"]]];
const USUAL = ["desk", "write", "cast", "world"];
export const inBar = () => { const l = (Array.isArray(S.bar) ? S.bar : []).filter((k, i, a) => PLACES[k] && a.indexOf(k) === i); return l.length === 4 ? l : USUAL; };
export const notInBar = () => Object.keys(PLACES).filter((k) => !inBar().includes(k));
/* choosing one that is there already swaps the two */
const put = (i, k) => { const l = [...inBar()], j = l.indexOf(k); if (j >= 0) l[j] = l[i]; l[i] = k; S.bar = l; save(); draw(); };
export const barPick = () => html`<div class="grid slots">${inBar().map((k, i) => pick(["First", "Second", "Third", "Fourth"][i], k, Object.entries(PLACES).map(([x, [n]]) => [x, n]), (v) => put(i, v)))}</div>${S.bar ? btn("Back to the usual four", () => { delete S.bar; save(); draw(); }, { k: "quiet", i: "arrow-counter-clockwise" }) : ""}`;
export const barBox = () => {
  if (!ui.bar) return "";
  const shut = () => { ui.bar = ""; draw(); };
  return html`<div class="veil over-bar" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg" role="dialog" aria-modal="true" aria-label="Your bottom bar"><header><h2>Your bottom bar</h2>${ib("x", "Close", shut)}</header><p>Choose the four sections you use most. You'll find the rest under More.</p>${barPick()}<div class="row end">${btn("Done", shut, { k: "main" })}</div></div></div>`;
};
