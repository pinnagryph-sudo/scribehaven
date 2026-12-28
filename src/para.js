/* Space around paragraphs, for a whole story and for single paragraphs. Points are used for the space, and line spacing counts like in Docs and Word, where single is 1. */
const num = (v, lo, hi) => (v === null || v === undefined || v === "" || !Number.isFinite(+v) ? null : Math.min(hi, Math.max(lo, +v)));
export const LIMIT = { before: [0, 200], after: [0, 200], lh: [0.8, 5], first: [0, 10], left: [0, 8] };
export const fit = (k, v) => num(v, ...LIMIT[k]);
/* on the screen a single line is 1.25 times the size of the letters */
export const LINE = 1.25;
export const LINES = [["1", "Single"], ["1.15", "1.15"], ["1.5", "1.5"], ["2", "Double"]];
export const FIRST = [["0", "Not moved in"], ["1.5", "Moved in"], ["3", "Moved in twice as far"]];
/* double lines are left alone: there a gap stays what it is, as in Docs. 10 points look like a lot under Docs' letters (12 points, lines at 1.15) and like little under larger ones with more air between the lines. This makes the same number look the same here */
export const roomy = (l) => +(Math.max(1, l.size / 16) * Math.min(1.183, Math.max(1, l.line / (1.15 * LINE)))).toFixed(3);
/* what a paragraph of this story looks like when it has no settings of its own */
export const storyPara = (p) => { const spaced = p.style === "spaced", size = +p.size || 18; return { first: fit("first", p.first) ?? (spaced ? 0 : 1.5), before: fit("before", p.before) ?? 0, after: fit("after", p.after) ?? (spaced ? 10 : 0), own: [p.first, p.before, p.after].some((v) => v !== null && v !== undefined) }; };
/* the settings of one paragraph, null where it follows the story */
export const own = (n) => Object.fromEntries(Object.keys(LIMIT).map((k) => [k, fit(k, n?.attrs?.[k])]));
const RULE = { before: (v) => `margin-top:0;padding-top:calc(${v}pt * var(--z,1))`, after: (v) => `margin-bottom:calc(${v}pt * var(--z,1))`, lh: (v) => `line-height:${+(v * LINE).toFixed(3)}`, first: (v) => `text-indent:${v}em`, left: (v) => (v ? `margin-left:${v * 2}em` : "") };
export const css1 = (k, v) => { const x = fit(k, v); return x === null ? "" : RULE[k](x); };
/* e-readers don't know calc everywhere, so files get plain numbers */
export const cssOf = (n, by = 1) => { const o = own(n); return Object.keys(o).filter((k) => o[k] !== null).map((k) => css1(k, o[k]).replace(/calc\(([\d.]+)pt \* var\(--z,1\)\)/g, (_, v) => `${+(v * by).toFixed(1)}pt`)).filter(Boolean).join(";"); };
/* for the page on the screen */
export const pageVars = (l, zoom) => `--z:${zoom * roomy(l)};--before:${l.before * zoom * roomy(l)}pt;--after:${l.after * zoom * roomy(l)}pt;--first:${l.first}em`;
