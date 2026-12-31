/* Small pieces that every screen uses. lit-html puts everything people wrote into the page as text, never as code. */
import { html, nothing, render } from "lit-html";
import { live } from "lit-html/directives/live.js";
import { unsafeHTML } from "lit-html/directives/unsafe-html.js";
import { repeat } from "lit-html/directives/repeat.js";
import { classMap } from "lit-html/directives/class-map.js";
import { S, sp, ui, draw, put, text, ask, str, okColor, list, get, save } from "./store.js";
import { urlOf, addFiles, progress } from "./media.js";
import { drawing } from "./drawings.js";
export { drawing, html, nothing, render, live, repeat, classMap };

const raw = import.meta.glob(["../node_modules/@phosphor-icons/core/assets/regular/{books,folder-open,arrow-bend-up-left,copy,smiley,kanban,list-magnifying-glass,pencil-simple,dots-six-vertical,swap,caret-line-right,caret-line-left,gauge,text-aa,text-h,text-t,bell,chat-dots,keyboard,arrow-line-down,arrow-line-up,caret-up,music-note,eye-slash,arrows-out-line-vertical,text-indent,text-outdent,arrows-merge,files,house,heart-break,frame-corners,arrow-square-out,pencil-line,users-three,globe-hemisphere-west,tree-structure,sparkle,images,music-notes,gear-six,chat-circle,sidebar-simple,corners-out,corners-in,magnifying-glass,bell-ringing,link,plus,trash,arrow-up,arrow-down,dots-three,x,play,pause,skip-forward,skip-back,speaker-high,text-b,text-italic,text-underline,text-strikethrough,text-align-left,text-align-center,text-align-right,text-align-justify,list-bullets,list-numbers,quotes,arrow-counter-clockwise,arrow-clockwise,palette,highlighter,image,download-simple,upload-simple,clock-counter-clockwise,eye,check,lock-simple,lock-simple-open,dice-five,copy,book-open,user,user-plus,castle-turret,book-bookmark,beer-stein,briefcase,mountains,flag-banner,mask-happy,star-four,magic-wand,paw-print,key,hourglass,ear,caret-down,caret-left,caret-right,list,note-pencil,youtube-logo,file-audio,minus,arrows-clockwise,paint-brush,floppy-disk,bookmark-simple,paper-plane-right,heart,sign-out,push-pin,line-segments,eraser,baby,house-line,users,dna,users-four,tree,diamond,flame,heart-half,star,smiley,link-break,handshake,graduation-cap,shield,scroll,lightning,skull,coins,question,hand-heart,sliders-horizontal,chat-text,path,list-checks}.svg"], { query: "?raw", import: "default", eager: true });
const ICON = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.match(/([^/]+)\.svg/)[1], v.replace("<svg", '<svg aria-hidden="true" focusable="false"')]));
export const icon = (n) => html`<span class="i">${unsafeHTML(ICON[n] || "")}</span>`;

export const btn = (label, fn, o = {}) => html`<button type="button" class=${"b " + (o.k || "")} ?disabled=${o.off} aria-pressed=${o.on === undefined ? nothing : String(!!o.on)} title=${o.tip || nothing} @click=${fn}>${o.i ? icon(o.i) : ""}${label}</button>`;
export const ib = (i, label, fn, o = {}) => html`<button type="button" class=${"ib " + (o.k || "")} aria-label=${label} title=${label} ?disabled=${o.off} aria-pressed=${o.on === undefined ? nothing : String(!!o.on)} aria-expanded=${o.open === undefined ? nothing : String(!!o.open)} @mousedown=${o.hold ? (e) => e.preventDefault() : nothing} @click=${fn}>${icon(i)}${o.n ? html`<em>${o.n}</em>` : ""}</button>`;
export const field = (map, id, key, label, o = {}) => {
  const v = str(map.get(id)?.get(key));
  return html`<label class=${"f " + (o.k || "")}><span>${label}</span><span class="fi"><input .value=${live(v)} placeholder=${o.ph || ""} maxlength=${o.max || 600} @input=${(e) => put(map, id, { [key]: e.target.value })} />${o.roll ? ib("dice-five", `Random idea for ${label}`, (e) => { e.preventDefault(); put(map, id, { [key]: o.roll(v) }); }) : ""}</span></label>`;
};
export const pick = (label, val, opts, fn, o = {}) => html`<label class=${"f " + (o.k || "")}><span class=${o.quiet ? "sr" : ""}>${label}</span><select @change=${(e) => fn(e.target.value)}>${opts.map(([v, n]) => html`<option value=${v} .selected=${v === val}>${n}</option>`)}</select></label>`;
export const seg = (label, val, opts, fn) => html`<div class="seg" role="group" aria-label=${label}>${opts.map(([v, n]) => html`<button type="button" aria-pressed=${String(v === val)} @click=${() => fn(v)}>${n}</button>`)}</div>`;
export const empty = (title, line, action, art) => html`<div class="empty">${drawing(art)}<h3>${title}</h3><p>${line}</p>${action || ""}</div>`;
/* a prompt: the idea, and under it the details with their labels. One without details is just the idea */
export const promptText = (t) => { const [head, ...l] = str(t).split("\n"); return html`<p>${head}</p>${l.length ? html`<dl class="spark-l">${l.map((x) => { const i = x.indexOf(": "); return html`<div><dt>${x.slice(0, i)}</dt><dd>${x.slice(i + 2)}</dd></div>`; })}</dl>` : ""}`; };
export const face = (id, name, k = "", color) => { const u = urlOf(id); return html`<span class=${"face " + k + (color ? " tint" : "")} style=${color ? `--c:${okColor(color)}` : ""}>${u ? html`<img src=${u} alt="" />` : (str(name).trim()[0] || "?").toUpperCase()}</span>`; };
export const when = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? "just now" : s < 3600 ? `${(s / 60) | 0} min ago` : s < 86400 ? `${(s / 3600) | 0} h ago` : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : "numeric" }); };
export const clock = (t) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const num = (n) => (n || 0).toLocaleString();
export const plural = (n, w) => `${num(n)} ${w}${n === 1 ? "" : "s"}`;
export const sure = (title, line, ok, done) => ask({ title, line, ok, done, bad: true });
export const files = (accept, many, done) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = many; i.className = "sr"; document.body.append(i); i.onchange = () => { done([...i.files]); i.remove(); }; i.oncancel = () => i.remove(); i.click(); };
export const menu = (name, label, items, i = "dots-three") => html`<span class="pop-at">${ib(i, label, (e) => { e.stopPropagation(); ui.pop = ui.pop === name ? "" : name; draw(); }, { open: ui.pop === name })}${ui.pop === name ? html`<div class="pop menu">${items.filter(Boolean).map(([n, f, bad]) => html`<button type="button" class=${bad ? "bad" : ""} @click=${() => { ui.pop = ""; f(); draw(); }}>${n}</button>`)}</div>` : ""}</span>`;

