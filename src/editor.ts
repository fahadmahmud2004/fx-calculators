// The input line: tokens and templates with a cursor that can sit inside any box.
import { SLOTS, type Item, type Row, type Tpl, type TplKind } from './eval';
import { CONSTS, CONVS } from './data';
import { look, rt } from './format';
export { look };

const MS_STAT: Record<string, string> = { σx: 'xσn', sx: 'xσn-1', σy: 'yσn', sy: 'yσn-1', a: 'A', b: 'B', c: 'C' };
/** The power −1; the 100MS has one sign for it, in one box of dots. */
const inv = () => (look.ms ? '<sup class="iv">−1</sup>' : look.caps ? '<sup>ᵢ</sup>' : '<sup>−1</sup>');
/** What a token looks like on the display. */
export function tokenHtml(t: string): string {
  if (look.cw) {
    if (t === 'k:c0') return 'c';
    if (t === 'ʳ') return 'r';
    if (t === '(−)') return '‐';
    if (/^s:[^x̂ŷx̄ȳ]*$/.test(t) || /^s:(Σ|σ|s|min|max)/.test(t)) return t.slice(2);
  }
  if (t === 'det(' && !look.ms && !look.caps) return 'Det(';
  if (t.startsWith('k:')) return `<b class="k">${CONSTS.find((c) => c.id === t.slice(2))?.html ?? '?'}</b>`;
  if (t.startsWith('cv:')) {
    const c = CONVS[Number(t.slice(3))];
    return `<span class="cv">${c.from}▸${c.to}</span>`;
  }
  if (t.startsWith('u:')) return `<b class="k">${t.slice(2)}</b>`;
  if (t.startsWith('s:')) {
    const n = t.slice(2);
    if (look.caps && !look.ms) {
      const own = { 'x̂': '\ue001', 'ŷ': '\ue002', 'x̄': '\ue003', 'ȳ': '\ue004', 'x̂1': '\ue001<sub>1</sub>', 'x̂2': '\ue001<sub>2</sub>' }[n];
      return own ?? (/^[abc]$/.test(n) ? n.toUpperCase() : (STAT_HTML[n] ?? n).replace(/[²³⁴]/g, (d) => `<sup>${'²³⁴'.indexOf(d) + 2}</sup>`));
    }
    return `<span class="st">${(look.ms && (look.old ? MS_STAT[n] : /^[abc]$/.test(n) ? n.toUpperCase() : /^[σs][xy]$/.test(n) ? n : '')) || (STAT_HTML[n] ?? n)}</span>`;
  }
  if (t === '×₁₀') return look.caps && !look.ms ? '×⏨' : look.ms ? '<span class="ee">E</span>' : '<span class="x10">×10</span>';
  if (t === 'nPr') return '<b>P</b>';
  if (t === 'nCr') return '<b>C</b>';
  if (t === '²' || t === '³') return `<sup>${t === '²' ? 2 : 3}</sup>`;
  if (t === '⁻¹') return inv();
  if (/⁻¹/.test(t)) return t.replace('⁻¹', inv());
  if (t === 'ᵒ' || t === 'ʳ' || t === 'ᵍ') return `<sup>${{ 'ᵒ': '°', 'ʳ': 'r', 'ᵍ': 'g' }[t]}</sup>`;
  if (look.caps && /^[XY]$/.test(t)) return t;
  if (/^(X|x|Y|Z|i|e|π)$/.test(t)) return t === 'π' ? 'π' : `<i class="v">${t === 'X' ? 'x' : t === 'Y' ? 'y' : t === 'Z' ? 'z' : t}</i>`;
  if (/^[A-FM]$/.test(t)) return `<span class="v">${t}</span>`;
  if (t === 'ˣ√') return '<sup>x</sup>√';
  if (t === 'ˣ√(') return look.cw ? '<b class="xr">x</b>√(' : '<sup>x</sup>√(';
  if (t === '(−)') return '−';
  return t.length > 1 && t.endsWith(' ') ? `${t.trim().replace('⁻¹', inv())}<i class="sp"></i>` : t;
}
export const STAT_HTML: Record<string, string> = {
  x̄: '<span class="ov">x</span>', ȳ: '<span class="ov">y</span>', 'x̂': '<span class="ht">x</span>', 'ŷ': '<span class="ht">y</span>',
  'x̂1': '<span class="ht">x</span><sub>1</sub>', 'x̂2': '<span class="ht">x</span><sub>2</sub>',
  'σ²x': 'σ²<sub>x</sub>', σx: 'σ<sub>x</sub>', 's²x': 's²<sub>x</sub>', sx: 's<sub>x</sub>', 'σ²y': 'σ²<sub>y</sub>', σy: 'σ<sub>y</sub>', 's²y': 's²<sub>y</sub>', sy: 's<sub>y</sub>',
};

