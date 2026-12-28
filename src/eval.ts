// The typed expression (a row of tokens and two-dimensional templates) is parsed
// into a small tree and evaluated. Precedence follows the fx manuals: 2π binds
// tighter than ÷, and −2² is −4.
import {
  add, asRat, atan2, atrig, cabs, cadd, CalcError, carg, cdiv, cmul, cneg, comb, conj, convertAngle, cpow, csqrt, csub, cx, div, fact, fast,
  isInt, literal, mathErr, mul, neg, num, ONE, perm, PI, polar, rat, real, root, simplest, snap, sqrt, sub, trig, ZERO,
  type Angle, type C, type ErrKind, type R,
} from './num';
import { constValue, CONVS } from './data';

export type TplKind = 'frac' | 'mixed' | 'sqrt' | 'root' | 'pow' | 'logb' | 'int' | 'diff' | 'sum' | 'prod' | 'abs';
export interface Tpl { k: TplKind; s: Row[] }
export type Item = string | Tpl;
export type Row = Item[];
export const SLOTS: Record<TplKind, number> = { frac: 2, mixed: 3, sqrt: 1, root: 2, pow: 1, logb: 2, int: 3, diff: 2, sum: 3, prod: 3, abs: 1 };

export interface M { t: 'm'; r: number; c: number; a: R[]; vec?: boolean }
export interface Pair { t: 'p'; a: R; b: R; names: [string, string] }
export type V = C | M | Pair;

export type Node =
  | { t: 'lit'; v: V }
  | { t: 'var' | 'mat' | 'stat' | 'cell'; n: string }
  | { t: 'un' | 'post'; op: string; a: Node }
  | { t: 'bin'; op: string; a: Node; b: Node }
  | { t: 'fn'; n: string; a: Node[] }
  | { t: 'range'; a: string; b: string }
  | { t: 'set'; n: string; a: Node };

export interface Env {
  /** the functions being worked out just now: f, g or both */
  busy?: string;
  /** CODATA year of the constants */
  year?: number;
  angle: Angle;
  /** the 100MS gives P( Q( R( with five decimals too */
  p5?: boolean;
  /** rounds as the display does, for Rnd( */
  round?: (v: number) => number;
  complex?: boolean;
  vars: Record<string, C>;
  mats: Record<string, M | undefined>;
  f?: Node;
  g?: Node;
  stat?: (name: string, arg?: number) => number;
  cell?: (name: string) => R;
  sheet?: boolean;
  /** what a ▸ command at the end asked for */
  want?: 'polar' | 'rect';
}

const synt = (pos?: number): never => {
  throw new CalcError('Syntax', pos);
};
const bad = (k: ErrKind): never => {
  throw new CalcError(k);
};

export const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'M', 'X', 'Y', 'Z', 'Ans', 'PreAns'];
const ENG: Record<string, number> = { m: -3, μ: -6, n: -9, p: -12, f: -15, k: 3, M: 6, G: 9, T: 12, P: 15, E: 18 };
export const ENG_SYMBOLS = ['m', 'μ', 'n', 'p', 'f', 'k', 'M', 'G', 'T', 'P', 'E'];
const POST = new Set(['²', '³', '⁻¹', '!', '%', 'ᵒ', 'ʳ', 'ᵍ', 's:x̂', 's:ŷ', 's:x̂1', 's:x̂2', 's:▸t']);
const isMat = (s: string) => /^(Mat|Vct)/.test(s);

/** Prefix functions as the S-V.P.A.M. models type them: "sin 30", no bracket. */
const isPrefix = (s: Item): boolean => typeof s === 'string' && s.length > 1 && s.endsWith(' ');
const isFn = (s: Item): boolean => typeof s === 'string' && s.endsWith('(') && s.length > 1;

