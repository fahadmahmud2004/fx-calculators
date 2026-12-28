// Drawing on the ClassWiz displays, dot by dot. The fx-991CW's is 196 dots wide and 75 high; the fx-991EX's 192 by 72 stand in the same glass with two dots free at each side.
import { look } from './format';
import type { GridOpts } from './screens';


/** Something at a place: x and y are dots. `end` puts its right edge at x instead. */
export const at = (x: number, y: number, html: string, cls = '', more = '') => `<span class="p ${cls}" style="--x:${x};--y:${y}"${more}>${html}</span>`;
export const end = (x: number, y: number, html: string, cls = '', more = '') => `<span class="p r ${cls}" style="--x:${196 - x};--y:${y}"${more}>${html}</span>`;
/** a filled block */
export const fill = (x: number, y: number, w: number, h: number, cls = '') => `<i class="f ${cls}" style="--x:${x};--y:${y};--w:${w};--h:${h}"></i>`;
/** The bar at the right edge: which part of a list is on the display. */
export const track = (from: number, size: number, y = 10, h = 62.5) => fill(192, y + h * from, 2, h * size);
/** One line of a menu, its place on the display counted from 0. */
export const line = (k: number, html: string, o: { on?: boolean; sub?: boolean; i?: number; bar?: boolean } = {}) =>
  `<span class="cr${o.on ? ' on' : ''}${o.sub ? ' su' : ''}${o.bar ? ' sbd' : ''}" style="--y:${10 + 16 * k}"${o.i === undefined ? '' : ` data-i="${o.i}"`}>${html}</span>`;

