/* What is different between two texts, word by word: a list of [0 stays | -1 goes | 1 comes, text]. */
const cut = (s) => s.match(/\n|[^\S\n]+|[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu) || [];
const memo = new Map();
export const diff = (a, b) => {
  const key = a + "\u0000" + b; if (memo.has(key)) return memo.get(key);
  const x = cut(a), y = cut(b); let i = 0, j = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; while (j < x.length - i && j < y.length - i && x.at(-1 - j) === y.at(-1 - j)) j++;
  const p = x.slice(i, x.length - j), q = y.slice(i, y.length - j), w = q.length + 1, t = new Uint16Array((p.length + 1) * w);
  for (let m = p.length - 1; m >= 0; m--) for (let n = q.length - 1; n >= 0; n--) t[m * w + n] = p[m] === q[n] ? t[(m + 1) * w + n + 1] + 1 : Math.max(t[(m + 1) * w + n], t[m * w + n + 1]);
  const l = x.slice(0, i).map((s) => [0, s]); let m = 0, n = 0;
  while (m < p.length || n < q.length) if (m < p.length && n < q.length && p[m] === q[n]) { l.push([0, p[m]]); m++; n++; } else if (n >= q.length || (m < p.length && t[(m + 1) * w + n] >= t[m * w + n + 1])) l.push([-1, p[m++]]); else l.push([1, q[n++]]);
  x.slice(x.length - j).forEach((s) => l.push([0, s]));
  /* whole changes read better than single words with only a space between them */
  const out = []; let gone = "", come = ""; const flush = () => { if (gone) out.push([-1, gone]); if (come) out.push([1, come]); gone = come = ""; };
  l.forEach(([k, s], z) => { if (k < 0) gone += s; else if (k > 0) come += s; else if ((gone || come) && /^[^\S\n]+$/.test(s) && l[z + 1]?.[0]) { gone += s; come += s; } else { flush(); if (out.at(-1)?.[0] === 0) out.at(-1)[1] += s; else out.push([0, s]); } }); flush();
  if (memo.size > 300) memo.clear(); memo.set(key, out); return out;
};
