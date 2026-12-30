/* Choosing a cover: a drawn one, a photo that is already in the space, or a new photo. */
import { html, icon, btn, ib, files } from "../ui.js";
import { sp, ui, draw, get, list, put, str } from "../store.js";
import { urlOf, addFiles, isPic } from "../media.js";
import { ARTS, artOf, asArt, picture, coverOf, suits } from "../covers.js";

export const bookFace = (p, click, label) => { const c = coverOf(p); return html`<button type="button" class=${"cover" + c.cls} aria-label=${label || p.title || "Untitled"} style=${c.style} @click=${click}>${c.title ? html`<span>${p.title || "Untitled"}</span>` : ""}</button>`; };
export const openCover = (id) => { ui.pop = ""; ui.edit = ""; ui.cover = id; draw(); };
export const coverBox = () => {
  const p = get(sp.projects, ui.cover); if (!p) return "";
  const shut = () => { ui.cover = ""; draw(); }, set = (o) => put(sp.projects, p.id, o), a = p.cover ? null : artOf(p), pics = list(sp.media).filter((m) => isPic(m) && urlOf(m.id)).sort((x, y) => (y.proj === p.id) - (x.proj === p.id) || (y.order || 0) - (x.order || 0)).slice(0, 60), fit = suits(p.genre);
  const tile = (k) => { const x = a?.k === k ? a : { k, b: ARTS[k][2], c: ARTS[k][3] }; return html`<button type="button" aria-pressed=${String(a?.k === k)} @click=${() => set({ cover: "", art: asArt(k) })}><i style=${`background-image:url("${picture(x)}")`}></i>${ARTS[k][0]}</button>`; };
  const upload = () => files("image/png,image/jpeg,image/webp,image/gif", false, async (f) => { const [id] = await addFiles(f, { owner: p.id, proj: p.id, section: "Cover" }); if (id) set({ cover: id }); });
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg wide covers" role="dialog" aria-modal="true" aria-label="Cover"><header><h2>Cover of “${p.title || "Untitled"}”</h2>${ib("x", "Close", shut)}</header>
    <div class="cov"><div class="now">${bookFace(p, () => {}, "This is how it looks")}
      ${p.cover ? html`<label class="tick"><input type="checkbox" .checked=${p.titled === true} @change=${(e) => set({ titled: e.target.checked })} />Title on the photo</label>` : a ? html`<div class="two-c"><label><input type="color" .value=${a.b} @input=${(e) => set({ art: asArt(a.k, e.target.value, a.c) })} />Cover</label><label><input type="color" .value=${a.c} @input=${(e) => set({ art: asArt(a.k, a.b, e.target.value) })} />Drawing and title</label></div>` : ""}
      ${p.cover || a ? btn("No cover", () => set({ cover: "", art: "" }), { k: "quiet" }) : ""}</div>
    <div class="pickers"><div class="row"><h3>Your own picture</h3><span class="gap"></span>${btn("Choose a photo", upload, { i: "upload-simple" })}</div>
      ${pics.length ? html`<div class="strip">${pics.map((m) => html`<button type="button" aria-pressed=${String(p.cover === m.id)} aria-label=${str(m.caption) || "Photo"} style=${`background-image:url(${urlOf(m.id)})`} @click=${() => set({ cover: m.id })}></button>`)}</div>` : html`<p class="hint">Photos you've added to characters or the mood board are here too.</p>`}
      ${fit.length ? html`<h3>For ${p.genre}</h3><div class="arts">${fit.map(tile)}</div>` : ""}<h3>${fit.length ? "Other drawn covers" : "Drawn covers"}</h3>${p.genre ? "" : html`<p class="hint">If you give the project a genre, the covers that suit it are shown first.</p>`}<div class="arts">${Object.keys(ARTS).filter((k) => !fit.includes(k)).map(tile)}</div></div></div>
    <div class="row end">${btn("Done", shut, { k: "main" })}</div></div></div>`;
};