const box = '<span class="bx"></span>';
interface Caret { path: [number, number][]; pos: number }

export function rowHtml(row: Row, caret?: Caret, depth = 0, ph = true): string {
  const here = caret && caret.path.length === depth ? caret.pos : -1;
  const cur = '<span class="cur" data-cur></span>';
  if (!row.length) return here === 0 ? (depth ? `<span class="bx on">${cur}</span>` : cur) : ph && depth ? box : '';
  let out = '';
  row.forEach((it, i) => {
    if (i === here) out += cur;
    if (typeof it === 'string') out += tokenHtml(it);
    else {
      const inside = caret && caret.path[depth]?.[0] === i ? caret.path[depth][1] : -1;
      const s = it.s.map((r, j) => rowHtml(r, j === inside ? caret : undefined, depth + 1));
      out += tplHtml(it.k, s);
    }
  });
  return here === row.length ? out + cur : out;
}
function tplHtml(k: TplKind, s: string[]): string {
  switch (k) {
    case 'frac': return `<span class="fr"><span>${s[0]}</span><span>${s[1]}</span></span>`;
    case 'mixed': return `${s[0]}<span class="fr"><span>${s[1]}</span><span>${s[2]}</span></span>`;
    case 'sqrt': return rt(s[0]);
    case 'root': return rt(s[1], s[0]);
    case 'pow': return `<sup class="pw">${s[0]}</sup>`;
    case 'logb': return `log<sub class="lb">${s[0]}</sub>(${s[1]})`;
    case 'abs': return `<span class="ab">${s[0]}</span>`;
    case 'int': return `<span class="lim it"><span>${s[2]}</span><span class="big ig">${look.caps ? '⌠' : '∫'}</span><span>${s[1]}</span></span>${s[0]}${look.cw ? 'd<i class="v">x</i>' : '<i class="v">dx</i>'}`;
    case 'diff': return `<span class="fr sm"><span>d</span><span>d<i class="v">x</i></span></span>(${s[0]})<span class="at">${tokenHtml('X')}=${s[1]}</span>`;
    default: return `<span class="lim"><span>${s[2]}</span><span class="big">${k === 'sum' ? 'Σ' : 'Π'}</span><span>${tokenHtml('X')}=${s[1]}</span></span>(${s[0]})`;
  }
}

/** Which box lies above or below another in each template. */
const VERT: Partial<Record<TplKind, [upper: number, lower: number][]>> = {
  frac: [[0, 1]], mixed: [[1, 2]], int: [[2, 1], [0, 1], [2, 0]], sum: [[2, 1], [0, 1], [2, 0]], prod: [[2, 1], [0, 1], [2, 0]], diff: [[0, 1]], root: [[0, 1]], logb: [[1, 0]],
};
const clone = (r: Row): Row => r.map((x) => (typeof x === 'string' ? x : { k: x.k, s: x.s.map(clone) }));
const isDigit = (x: Item | undefined) => typeof x === 'string' && /^[\d.]$/.test(x);
const isPost = (x: Item | undefined) => (typeof x === 'string' ? /^(²|³|⁻¹|!|%|°)$/.test(x) : x?.k === 'pow');