/* a long text that several people can type in at once */
class YText extends HTMLElement {
  set bind([id, key]) {
    const n = id + "|" + key; if (this.n === n && this.d === sp.doc) return;
    this.off?.(); this.n = n; this.d = sp.doc;
    this.t = text(id, key);
    this.a ||= this.appendChild(document.createElement("textarea"));
    this.a.value = this.t.toString();
    this.a.placeholder = this.getAttribute("placeholder") || ""; this.a.setAttribute("aria-label", this.getAttribute("label") || this.a.placeholder);
    this.a.oninput = () => {
      const a = this.t.toString(), b = this.a.value; let i = 0, j = 0;
      while (i < a.length && i < b.length && a[i] === b[i]) i++;
      while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
      this.d.transact(() => { if (a.length - i - j) this.t.delete(i, a.length - i - j); if (b.length - i - j) this.t.insert(i, b.slice(i, b.length - j)); }, "typing");
      this.fit();
    };
    const see = (e, tr) => {
      if (tr.origin === "typing" && tr.local && this.a.value === this.t.toString()) return;
      let { selectionStart: s, selectionEnd: q } = this.a, at = 0;
      for (const d of e.delta) { if (d.retain) at += d.retain; else if (d.insert) { const l = d.insert.length; if (at < s) s += l; if (at < q) q += l; at += l; } else if (d.delete) { s -= Math.max(0, Math.min(d.delete, s - at)); q -= Math.max(0, Math.min(d.delete, q - at)); } }
      this.a.value = this.t.toString();
      if (document.activeElement === this.a) this.a.setSelectionRange(s, q);
      this.fit();
    };
    this.t.observe(see); this.off = () => this.t.unobserve(see);
    requestAnimationFrame(() => this.fit());
  }
  fit() { const a = this.a; if (a && !this.hasAttribute("tall")) { a.style.height = "auto"; a.style.height = Math.min(700, a.scrollHeight + 2) + "px"; } }
  disconnectedCallback() { this.off?.(); this.off = this.n = null; }
}
customElements.define("y-text", YText);
export const area = (id, key, label, ph = "", tall) => html`<label class="f wide"><span>${label}</span><y-text label=${label} placeholder=${ph} ?tall=${tall} .bind=${[id, key]}></y-text></label>`;

/* a box of photos: drop, paste or choose */
export const dropper = (about) => ({
  over: (e) => { if (e.dataTransfer?.types.includes("Files")) { e.preventDefault(); e.currentTarget.classList.add("over"); } },
  leave: (e) => e.currentTarget.classList.remove("over"),
  drop: (e) => { e.currentTarget.classList.remove("over"); if (e.dataTransfer?.files.length) { e.preventDefault(); e.stopPropagation(); addFiles([...e.dataTransfer.files], about); } },
});
export const shots = (pics, o = {}) => html`<div class="shots">${repeat(pics, (m) => m.id, (m) => { const u = urlOf(m.id); return html`<figure class="shot"><button type="button" @click=${() => (o.click ? o.click(m) : ((ui.shot = m.id), draw()))} aria-label=${m.cap || m.name}>${u ? html`<img src=${u} alt=${m.cap || ""} loading="lazy" />` : html`<span class="coming">${progress(m.id) ? `${progress(m.id)}%` : "On its way"}</span>`}</button>${m.cap ? html`<figcaption>${m.cap}</figcaption>` : ""}</figure>`; })}${o.add ? html`<button type="button" class="shot add" @click=${() => files("image/png,image/jpeg,image/webp,image/gif", true, (l) => addFiles(l, o.add))}>${icon("plus")}<span>Add photos</span></button>` : ""}</div>`;
export const album = (title, pics, about) => { const d = dropper(about); return html`<section class="album" @dragover=${d.over} @dragleave=${d.leave} @drop=${d.drop}><h4>${title}</h4>${shots(pics, { add: about })}</section>`; };
export const projects = () => list(sp.projects);
export const realityName = (l) => str(l.title) || get(sp.projects, l.proj)?.title || "Another reality";
export { S, save };