/** where in the typed row each part ends: an error points there */
const ENDS = new WeakMap<Node, number>();
class Parser {
  i = 0;
  deep = false;
  private end(n: Node): Node {
    if (!this.deep) ENDS.set(n, this.i);
    return n;
  }
  /** operands after ÷ with an omitted ×, which the ClassWiz puts in brackets */
  wraps: [from: number, to: number][] = [];
  constructor(private r: Row, private env: { sheet?: boolean; stat?: unknown }) {}
  get cur(): Item | undefined {
    return this.r[this.i];
  }
  /** The current token as text; empty for a template or the end. */
  get tok(): string {
    const x = this.r[this.i];
    return typeof x === 'string' ? x : '';
  }
  sub(row: Row): Node {
    if (!row.length) synt();
    const p = new Parser(row, this.env);
    p.deep = true;
    const n = p.expr();
    if (p.i < row.length) synt(p.i);
    return n;
  }
  statement(): Node {
    let n = this.expr();
    if (this.cur === '=') {
      // A=2B : a formula for CALC, stores into the variable on its left
      if (n.t !== 'var') synt(this.i);
      this.i++;
      n = { t: 'set', n: (n as { n: string }).n, a: this.expr() };
    }
    while (this.tok.startsWith('▸')) (n = { t: 'post', op: this.tok, a: n }), this.i++;
    return n;
  }
  expr(): Node {
    return this.left(['or', 'xor', 'xnor'], () => this.left(['and'], () => this.left(['+', '−'], () => this.product())));
  }
  left(ops: string[], next: () => Node): Node {
    let a = next();
    while (typeof this.cur === 'string' && ops.includes(this.cur)) {
      const op = this.cur;
      this.i++;
      a = this.end({ t: 'bin', op, a, b: next() });
    }
    return a;
  }
  product(): Node {
    let from = -1;
    return this.left(['×', '÷', '÷R'], () => {
      from = this.i;
      const div = this.r[from - 1] === '÷', n = this.factor();
      if (div && n.t === 'bin' && n.op === '·') this.wraps.push([from, this.i]);
      return n;
    });
  }
  factor(): Node {
    return this.left([], () => this.left(['•'], () => this.left(['nPr', 'nCr', '∠'], () => this.implicit())));
  }
  starts(x: Item | undefined): boolean {
    if (x === undefined) return false;
    if (typeof x !== 'string') return x.k !== 'pow';
    return /^[\d.(]/.test(x) || (isFn(x) && x !== 'ˣ√(') || isPrefix(x) || VARS.includes(x) || isMat(x) || x === 'π' || x === 'e' || x === 'i' || x === 'x' || x === 'Rnd' || x === 'Ran#'
      || x.startsWith('k:') || (x.startsWith('s:') && !POST.has(x));
  }
  implicit(inPrefix = false): Node {
    let a = this.unary();
    while (this.starts(this.cur) && !(inPrefix && isPrefix(this.cur!))) a = { t: 'bin', op: '·', a, b: this.unary() };
    return a;
  }
  unary(): Node {
    if (this.cur === '−' || this.cur === '(−)') {
      this.i++;
      const start = this.i, n = this.unary();
      // −31°C▸°F and −130x̂ take the sign with the number
      if (n.t === 'post' && /^(cv:|s:)/.test(n.op) && this.r.slice(start, this.i - 1).every((x) => typeof x === 'string' && /^[\d.]$/.test(x))) return { ...n, a: { t: 'un', op: '−', a: n.a } };
      return { t: 'un', op: '−', a: n };
    }
    if (this.cur === '+') {
      this.i++;
      return this.unary();
    }
    return this.end(this.postfix(this.end(this.primary())));
  }
  postfix(a: Node): Node {
    for (;;) {
      const x = this.cur;
      if (x === undefined) return a;
      if (typeof x !== 'string') {
        if (x.k !== 'pow') return a;
        this.i++;
        a = { t: 'bin', op: '^', a, b: this.sub(x.s[0]) };
      } else if (POST.has(x) || x.startsWith('u:') || x.startsWith('cv:')) {
        this.i++;
        a = { t: 'post', op: x, a };
      } else if (x === '^(') {
        this.i++;
        a = { t: 'bin', op: '^', a, b: this.args(1)[0] };
      } else if (x === 'ˣ√(') {
        this.i++;
        a = { t: 'fn', n: 'root', a: [a, this.args(1)[0]] };
      } else if (x === '^' || x === 'ˣ√') {
        this.i++;
        const s = this.cur === '−' || this.cur === '(−)';
        if (s) this.i++;
        const p = this.primary();
        const b: Node = s ? { t: 'un', op: '−', a: p } : p;
        a = x === '^' ? { t: 'bin', op: '^', a, b } : { t: 'fn', n: 'root', a: [a, b] };
      } else if (x === '⌟') {
        const parts = [a];
        while (this.cur === '⌟') this.i++, parts.push(this.primary());
        if (parts.length > 3) synt(this.i);
        a = parts.length === 3 ? { t: 'fn', n: 'mixed', a: parts } : { t: 'bin', op: '÷', a: parts[0], b: parts[1] };
      } else return a;
    }
  }
  /** Comma-separated arguments up to ")", which may be left out at the very end. */
  args(min: number, max = min): Node[] {
    const out = [this.expr()];
    while (this.cur === ',') this.i++, out.push(this.expr());
    this.close();
    if (out.length < min || out.length > max) synt(this.i);
    return out;
  }
  close() {
    if (this.cur === ')') this.i++;
    else if (this.cur !== undefined && this.tok !== ':' && !this.tok.startsWith('▸')) synt(this.i);
  }
  primary(): Node {
    const x = this.cur, at = this.i;
    if (x === undefined) return synt(at);
    if (typeof x !== 'string') {
      this.i++;
      const s = x.s.map((r) => this.sub(r));
      switch (x.k) {
        case 'frac': return { t: 'bin', op: '÷', a: s[0], b: s[1] };
        case 'pow': return synt(at);
        case 'logb': return { t: 'fn', n: 'log', a: s };
        default: return { t: 'fn', n: x.k, a: s };
      }
    }
    if (/^[\d.]$/.test(x)) return this.number();
    if (x === '(') {
      this.i++;
      const n = this.expr();
      this.close();
      return n;
    }
    if (this.env.sheet && (/^\$$/.test(x) || (/^[A-E]$/.test(x) && this.isDigit(this.r[this.i + 1])))) {
      const a = this.cellName();
      return { t: 'cell', n: a };
    }
    if (isFn(x)) {
      this.i++;
      const n = x.slice(0, -1);
      if (this.env.sheet && ['Min', 'Max', 'Mean', 'Sum'].includes(n)) {
        const a = this.cellName();
        if (this.cur !== ':') synt(this.i);
        this.i++;
        const b = this.cellName();
        this.close();
        return { t: 'fn', n, a: [{ t: 'range', a, b }] };
      }
      const [lo, hi] = ARITY[n] ?? [1, 1];
      if (!hi) return synt(at);
      return { t: 'fn', n: n === '√' ? 'sqrt' : n === '∛' ? 'cbrt' : n === '∫' ? 'int' : n === 'd/dx' ? 'diff' : n === 'Σ' ? 'sum' : n === 'Π' ? 'prod' : n === 'Abs' ? 'abs' : n, a: this.args(lo, hi) };
    }
    if (isPrefix(x)) {
      this.i++;
      const n = x.trim();
      const neg = this.cur === '−' || this.cur === '(−)';
      if (n === '10^' || n === 'e^') {
        if (neg) this.i++;
        const p = this.primary();
        return { t: 'bin', op: '^', a: n === 'e^' ? { t: 'var', n: 'e' } : { t: 'lit', v: cx(num(10)) }, b: neg ? { t: 'un', op: '−', a: p } : p };
      }
      if (neg) this.i++;
      const b = this.implicit(true);
      return { t: 'fn', n: n === '√' ? 'sqrt' : n === '∛' ? 'cbrt' : n === 'Abs' ? 'abs' : n, a: [neg ? { t: 'un', op: '−', a: b } : b] };
    }
    this.i++;
    if (isMat(x)) return { t: 'mat', n: x };
    if (VARS.includes(x) || x === 'π' || x === 'e' || x === 'i' || x === 'x') return { t: 'var', n: x === 'x' ? 'X' : x };
    if (x === 'Rnd') return { t: 'fn', n: 'Rnd', a: [{ t: 'var', n: 'Ans' }] };
    if (x === 'Ran#') return { t: 'fn', n: 'Ran#', a: [] };
    if (x.startsWith('k:')) return { t: 'lit', v: cx(num(constValue(x.slice(2), (this.env as Env).year))) };
    if (x.startsWith('s:')) return { t: 'stat', n: x.slice(2) };
    return synt(at);
  }
  isDigit(x: Item | undefined) {
    return typeof x === 'string' && /^\d$/.test(x);
  }
  cellName(): string {
    let s = '';
    while (typeof this.cur === 'string' && (this.cur === '$' || /^[A-E]$/.test(this.cur) || this.isDigit(this.cur))) {
      if (/^[A-E]$/.test(this.cur) && /[A-E]/.test(s)) break;
      if (this.cur !== '$') s += this.cur;
      this.i++;
    }
    if (!/^[A-E]([1-9]|[1-3]\d|4[0-5])$/.test(s)) synt(this.i);
    return s;
  }
  number(): Node {
    const read = (): R => {
      let s = '';
      while (typeof this.cur === 'string' && /^[\d.]$/.test(this.cur)) (s += this.cur), this.i++;
      if ((s.match(/\./g)?.length ?? 0) > 1 || s === '.') synt(this.i);
      let e = '';
      if (this.tok === '×₁₀') {
        this.i++;
        if (/^(−|\(−\))$/.test(this.tok)) (e = '-'), this.i++;
        else if (this.tok.startsWith('+')) this.i++;
        while (this.isDigit(this.cur)) (e += this.cur), this.i++;
        if (!/\d/.test(e)) synt(this.i);
      }
      return literal(s, Number(e || 0));
    };
    let v = read();
    if (this.cur === '°') {
      this.i++;
      let k = 60;
      for (; k <= 3600 && typeof this.cur === 'string' && /^[\d.]$/.test(this.cur); k *= 60) {
        v = add(v, div(read(), num(k)));
        if (this.cur !== '°') synt(this.i);
        this.i++;
      }
    }
    return { t: 'lit', v: cx(v) };
  }
}

const ARITY: Record<string, [number, number]> = {
  log: [1, 2], '∫': [3, 4], 'd/dx': [2, 3], 'Σ': [3, 3], 'Π': [3, 3], Pol: [2, 2], Rec: [2, 2], GCD: [2, 2], LCM: [2, 2], 'RanInt#': [2, 2],
  Angle: [2, 2], root: [2, 2],
};

/** Splits "A:B:C" and parses each statement. */
export function parse(row: Row, env: { sheet?: boolean } = {}): Node[] {
  if (!row.length) synt(0);
  const p = new Parser(row, env);
  const out = [p.statement()];
  while (p.cur === ':') p.i++, out.push(p.statement());
  if (p.i < row.length) synt(p.i);
  return out;
}
/** 6÷2(1+2) becomes 6÷(2(1+2)), the way the ClassWiz rewrites it. */
export function bracket(row: Row): Row {
  const p = new Parser(row, {});
  p.statement();
  const out = row.slice();
  for (const [a, b] of p.wraps.sort((x, y) => y[0] - x[0])) out.splice(b, 0, ')'), out.splice(a, 0, '(');
  return out;
}

/** Every variable an expression mentions, in the order they are asked for. */
export function varsIn(row: Row): string[] {
  const found = new Set<string>();
  const walk = (r: Row, bound = '') =>
    r.forEach((x, i) => {
      if (typeof x === 'string') {
        if (VARS.includes(x) && !x.endsWith('Ans') && x !== bound && !(r[i + 1] === '=' && i === 0)) found.add(x);
      } else x.s.forEach((s, j) => walk(s, j === 0 && ['int', 'diff', 'sum', 'prod'].includes(x.k) ? 'X' : bound));
    });
  walk(row);
  return VARS.filter((v) => found.has(v));
}

// ── Evaluation ────────────────────────────────────────────────────────────
const scalar = (v: V): C => (v.t === 'c' ? v : v.t === 'p' ? cx(v.a) : mathErr());
const same = (a: M, b: M) => {
  if (a.r !== b.r || a.c !== b.c || !!a.vec !== !!b.vec) bad('Dimension');
};
export const mat = (r: number, c: number, a: R[], vec = false): M => ({ t: 'm', r, c, a, vec });
const mapM = (m: M, f: (x: R, i: number) => R): M => ({ ...m, a: m.a.map(f) });

function matMul(a: M, b: M): M {
  if (a.vec && b.vec) {
    // cross product
    if (a.a.length !== b.a.length) bad('Dimension');
    const g = (m: M, i: number) => m.a[i] ?? ZERO;
    const t = (i: number, j: number) => sub(mul(g(a, i), g(b, j)), mul(g(a, j), g(b, i)));
    return mat(1, 3, [t(1, 2), t(2, 0), t(0, 1)], true);
  }
  if (a.vec || b.vec || a.c !== b.r) bad('Dimension');
  const out: R[] = [];
  for (let i = 0; i < a.r; i++)
    for (let j = 0; j < b.c; j++) {
      let s = ZERO;
      for (let k = 0; k < a.c; k++) s = add(s, mul(a.a[i * a.c + k], b.a[k * b.c + j]));
      out.push(s);
    }
  return mat(a.r, b.c, out);
}
/** Row reduction with partial pivoting; returns the form and the determinant. */
export function reduce(m: M, full: boolean, cols = m.c): { m: M; det: R; rank: number } {
  const a = m.a.slice(), at = (i: number, j: number) => i * m.c + j;
  let det = ONE, row = 0;
  for (let c = 0; c < cols && row < m.r; c++) {
    let p = row;
    for (let i = row; i < m.r; i++) if (Math.abs(a[at(i, c)].v) > Math.abs(a[at(p, c)].v)) p = i;
    if (Math.abs(a[at(p, c)].v) < 1e-13) {
      det = ZERO;
      for (let i = row; i < m.r; i++) a[at(i, c)] = ZERO;
      continue;
    }
    if (p !== row) {
      for (let j = 0; j < m.c; j++) [a[at(p, j)], a[at(row, j)]] = [a[at(row, j)], a[at(p, j)]];
      det = neg(det);
    }
    const pv = a[at(row, c)];
    det = mul(det, pv);
    for (let j = 0; j < m.c; j++) a[at(row, j)] = div(a[at(row, j)], pv);
    for (let i = full ? 0 : row + 1; i < m.r; i++) {
      if (i === row) continue;
      const k = a[at(i, c)];
      if (k.v !== 0) for (let j = 0; j < m.c; j++) a[at(i, j)] = sub(a[at(i, j)], mul(k, a[at(row, j)]));
    }
    row++;
  }
  if (row < m.r) det = ZERO;
  return { m: { ...m, a }, det, rank: row };
}
export function det(m: M): R {
  if (m.vec || m.r !== m.c) bad('Dimension');
  return reduce(m, false).det;
}
export function inverse(m: M): M {
  if (m.vec || m.r !== m.c) bad('Dimension');
  const n = m.r, a: R[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < 2 * n; j++) a.push(j < n ? m.a[i * n + j] : j - n === i ? ONE : ZERO);
  const r = reduce(mat(n, 2 * n, a), true, n);
  if (r.det.v === 0) mathErr();
  return mat(n, n, r.m.a.filter((_, i) => i % (2 * n) >= n));
}
const transpose = (m: M) => mat(m.c, m.r, Array.from({ length: m.r * m.c }, (_, i) => m.a[(i % m.r) * m.c + Math.floor(i / m.r)]));
const identity = (n: number) => mat(n, n, Array.from({ length: n * n }, (_, i) => (i % (n + 1) === 0 ? ONE : ZERO)));
export const dot = (a: M, b: M) => {
  if (!a.vec || !b.vec || a.a.length !== b.a.length) bad('Dimension');
  return a.a.reduce((s, x, i) => add(s, mul(x, b.a[i])), ZERO);
};
const len = (m: M) => sqrt(m.a.reduce((s, x) => add(s, mul(x, x)), ZERO));

function vpow(a: V, b: V, env: Env): V {
  const p = scalar(b);
  if (a.t !== 'm') {
    const z = scalar(a);
    const r = env.complex ? cpow(z, p) : cpow(cx(real(z)), cx(real(p)));
    return r;
  }
  if (a.vec) mathErr();
  if (a.r !== a.c) bad('Dimension');
  if (p.re.v === -1) return inverse(a);
  if (p.re.v === 2) return matMul(a, a);
  if (p.re.v === 3) return matMul(matMul(a, a), a);
  return mathErr();
}

const K15 = [0.991455371120812639206854697526329, 0.949107912342758524526189684047851, 0.864864423359769072789712788640926, 0.741531185599394439863864773280788, 0.58608723546769113029414469945, 0.405845151377397166906606412076961, 0.207784955007898467600689403773245, 0];
const WK = [0.022935322010529224963732008058970, 0.063092092629978553290700663189204, 0.104790010322250183839876322541518, 0.140653259715525918745189590510238, 0.16900472663926790282829543933, 0.190350578064785409913256402421014, 0.204432940075298892414161999234649, 0.209482141084727828012999174891714];
const WG = [0.129484966168869693270611432679082, 0.27970539148927666790146777142378, 0.381830050505118944950369775488975, 0.417959183673469387755102040816327];
export function integrate(f: (x: number) => number, a: number, b: number): number {
  const panel = (lo: number, hi: number) => {
    const c = (lo + hi) / 2, h = (hi - lo) / 2, m = f(c);
    let k = m * WK[7], g = m * WG[3];
    for (let i = 0; i < 7; i++) {
      const s = f(c - h * K15[i]) + f(c + h * K15[i]);
      k += WK[i] * s;
      if (i % 2) g += WG[(i - 1) / 2] * s;
    }
    return { lo, hi, v: k * h, e: Math.abs((k - g) * h) };
  };
  let parts = [panel(a, b)];
  for (let n = 0; n < 600; n++) {
    const total = parts.reduce((s, p) => s + p.v, 0), err = parts.reduce((s, p) => s + p.e, 0);
    if (err <= Math.max(1e-13 * Math.abs(total), 1e-15)) break;
    let w = 0;
    parts.forEach((p, i) => p.e > parts[w].e && (w = i));
    const p = parts[w], mid = (p.lo + p.hi) / 2;
    if (mid === p.lo || mid === p.hi) break;
    parts = [...parts.slice(0, w), panel(p.lo, mid), panel(mid, p.hi), ...parts.slice(w + 1)];
  }
  const total = parts.reduce((s, p) => s + p.v, 0);
  if (!Number.isFinite(total) || parts.reduce((s, p) => s + p.e, 0) > 1e-3 * Math.max(1, Math.abs(total))) mathErr();
  return total;
}
export function derivative(f: (x: number) => number, x: number): number {
  // Richardson extrapolation on central differences
  const h0 = Math.max(Math.abs(x), 1) * 0.02;
  const t: number[][] = [];
  let best = NaN, err = Infinity;
  for (let i = 0; i < 8; i++) {
    const h = h0 / 2 ** i;
    t.push([(f(x + h) - f(x - h)) / (2 * h)]);
    for (let j = 1; j <= i; j++) t[i][j] = t[i][j - 1] + (t[i][j - 1] - t[i - 1][j - 1]) / (4 ** j - 1);
    if (i) {
      const e = Math.max(Math.abs(t[i][i] - t[i - 1][i - 1]), Math.abs(t[i][i] - t[i][i - 1]));
      if (e < err) (err = e), (best = t[i][i]);
    }
  }
  if (!Number.isFinite(best) || err > 1e-3 * Math.max(1, Math.abs(best))) mathErr();
  return best;
}
/** A body such as f(X), callable on plain numbers. */
export function body(n: Node, env: Env, name = 'X'): (x: number) => number {
  const vars = { ...env.vars };
  const e = { ...env, vars };
  return (x) =>
    fast(() => {
      vars[name] = cx({ v: x });
      return real(scalar(run(n, e))).v;
    });
}

const HYP: Record<string, (x: number) => number> = { sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, 'sinh⁻¹': Math.asinh, 'cosh⁻¹': Math.acosh, 'tanh⁻¹': Math.atanh };
const gcdN = (a: number, b: number): number => (b ? gcdN(b, a % b) : Math.abs(a));
const lnOf = (a: R): R => (a.v > 0 ? snap(Math.log(a.v)) : mathErr());
const roundTo10 = (v: number) => Number(v.toPrecision(10));

export function run(n: Node, env: Env): V {
  try {
    return work(n, env);
  } catch (e) {
    if (e instanceof CalcError && e.pos === undefined) e.pos = ENDS.get(n);
    throw e;
  }
}
function work(n: Node, env: Env): V {
  switch (n.t) {
    case 'lit': return n.v;
    case 'var':
      if (n.n === 'π') return cx(PI);
      if (n.n === 'e') return cx({ v: Math.E });
      if (n.n === 'i') return env.complex ? cx(ZERO, ONE) : synt();
      return env.vars[n.n] ?? cx(ZERO);
    case 'mat': return env.mats[n.n] ?? bad('Undefined');
    case 'stat': return env.stat ? cx(num(env.stat(n.n))) : synt();
    case 'cell': return cx(env.cell!(n.n));
    case 'range': return synt();
    case 'set': return run(n.a, env);
    case 'un': {
      const a = run(n.a, env);
      return a.t === 'm' ? mapM(a, neg) : cneg(scalar(a));
    }
    case 'post': return post(n.op, run(n.a, env), env);
    case 'bin': return binary(n.op, run(n.a, env), run(n.b, env), env);
    case 'fn': return call(n.n, n.a, env);
  }
}

function post(op: string, a: V, env: Env): V {
  if (op === '▸r∠θ') return (env.want = 'polar'), a;
  if (op === '▸a+bi') return (env.want = 'rect'), a;
  if (op === '²') return a.t === 'm' && a.vec ? cx(dot(a, a)) : vpow(a, cx(num(2)), env);
  if (op === '³') return vpow(a, cx(num(3)), env);
  if (op === '⁻¹') return a.t === 'm' ? inverse(a) : cdiv(cx(ONE), scalar(a));
  const z = scalar(a);
  if (op.startsWith('u:')) return cmul(z, cx(literal('1', ENG[op.slice(2)])));
  const x = real(z);
  if (op.startsWith('cv:')) {
    const c = CONVS[Number(op.slice(3))];
    if (c.from === '°F') return cx(div(sub(x, num(32)), rat(9, 5)));
    if (c.from === '°C') return cx(add(mul(x, rat(9, 5)), num(32)));
    if (c.from === 'km/h') return cx(mul(x, rat(5, 18)));
    if (c.to === 'km/h') return cx(mul(x, rat(18, 5)));
    const k = literal(c.k < 1e6 ? String(c.k) : '3.085678', c.k < 1e6 ? 0 : 13);
    return cx(c.inverse ? div(x, k) : mul(x, k));
  }
  switch (op) {
    case '!': return cx(fact(x));
    case '%': return cx(div(x, num(100)));
    case 'ᵒ': return cx(convertAngle(x, 'deg', env.angle));
    case 'ʳ': return cx(convertAngle(x, 'rad', env.angle));
    case 'ᵍ': return cx(convertAngle(x, 'gra', env.angle));
  }
  if (op.startsWith('s:')) return env.stat ? cx(num(env.stat(op.slice(2), x.v))) : synt();
  return synt();
}

function binary(op: string, a: V, b: V, env: Env): V {
  if (op === '^') return vpow(a, b, env);
  if (a.t === 'm' || b.t === 'm') {
    if (op === '•') return a.t === 'm' && b.t === 'm' ? cx(dot(a, b)) : synt();
    if (a.t === 'm' && b.t === 'm') {
      if (op === '+' || op === '−') {
        same(a, b);
        return mapM(a, (x, i) => (op === '+' ? add : sub)(x, b.a[i]));
      }
      if (op === '×' || op === '·') return matMul(a, b);
      return mathErr();
    }
    if (op === '×' || op === '·') {
      const [m, k] = a.t === 'm' ? [a, real(scalar(b))] : [b as M, real(scalar(a))];
      return mapM(m, (x) => mul(x, k));
    }
    if (op === '÷' && a.t === 'm') {
      const k = real(scalar(b));
      return mapM(a, (x) => div(x, k));
    }
    return mathErr();
  }
  const x = scalar(a), y = scalar(b);
  switch (op) {
    case '+': return cadd(x, y);
    case '−': return csub(x, y);
    case '×': case '·': return cmul(x, y);
    case '÷': return cdiv(x, y);
    case '∠': return env.complex ? polar(real(x), real(y), env.angle) : synt();
    case 'nPr': return cx(perm(real(x), real(y)));
    case 'nCr': return cx(comb(real(x), real(y)));
    case '÷R': {
      const p = real(x), q = real(y);
      if (q.v === 0) mathErr();
      if (!isInt(p) || !isInt(q) || p.v < 0 || q.v < 0) return cdiv(x, y);
      return { t: 'p', a: num(Math.floor(p.v / q.v)), b: num(p.v % q.v), names: ['', 'R'] };
    }
  }
  return synt();
}

function call(name: string, args: Node[], env: Env): V {
  // these keep their first argument unevaluated
  if (name === 'int') {
    const f = body(args[0], env), a = real(scalar(run(args[1], env))), b = real(scalar(run(args[2], env)));
    return cx(simplest(integrate(f, a.v, b.v)));
  }
  if (name === 'diff') return cx(simplest(derivative(body(args[0], env), real(scalar(run(args[1], env))).v), 1e-10));
  if (name === 'sum' || name === 'prod') {
    const a = real(scalar(run(args[1], env))), b = real(scalar(run(args[2], env)));
    if (!isInt(a) || !isInt(b) || a.v > b.v || Math.abs(a.v) >= 1e10 || Math.abs(b.v) >= 1e10) mathErr();
    const span = b.v - a.v;
    if (span > 200000) mathErr();
    const vars = { ...env.vars }, e = { ...env, vars };
    const go = () => {
      let t = name === 'sum' ? ZERO : ONE;
      for (let i = a.v; i <= b.v; i++) {
        vars.X = cx(num(i));
        const v = real(scalar(run(args[0], e)));
        t = name === 'sum' ? add(t, v) : mul(t, v);
      }
      return t;
    };
    const t = span > 300 ? fast(go) : go();
    return cx(t.x ? t : num(t.v));
  }
  if (env.sheet && args[0]?.t === 'range') {
    const [c1, r1] = [args[0].a.charCodeAt(0), +args[0].a.slice(1)], [c2, r2] = [args[0].b.charCodeAt(0), +args[0].b.slice(1)];
    const vals: R[] = [];
    for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++)
      for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) vals.push(env.cell!(String.fromCharCode(c) + r));
    const sum = vals.reduce(add, ZERO);
    if (name === 'Sum') return cx(sum);
    if (name === 'Mean') return cx(div(sum, num(vals.length)));
    return cx(vals.reduce((p, q) => ((name === 'Min') === q.v < p.v ? q : p)));
  }
  if (name === 'f' || name === 'g') {
    const def = env[name];
    if (!def) return bad(env.busy?.includes(name) ? 'Circular' : 'Undefined');
    const v = scalar(run(args[0], env));
    // f and g may use each other, never themselves
    return run(def, { ...env, vars: { ...env.vars, X: v }, [name]: undefined, busy: (env.busy ?? '') + name });
  }
  const vals = args.map((a) => run(a, env));
  const a0 = vals[0];
  if (a0?.t === 'm') {
    const m = a0;
    switch (name) {
      case 'det': return cx(det(m));
      case 'Trn': return m.vec ? bad('Dimension') : transpose(m);
      case 'Ref': return reduce(m, false).m;
      case 'Rref': return reduce(m, true).m;
      case 'abs': return m.vec ? cx(len(m)) : mapM(m, (x) => (x.v < 0 ? neg(x) : x));
      case 'UnitV': { const l = len(m); return mapM(m, (x) => div(x, l)); }
      case 'Angle': {
        const w = vals[1];
        if (w.t !== 'm') return synt();
        const c = div(dot(m, w), mul(len(m), len(w)));
        return cx(atrig('cos', Math.abs(c.v) > 1 && Math.abs(c.v) < 1 + 1e-12 ? num(Math.sign(c.v)) : c, env.angle));
      }
    }
    return mathErr();
  }
  if (name === 'Ran#') return cx(literal(Math.random().toFixed(3)));
  const z = scalar(a0);
  switch (name) {
    case 'abs': return cx(cabs(z));
    case 'Arg': return cx(carg(z, env.angle));
    case 'Conjg': return conj(z);
    case 'ReP': return cx(z.re);
    case 'ImP': return cx(z.im);
    case 'sqrt': return env.complex ? csqrt(z) : cx(sqrt(real(z)));
    case 'det': case 'Trn': case 'Ref': case 'Rref': case 'UnitV': case 'Angle': return synt();
  }
  const x = real(z), y = vals[1] ? real(scalar(vals[1])) : ZERO;
  switch (name) {
    case 'sin': case 'cos': case 'tan': return cx(trig(name, x, env.angle));
    case 'sin⁻¹': case 'cos⁻¹': case 'tan⁻¹': return cx(atrig(name.slice(0, 3) as 'sin', x, env.angle));
    case 'ln': return cx(lnOf(x));
    case 'log': {
      if (vals.length === 1) return x.v > 0 ? cx(snap(Math.log10(x.v))) : mathErr();
      if (x.v <= 0 || x.v === 1 || y.v <= 0) mathErr();
      return cx(snap(Math.log(y.v) / Math.log(x.v)));
    }
    case 'cbrt': return cx(root(num(3), x));
    case 'root': return cx(root(x, y));
    case 'mixed': {
      const w = real(scalar(a0)), f = div(y, real(scalar(vals[2])));
      return cx(w.v < 0 ? sub(w, f) : add(w, f));
    }
    case 'Pol': return { t: 'p', a: sqrt(add(mul(x, x), mul(y, y))), b: atan2(y, x, env.angle), names: ['r', 'θ'] };
    case 'Rec': {
      const p = polar(x, y, env.angle);
      return { t: 'p', a: p.re, b: p.im, names: env.year === 2006 ? ['X', 'Y'] : ['x', 'y'] };
    }
    case 'Rnd': return cx(literalOf((env.round ?? roundTo10)(x.v)));
    case 'Int': return cx(num(Math.trunc(x.v)));
    case 'Intg': return cx(num(Math.floor(x.v)));
    case 'GCD': case 'LCM': {
      if (!isInt(x) || !isInt(y)) mathErr();
      const g = gcdN(x.v, y.v);
      return cx(num(name === 'GCD' ? g : g ? Math.abs(x.v * y.v) / g : 0));
    }
    case 'RanInt#':
      if (!isInt(x) || !isInt(y) || x.v >= y.v) mathErr();
      return cx(num(x.v + Math.floor(Math.random() * (y.v - x.v + 1))));
    case 'Identity': return isInt(x) && x.v >= 1 && x.v <= 4 ? identity(x.v) : (bad('Dimension') as never);
    // the ClassWiz gives these to five places
    case 'P': case 'Q': case 'R': {
      const p = name === 'P' ? normCdf(x.v) : name === 'Q' ? Math.abs(normCdf(x.v) - 0.5) : normCdf(-x.v);
      return cx(num(env.year === 2010 || env.year === 2018 || env.p5 ? Number(p.toFixed(5)) : p));
    }
  }
  if (HYP[name]) return cx(Number.isFinite(HYP[name](x.v)) ? snap(HYP[name](x.v)) : mathErr());
  return synt();
}
export const literalOf = (v: number): R => {
  const [m, e] = String(Math.abs(v)).split('e');
  const r = literal(m, Number(e || 0));
  return v < 0 ? neg(r) : r;
};

/** Standard normal cumulative probability, to full double accuracy. */
export function normCdf(x: number): number {
  const a = Math.abs(x);
  if (a > 38) return x > 0 ? 1 : 0;
  const pdf = Math.exp((-a * a) / 2) / Math.sqrt(2 * Math.PI);
  let up: number;
  if (a < 4) {
    let t = a, s = a;
    for (let k = 3; t > 1e-17 * s && k < 400; k += 2) s += t *= (a * a) / k;
    up = 0.5 - pdf * s;
  } else {
    let f = 0;
    for (let k = 80; k > 0; k--) f = k / (a + f);
    up = pdf / (a + f);
  }
  return x > 0 ? 1 - up : up;
}

/** The whole job: a typed row to its value(s). */
export function evaluate(row: Row, env: Env): V {
  let v: V = cx(ZERO);
  for (const n of parse(row, env)) v = run(n, env);
  if (v.t === 'c' && !env.complex) real(v);
  return v;
}
export { asRat };
