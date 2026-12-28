// The tables of the fx-991ES PLUS, dot by dot on its 96 x 31 display. The places are those of the pictures in CASIO's guide.
import { at, fill } from './cwdraw';
import type { GridOpts } from './screens';

interface Grid { r: number; c: number; o: GridOpts; top: number; side: number }
/** Puts the right edge at x instead. */
const end = (x: number, y: number, html: string, cls = '') => `<span class="p r ${cls}" style="--x:${96 - x};--y:${y}">${html}</span>`;

/** Data, number tables, coefficients, matrices and vectors: three rows and three columns at a time, and the chosen cell in full underneath. */
export function drawEs(g: Grid, foot: string, typing: boolean): string {
  const o = g.o, rows = o.rows(), cols = o.head.length, all = o.max ? Math.min(o.max, Math.max(rows + 1, 3)) : rows, table = o.kind === 'table';
  const top = (g.top = Math.max(0, Math.min(Math.max(0, all - 3), Math.max(g.r - 2, Math.min(g.top, g.r)))));
  const side = (g.side = Math.max(0, Math.min(Math.max(0, cols - 3), Math.max(g.c - 2, Math.min(g.side, g.c)))));
  const wide = Math.min(3, cols), high = Math.min(3, all - top);
  let h = o.title ? at(1, 0, o.title, 't') : '';
  for (let k = 0; k < wide; k++) {
    const head = o.head[side + k], n = head.replace(/<[^>]*>/g, '').length;
    if (head) h += at((n > 1 ? 16 : 20) + 28 * k, 0, head, 't');
    for (let j = 0; j < high; j++) {
      const r = top + j, c = side + k, on = r === g.r && c === g.c;
      h += `<b class="c${on ? ' on' : ''}" style="--x:${11 + 28 * k};--y:${5 + 6 * j};--w:25;--h:7;--e:1" data-i="${r}.${c}">${r < rows ? o.get(r, c) : ''}</b>`;
    }
  }
  // a data table is ruled, everything else stands in brackets that stay open on the side where there is more
  if (table) for (let k = 0; k <= wide; k++) k * 28 + 9 < 96 && (h += fill(9 + 28 * k, 0, 1, 24));
  else {
    const x = 9 + 28 * wide, len = 6 * high;
    h += fill(9, 5, 1, len) + fill(x, 5, 1, len);
    if (!side) h += fill(9, 5, 2, 1) + fill(9, 4 + len, 2, 1);
    if (side + wide >= cols) h += fill(x - 1, 5, 2, 1) + fill(x - 1, 4 + len, 2, 1);
  }
  if (table || o.kind === 'eq') for (let j = 0; j < high; j++) h += end(8, 6 + 6 * j, String(top + j + 1), 't');
  return h + (foot && (typing || o.left ? at(1, 25, foot, 's long') : end(96, 25, foot, 's')));
}
