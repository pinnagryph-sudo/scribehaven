/* Small drawings for pages that are still empty. They take their colors from the theme. */
import { html } from "lit-html";
import { unsafeHTML } from "lit-html/directives/unsafe-html.js";
const A = 'fill="var(--accent)"', T = 'fill="var(--accent)" opacity=".18"', P = 'fill="var(--paper)"', L = 'fill="none"';
const spark = (x, y, r = 6) => `<path ${A} stroke="none" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`;
const blob = `<ellipse cx="100" cy="66" rx="82" ry="46" ${T} stroke="none"/>`;
const card = (x, y, a, inner) => `<g transform="rotate(${a} ${x + 24} ${y + 30})"><rect x="${x}" y="${y}" width="48" height="60" rx="6" ${P}/>${inner}</g>`;
const head = (x, y) => `<circle cx="${x + 24}" cy="${y + 21}" r="9" ${A} stroke="none"/><path ${A} stroke="none" d="M${x + 9} ${y + 48}q2 -14 15 -14t15 14Z"/>`;
const D = {
  book: `${blob}<path ${P} d="M100 34Q76 20 40 26V96Q76 90 100 104Q124 90 160 96V26Q124 20 100 34Z"/><path ${L} d="M100 34V104M52 42q18 -2 34 4M52 54q18 -2 34 4M52 66q18 -2 34 4M114 46q16 -6 34 -4M114 58q16 -6 34 -4"/><path ${A} d="M166 14Q146 26 134 66L128 84L142 72Q168 48 166 14Z"/><path ${L} stroke="var(--paper)" d="M160 24Q148 44 134 74"/>${spark(30, 22)}${spark(178, 88, 5)}`,
  people: `${blob}${card(36, 38, -9, head(36, 38))}${card(116, 38, 9, head(116, 38))}${card(76, 26, 0, head(76, 26))}${spark(28, 26)}${spark(176, 30, 7)}`,
  tree: `${blob}<path ${L} d="M66 36H134M100 36V66M56 84V66H144V84"/><circle cx="56" cy="36" r="15" ${P}/><circle cx="144" cy="36" r="15" ${P}/><circle cx="56" cy="96" r="13" ${P}/><circle cx="100" cy="96" r="13" ${P}/><circle cx="144" cy="96" r="13" ${P}/><path d="M100 66V84"/><path ${A} stroke="none" d="M100 45q-14 -9 -8 -16q5 -4 8 2q3 -6 8 -2q6 7 -8 16Z"/><circle cx="56" cy="36" r="6" ${A} stroke="none"/><circle cx="144" cy="36" r="6" ${A} stroke="none"/><circle cx="56" cy="96" r="5" ${A} stroke="none"/><circle cx="100" cy="96" r="5" ${A} stroke="none"/><circle cx="144" cy="96" r="5" ${A} stroke="none"/>`,
  timeline: `${blob}<path ${L} d="M22 84Q60 20 100 66T178 40"/><circle cx="44" cy="55" r="9" ${P}/><circle cx="100" cy="66" r="9" ${A}/><circle cx="150" cy="66" r="9" ${P}/><path ${P} d="M34 14H72V34H50L44 40V34H34ZM86 92H130V112H104L98 86V92ZM140 26H176V46H156L150 52V46H140Z"/><path ${L} d="M41 24H64M96 102H121M147 36H168"/>${spark(20, 40, 5)}`,
  music: `${blob}<circle cx="82" cy="64" r="42" ${P}/><circle cx="82" cy="64" r="30" ${L} opacity=".5"/><circle cx="82" cy="64" r="22" ${L} opacity=".5"/><circle cx="82" cy="64" r="13" ${A}/><circle cx="82" cy="64" r="2.5" ${P} stroke="none"/><path ${L} d="M150 20V60L118 82"/><circle cx="150" cy="18" r="6" ${A}/><path ${A} stroke="none" d="M168 74v26a8 6 0 1 1 -4 -5V74l18 -5v25a8 6 0 1 1 -4 -5V74Z"/>${spark(28, 24)}`,
  screen: `${blob}<rect x="42" y="22" width="116" height="72" rx="8" ${P}/><path ${A} d="M90 42L118 58L90 74Z"/><path ${L} d="M76 108H124M100 94V108"/>${spark(28, 36)}${spark(176, 84, 5)}`,
  talk: `${blob}<path ${P} d="M40 26H124V72H72L58 86V72H40Z"/><path ${L} d="M54 42H110M54 54H94"/><path ${A} d="M108 62H162V98H150V110L138 98H108Z"/><path ${L} stroke="var(--paper)" d="M120 76H150M120 85H140"/>`,
};
const made = Object.fromEntries(Object.entries(D).map(([k, s]) => [k, `<svg class="drawing" viewBox="0 0 200 124" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${s}</svg>`]));
export const drawing = (k) => (made[k] ? html`${unsafeHTML(made[k])}` : "");