export class Editor {
  row: Row = [];
  c: Caret = { path: [], pos: 0 };
  /** math: two-dimensional boxes; otherwise everything on one line */
  math = true;
  wrap = false;
  over = false;
  /** the 100MS writes over what is there until INS is pressed; the others the other way round */
  private get typesOver() {
    return !this.math && this.over !== look.ms;
  }
  private undoStack: { row: Row; c: Caret }[] = [];

  constructor(math = true, row: Row = []) {
    this.math = math;
    this.set(row);
  }
  set(row: Row, atEnd = true) {
    this.row = clone(row);
    this.c = { path: [], pos: atEnd ? row.length : 0 };
    if (look.ms) this.over = false;
  }
  get empty() {
    return !this.row.length;
  }
  copy(): Row {
    return clone(this.row);
  }
  at(path = this.c.path): Row {
    let r = this.row;
    for (const [i, s] of path) r = (r[i] as Tpl).s[s];
    return r;
  }
  private mark() {
    this.undoStack.push({ row: clone(this.row), c: { path: this.c.path.map((p) => [...p] as [number, number]), pos: this.c.pos } });
    if (this.undoStack.length > 40) this.undoStack.shift();
  }
  undo() {
    const u = this.undoStack.pop();
    if (u) (this.row = u.row), (this.c = u.c);
  }
  insert(...items: Item[]) {
    this.mark();
    const r = this.at();
    r.splice(this.c.pos, this.typesOver ? items.length : 0, ...items);
    this.c.pos += items.length;
  }
  /** Start of the operand just left of the cursor, for the fraction and power keys. */
  private operand(): number {
    const r = this.at();
    let i = this.c.pos;
    while (i > 0 && isPost(r[i - 1])) i--;
    if (i === 0) return this.c.pos;
    const x = r[i - 1];
    if (isDigit(x)) while (i > 0 && isDigit(r[i - 1])) i--;
    else if (x === ')') {
      let d = 0;
      do {
        i--;
        const y = r[i];
        if (y === ')') d++;
        else if (typeof y === 'string' && y.endsWith('(')) d--;
      } while (i > 0 && d > 0);
    } else if (typeof x !== 'string' || /^([A-FMXYZxeiπ]|Ans|PreAns|k:.*)$/.test(x)) i--;
    else return this.c.pos;
    return i;
  }
  tpl(k: TplKind, fill: Row[] = []) {
    this.mark();
    if (!this.math) return this.linear(k, fill);
    const r = this.at(), t: Tpl = { k, s: Array.from({ length: SLOTS[k] }, (_, i) => fill[i] ?? []) };
    let start = this.c.pos, slot = t.s.findIndex((s) => !s.length);
    if (this.wrap && r[start] !== undefined && k !== 'pow') {
      const into = k === 'root' || k === 'logb' ? 1 : k === 'mixed' ? 1 : 0;
      let n = 1;
      if (isDigit(r[start])) while (isDigit(r[start + n])) n++;
      t.s[into] = r.splice(start, n);
      slot = into;
      this.wrap = false;
    } else if (k === 'frac') {
      start = this.operand();
      if (start < this.c.pos) (t.s[0] = r.splice(start, this.c.pos - start)), (slot = 1);
    }
    r.splice(start, 0, t);
    if (slot < 0) this.c.pos = start + 1;
    else this.c = { path: [...this.c.path, [start, slot]], pos: this.wrap ? t.s[slot].length : 0 };
  }
  private linear(k: TplKind, fill: Row[]) {
    const r = this.at();
    const put = (...x: Item[]) => {
      r.splice(this.c.pos, 0, ...x);
      this.c.pos += x.length;
    };
    const body = fill.flat();
    if (k === 'frac' || k === 'mixed') put('⌟');
    else if (k === 'pow') put('^(', ...body, ...(body.length ? [')'] : []));
    else put({ sqrt: '√(', root: 'root(', logb: 'log(', int: '∫(', diff: 'd/dx(', sum: 'Σ(', prod: 'Π(', abs: 'Abs(' }[k]);
  }
  right(): boolean {
    const r = this.at(), x = r[this.c.pos];
    if (x !== undefined) {
      if (typeof x === 'string') this.c.pos++;
      else this.c = { path: [...this.c.path, [this.c.pos, 0]], pos: 0 };
      return true;
    }
    if (!this.c.path.length) return false;
    const path = this.c.path.slice(), [i, s] = path.pop()!;
    const t = this.at(path)[i] as Tpl;
    if (look.cw && t.k === 'frac') return (this.c = { path, pos: i + 1 }), true;
    this.c = s + 1 < t.s.length ? { path: [...path, [i, s + 1]], pos: 0 } : { path, pos: i + 1 };
    return true;
  }
  left(): boolean {
    if (this.c.pos > 0) {
      const x = this.at()[this.c.pos - 1];
      if (typeof x === 'string') this.c.pos--;
      else {
        const s = x.s.length - 1;
        this.c = { path: [...this.c.path, [this.c.pos - 1, s]], pos: x.s[s].length };
      }
      return true;
    }
    if (!this.c.path.length) return false;
    const path = this.c.path.slice(), [i, s] = path.pop()!;
    const t = this.at(path)[i] as Tpl;
    if (look.cw && t.k === 'frac') return (this.c = { path, pos: i }), true;
    this.c = s > 0 ? { path: [...path, [i, s - 1]], pos: t.s[s - 1].length } : { path, pos: i };
    return true;
  }
  /** Leaves the template the cursor is in, forwards or backwards. */
  out(on: boolean) {
    const path = this.c.path.slice(), last = path.pop();
    if (last) this.c = { path, pos: last[0] + (on ? 1 : 0) };
    else on ? this.end() : this.home();
  }
  vertical(dir: 'up' | 'down'): boolean {
    for (let d = this.c.path.length - 1; d >= 0; d--) {
      const path = this.c.path.slice(0, d), [i, s] = this.c.path[d];
      const t = this.at(path)[i] as Tpl;
      const hop = (VERT[t.k] ?? []).find(([a, b]) => (dir === 'up' ? b : a) === s);
      if (hop) {
        const to = dir === 'up' ? hop[0] : hop[1];
        this.c = { path: [...path, [i, to]], pos: Math.min(this.c.pos, t.s[to].length) };
        return true;
      }
    }
    return false;
  }
  home() {
    this.c = { path: [], pos: 0 };
  }
  end() {
    this.c = { path: [], pos: this.row.length };
  }
  del() {
    const r = this.at();
    // the 100MS takes away what the cursor stands under
    if (look.ms && r[this.c.pos] !== undefined) return this.mark(), void r.splice(this.c.pos, 1);
    if (this.c.pos > 0) {
      const x = r[this.c.pos - 1];
      if (typeof x !== 'string' && x.s.some((s) => s.length)) return void this.left();
      this.mark();
      r.splice(--this.c.pos, 1);
      return;
    }
    if (!this.c.path.length) {
      if (r.length) this.mark(), r.shift();
      return;
    }
    // at the start of a box: the template goes, what was typed stays
    this.mark();
    const path = this.c.path.slice(), [i, s] = path.pop()!;
    const outer = this.at(path), t = outer[i] as Tpl;
    outer.splice(i, 1, ...t.s.flat());
    this.c = { path, pos: i + t.s.slice(0, s).reduce((n, q) => n + q.length, 0) };
  }
  html(cursor = true): string {
    const h = rowHtml(this.row, cursor ? this.c : undefined);
    return this.wrap || this.over ? h.replace('class="cur"', `class="cur ${look.ms ? 'in' : this.over ? 'ow' : 'wr'}"`) : h;
  }
}