const text = (h: string) => h.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ');
interface Grid { r: number; c: number; o: GridOpts; top: number; side: number }
/** The tables: data, number tables, matrices, coefficients and the spreadsheet. `foot` is the line in big letters under them. */
export function drawGrid(g: Grid, foot: string, typing: boolean): string {
  const left = typing || g.o.left;
  if (look.cw) return grid(g) + (foot && (left ? at(3, 58, foot, 'long') : end(196, 58, foot)));
  return `<div class="shf" style="--dx:${g.o.kind === 'eq' || g.o.kind === 'ratio' ? 2 : 0}">${grid(g)}</div>` + (foot && (left ? at(3, 58, foot, 'long') : end(194, 58, foot)));
}
function grid(g: Grid): string {
  const o = g.o, rows = o.rows(), cols = o.head.length;
  const get = (r: number, c: number) => (r < rows ? o.get(r, c) : '');
  const tap = (r: number, c: number) => ` data-i="${r}.${c}"`;
  // a number and its cell; the chosen one is dark
  const cell = (r: number, c: number, x0: number, x1: number, y: number, small = '', pad = 2) => {
    const on = r === g.r && c === g.c;
    return `<b class="c ${small}${on ? ' on' : ''}" style="--x:${x0};--y:${y - 1};--w:${x1 - x0};--h:${small ? 11 : 9};--e:${pad}"${tap(r, c)}>${get(r, c)}</b>`;
  };
  if (o.kind === 'mat') {
    let h = at(3, 11, o.title ?? '', 't') + fill(19, 20, 4, 1) + fill(19, 20, 2, 10 * rows - 2) + fill(19, 10 * rows + 16, 4, 2) + fill(19, 20, 4, 2);
    const x = 20 + 42 * cols;
    h += fill(x, 20, 4, 2) + fill(x + 2, 20, 2, 10 * rows - 2) + fill(x, 10 * rows + 16, 4, 2);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) h += cell(r, c, 24 + 42 * c, 60 + 42 * c, 20 + 10 * r);
    return h;
  }
  if (o.kind === 'ratio') {
    const place = o.head[2] === 'D' ? [[11, 47], [53, 89], [148, 184]] : [[11, 47], [53, 89], [111, 147]];
    return place.map(([a, b], c) => cell(0, c, a, b, 30, 's') + fill(a, 41, b - a, 1)).join('') + at(48, 30, ':', 's') + at(95, 30, '=', 's') + (o.head[2] === 'D' ? at(136, 30, 'X:', 's') : at(149, 30, ':X', 's'));
  }
  if (o.kind === 'eq') {
    const many = rows > 1, wrap = !many && look.ex, y0 = many ? 12 : 24, off = wrap ? 0 : (g.side = Math.max(0, Math.min(cols - 3, Math.max(g.c - 2, Math.min(g.side, g.c)))));
    let h = o.title ? at(wrap ? 1 : 3, wrap ? 11 : 10, o.title, 's') : '';
    if (many && !off) h += `<svg class="p brace" style="--x:5;--y:11;--h:${12 * rows - 2}" viewBox="0 0 5 34" preserveAspectRatio="none"><path d="M4.500 .5Q2.500 .5 2.500 3V14Q2.500 17 .5 17Q2.500 17 2.500 20V31Q2.500 33.500 4.500 33.500"/></svg>`;
    for (let r = 0; r < rows; r++)
      for (let c = off; c < Math.min(cols, wrap ? cols : off + 3); c++) {
        // the sign of every term but the first stands before it, in a place of its own
        const k = (c - off) % 3, x = [11, 66, 127][k], to = [52, 114, 176][k], y = y0 + 12 * (wrap ? Math.floor(c / 3) : r), sg = c > 0 && !(many && c === cols - 1);
        const v = get(r, c), on = r === g.r && c === g.c;
        h += `<b class="c s${on ? ' on' : ''}" style="--x:${sg && !on ? to - 42 : x};--y:${y - 1};--w:${to - (sg && !on ? to - 42 : x)};--h:11;--e:0"${tap(r, c)}>${sg ? v.replace(/^[‐−-]/, '') : v}</b>`;
        if (sg) h += at(x + 1, y, /^[‐−-]/.test(v) ? '−' : '+', 's' + (on ? ' v' : ''));
        if (wrap && c === cols - 1) h += o.after?.(r, c) ? at(66, y, o.after(r, c).slice(0, -1), 's') + at(78, y, '0', 's') : '';
        else if (o.after?.(r, c)) h += at(to + 1, y, many && k === 2 ? o.after(r, c).replace('=', '') : o.after(r, c), 's');
      }
    return h;
  }
  const sheet = o.kind === 'sheet', room = o.title && !o.side ? 3 : 4, max = o.max ?? rows, all = Math.max(rows, o.max ? Math.min(max, rows + 1) : rows, sheet ? 45 : room);
  g.top = Math.max(0, Math.min(all - room, Math.max(g.r - room + 1, Math.min(g.top, g.r))));
  const w = o.widths ?? o.head.map(() => 42), x0 = o.label === null ? -1 : 21;
  g.side = Math.max(0, Math.min(Math.max(0, cols - 4), Math.max(g.c - 3, Math.min(g.side, g.c))));
  const xs = w.reduce<number[]>((a, b) => [...a, a[a.length - 1] + b], [x0]);
  let h = '';
  if (sheet) {
    h += look.cw ? fill(2, 9, 192, 9, 'dk') + fill(2, 9, 19, 49, 'dk') + fill(22, 9, 1, 1) : fill(21, 9, 173, 9, 'dk') + fill(2, 18, 19, 40, 'dk');
    for (let c = g.side; c < g.side + 4; c++) {
      const x = 21 + 42 * (c - g.side);
      if (c === g.c) h += fill(x + 1, 9, 41, 9);
      h += at(x + 19, 10, o.head[c], 't v') + fill(x + 42, 9, 1, 49);
    }
    for (let k = 0; k < 4; k++) {
      const r = g.top + k, y = 20 + 10 * k;
      if (r === g.r) h += fill(2, y - 1, 19, 9);
      h += end(20, y, String(r + 1), 't v') + fill(2, y + 8, 188, 1);
      for (let c = g.side; c < g.side + 4; c++) h += cell(r, c, 22 + 42 * (c - g.side), 63 + 42 * (c - g.side), y);
    }
    return h;
  }
  if (o.label !== null) h += fill(21, 10, 1, 48);
  o.head.forEach((t, c) => (h += fill(xs[c + 1], 10, 1, 48) + `<span class="p t mid" style="--x:${xs[c]};--y:11;--w:${w[c]}">${t}</span>`));
  for (let k = 0; k < 4; k++) {
    const r = g.top + k, y = 20 + 10 * k;
    if (r >= all) break;
    if (o.label !== null && (r < rows || !o.side || r === rows || !rows)) h += end(20, y, String(r + 1), 't');
    for (let c = 0; c < cols; c++) h += cell(r, c, xs[c] + 3, xs[c + 1] - 3, y, '', 1);
  }
  return h + (o.side ?? '');
}
/** At most six places, as the cells of a table have room for. */
export function tight(full: string, v: number, max = 6): string {
  const n = (s: string) => text(s).length;
  if (n(full) <= max) return full;
  const sign = v < 0 ? '−' : '', a = Math.abs(v), room = max - sign.length;
  if (a >= 1e-3 && a < 10 ** room) {
    const whole = Math.floor(a) === 0 ? 1 : String(Math.floor(a)).length;
    const cut = Math.max(0, room - whole - 1), s = (Math.trunc(a * 10 ** cut + 1e-9) / 10 ** cut).toFixed(cut);
    return sign + (cut ? s.replace(/\.?0+$/, '') : s);
  }
  const [, e] = a.toExponential().split('e'), left = room - 1 - e.replace('+', '').length, m = a / 10 ** Number(e);
  return `${sign}${left >= 3 ? (Math.trunc(m * 10 ** (left - 2)) / 10 ** (left - 2)).toFixed(left - 2) : Math.floor(m)}ᴇ${e.replace('+', '').replace('-', '−')}`;
}
/** The six small lines of a list of results, with their page marked at the right. */
export function drawList(lines: [string, string][], from: number, title = ''): string {
  if (title) return at(39, 10, title, 's') + lines.map(([l, v], k) => at(69, 20 + 10 * k, `${l}=${v}`, 's')).join('');
  let y = 8, h = '';
  for (const [l, v] of lines.slice(from, from + 6)) (h += at(39, y, l, 's') + at(81, y, '=' + v, 's')), (y += 10);
  const pages = Math.ceil(lines.length / 6);
  return h + (pages > 1 ? track(from / 6 / pages, 1 / pages, 8, 65) : '');
}
export const WARN = '<svg class="p" style="--x:86;--y:29;width:calc(24*var(--px));height:calc(20*var(--px))" viewBox="0 0 24 20"><path d="M12 1 22.500 18.500H1.500z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 1 22.500 18.500H1.500z" fill="currentColor" opacity=".28"/><path d="M12 6.500V12.500M12 14.500V16.500" stroke="currentColor" stroke-width="1.800"/></svg>';
