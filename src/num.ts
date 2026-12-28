// Numbers for the calculator. Every real number carries its 15-digit value and,
// while it is still known, its exact form: a sum of (n/d)·√s·π^p terms. That is
// what lets 1/3 + 1/6 come out as 1/2 and sin 60 as √3/2, never by guessing.

export type ErrKind = 'Insufficient MEM' | 'Math' | 'Syntax' | 'Argument' | 'Dimension' | 'Variable' | 'Cannot Solve' | 'Range' | 'Undefined' | 'Circular' | 'Memory';
export class CalcError extends Error {
  constructor(public kind: ErrKind, public pos?: number) {
    super(kind);
  }
}
export const mathErr = (): never => {
  throw new CalcError('Math');
};

export interface Term { n: bigint; d: bigint; s: number; p: number }
export type Ex = Term[];
export interface R { v: number; x?: Ex }

let exactOn = true;
/** Run `fn` on plain numbers only: integrals and sums evaluate thousands of times. */
export function fast<T>(fn: () => T): T {
  const was = exactOn;
  exactOn = false;
  try {
    return fn();
  } finally {
    exactOn = was;
  }
}

const abs = (a: bigint) => (a < 0n ? -a : a);
const gcd = (a: bigint, b: bigint): bigint => {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
const LIMIT = 10n ** 15n;

function norm(terms: Ex): Ex | undefined {
  const m = new Map<string, Term>();
  for (const t of terms) {
    const k = t.s + '|' + t.p;
    const o = m.get(k);
    m.set(k, o ? { n: o.n * t.d + t.n * o.d, d: o.d * t.d, s: t.s, p: t.p } : t);
  }
  const out: Ex = [];
  for (const t of m.values()) {
    if (t.n === 0n) continue;
    const g = gcd(t.n, t.d) * (t.d < 0n ? -1n : 1n);
    const n = t.n / g, d = t.d / g;
    if (abs(n) > LIMIT || d > LIMIT) return undefined;
    out.push({ n, d, s: t.s, p: t.p });
  }
  if (out.length > 4) return undefined;
  // plain number first, then surds by size
  return out.sort((a, b) => a.s - b.s || a.p - b.p);
}

const exVal = (x: Ex) => x.reduce((v, t) => v + (Number(t.n) / Number(t.d)) * Math.sqrt(t.s) * Math.PI ** t.p, 0);

export function num(v: number): R {
  if (!Number.isFinite(v) || Math.abs(v) >= 1e100) mathErr();
  if (Math.abs(v) < 1e-99) v = 0;
  if (exactOn && Number.isInteger(v) && Math.abs(v) < 1e15) return { v, x: v ? [{ n: BigInt(v), d: 1n, s: 1, p: 0 }] : [] };
  return { v };
}
function fromEx(x: Ex | undefined, v: number): R {
  if (!x || !exactOn) return num(v);
  // the exact value is the better one unless near-equal terms cancelled
  const e = exVal(x);
  return { v: x.length > 1 && Math.abs(e) < 1e-12 ? v || e : e, x };
}
export const rat = (n: bigint | number, d: bigint | number = 1): R =>
  fromEx(norm([{ n: BigInt(n), d: BigInt(d), s: 1, p: 0 }]), Number(n) / Number(d));
export const ZERO: R = { v: 0, x: [] };
export const ONE: R = rat(1);
export const PI: R = { v: Math.PI, x: [{ n: 1n, d: 1n, s: 1, p: 1 }] };

/** A typed decimal, kept exact: 0.5 is 1/2. */
export function literal(mant: string, exp = 0): R {
  const v = Number((mant || '0') + 'e' + exp);
  const [i, f = ''] = mant.split('.');
  const digits = (i + f).replace(/^0+/, '');
  if (!exactOn || digits.length > 15 || Math.abs(exp) > 15) return num(v);
  let n = BigInt(digits || '0'), d = 10n ** BigInt(f.length);
  if (exp > 0) n *= 10n ** BigInt(exp);
  else d *= 10n ** BigInt(-exp);
  const x = norm([{ n, d, s: 1, p: 0 }]);
  return x ? { v, x } : { v };
}

/** The value as n/d when it is a plain fraction. */
export function asRat(a: R): { n: bigint; d: bigint } | null {
  if (!a.x) return null;
  if (!a.x.length) return { n: 0n, d: 1n };
  return a.x.length === 1 && a.x[0].s === 1 && a.x[0].p === 0 ? a.x[0] : null;
}
export const isInt = (a: R) => Number.isInteger(a.v);
export const isZero = (a: R) => a.v === 0;

export function add(a: R, b: R): R {
  let v = a.v + b.v;
  if (Math.abs(v) < 1e-14 * Math.max(Math.abs(a.v), Math.abs(b.v))) v = 0;
  return fromEx(exactOn && a.x && b.x ? norm([...a.x, ...b.x]) : undefined, v);
}
export const neg = (a: R): R => ({ v: -a.v || 0, x: a.x?.map((t) => ({ ...t, n: -t.n })) });
export const sub = (a: R, b: R) => add(a, neg(b));

function mulEx(a: Ex, b: Ex): Ex | undefined {
  const out: Ex = [];
  for (const s of a)
    for (const t of b) {
      const g = Number(gcd(BigInt(s.s), BigInt(t.s)));
      const rest = (s.s / g) * (t.s / g);
      if (rest > 1e9) return undefined;
      out.push({ n: s.n * t.n * BigInt(g), d: s.d * t.d, s: rest, p: s.p + t.p });
    }
  return norm(out);
}
export function mul(a: R, b: R): R {
  return fromEx(exactOn && a.x && b.x ? mulEx(a.x, b.x) : undefined, a.v * b.v);
}
export function div(a: R, b: R): R {
  if (b.v === 0) mathErr();
  let x: Ex | undefined;
  if (exactOn && a.x && b.x) {
    let top: Ex | undefined = a.x, bot: Ex | undefined = b.x;
    if (bot.length === 2 && bot[0].p === bot[1].p) {
      // multiply through by the conjugate
      const conj: Ex = [bot[0], { ...bot[1], n: -bot[1].n }];
      top = mulEx(top, conj);
      bot = mulEx(bot, conj);
    }
    if (top && bot && bot.length === 1) {
      const t = bot[0];
      x = mulEx(top, [{ n: t.n < 0n ? -t.d : t.d, d: abs(t.n) * BigInt(t.s), s: t.s, p: -t.p }]);
    }
  }
  return fromEx(x, a.v / b.v);
}

/** Largest square inside m, as [outside, inside]. */
function squareOut(m: bigint): [bigint, bigint] | null {
  if (m > 1000000000000n) {
    const r = BigInt(Math.round(Math.sqrt(Number(m))));
    return r * r === m ? [r, 1n] : null;
  }
  let k = Number(m), out = 1;
  for (let i = 2; i * i <= k; i++) while (k % (i * i) === 0) (k /= i * i), (out *= i);
  return [BigInt(out), BigInt(k)];
}
export function sqrt(a: R): R {
  if (a.v < 0) mathErr();
  const q = exactOn ? asRat(a) : null;
  if (q) {
    if (q.n === 0n) return ZERO;
    const s = squareOut(q.n * q.d);
    if (s && s[1] < 1000000000n) return fromEx(norm([{ n: s[0], d: q.d, s: Number(s[1]), p: 0 }]), Math.sqrt(a.v));
  }
  return snap(Math.sqrt(a.v));
}

/** Drops rounding dust: 2.9999999999999996 is 3. */
export function snap(v: number): R {
  const r = Math.round(v);
  return r !== 0 && Math.abs(v - r) < 4e-15 * Math.abs(r) ? num(r) : num(v);
}
/** A numeric result (integral, derivative, solved root) as a simple fraction, when it plainly is one. */
export function simplest(v: number, tol = 1e-12): R {
  if (!Number.isFinite(v)) mathErr();
  if (Math.abs(v) < tol) return ZERO;
  let h0 = 0, h1 = 1, k0 = 1, k1 = 0, x = Math.abs(v);
  for (let i = 0; i < 12; i++) {
    const a = Math.floor(x);
    [h0, h1] = [h1, a * h1 + h0];
    [k0, k1] = [k1, a * k1 + k0];
    if (k1 > 2000 || h1 > 1e7) break;
    if (Math.abs(h1 / k1 - Math.abs(v)) < tol * Math.max(1, Math.abs(v))) return rat(v < 0 ? -h1 : h1, k1);
    if (x === a) break;
    x = 1 / (x - a);
  }
  return num(v);
}

function intPow(a: R, n: number): R {
  let x: Ex | undefined;
  if (exactOn && a.x && Math.abs(n) <= 100) {
    x = [{ n: 1n, d: 1n, s: 1, p: 0 }];
    for (let i = 0; i < Math.abs(n) && x; i++) x = mulEx(x, a.x);
    if (x && n < 0) return div(ONE, fromEx(x, a.v ** -n));
  }
  return fromEx(x, a.v ** n);
}
export function root(n: R, a: R): R {
  if (n.v === 0) mathErr();
  if (n.v === 2) return sqrt(a);
  if (a.v < 0) {
    if (!isInt(n) || n.v % 2 === 0) mathErr();
    return neg(root(n, neg(a)));
  }
  if (a.v === 0) return n.v > 0 ? ZERO : mathErr();
  const q = asRat(a);
  if (q && isInt(n) && n.v > 0) {
    const one = (m: bigint) => {
      const r = BigInt(Math.round(Number(m) ** (1 / n.v)));
      return r ** BigInt(n.v) === m ? r : null;
    };
    const t = one(q.n), b = one(q.d);
    if (t !== null && b !== null) return rat(t, b);
  }
  return snap(n.v === 3 ? Math.cbrt(a.v) : a.v ** (1 / n.v));
}
export function pow(a: R, b: R): R {
  if (a.v === 0) return b.v > 0 ? ZERO : mathErr();
  if (isInt(b)) return Math.abs(b.v) < 1e9 ? intPow(a, b.v) : num(a.v ** b.v);
  const q = asRat(b);
  if (q && q.d <= 99n) {
    const r = num(Number(q.d));
    if (a.v < 0 && q.d % 2n === 0n) mathErr();
    if (q.d <= 3n || a.v < 0) return intPow(root(r, a), Number(q.n));
    const e = root(r, a);
    if (e.x) return intPow(e, Number(q.n));
  }
  if (a.v < 0) mathErr();
  return snap(a.v ** b.v);
}

export function fact(a: R): R {
  if (!isInt(a) || a.v < 0 || a.v > 69) mathErr();
  return perm(a, a);
}
export function perm(n: R, r: R): R {
  if (!isInt(n) || !isInt(r) || r.v < 0 || n.v < r.v || n.v >= 1e10) mathErr();
  let v = 1, b = 1n;
  for (let i = 0; i < r.v; i++) {
    v *= n.v - i;
    if (b < LIMIT) b *= BigInt(n.v - i);
    if (v >= 1e100) mathErr();
  }
  return b < LIMIT ? rat(b) : num(v);
}
export function comb(n: R, r: R): R {
  if (!isInt(n) || !isInt(r) || r.v < 0 || n.v < r.v || n.v >= 1e10) mathErr();
  const k = Math.min(r.v, n.v - r.v);
  let v = 1;
  for (let i = 1; i <= k; i++) {
    v = (v * (n.v - k + i)) / i;
    if (v < 9e15) v = Math.round(v);
    if (v >= 1e100) mathErr();
  }
  return num(v);
}

// ── Angles ────────────────────────────────────────────────────────────────
export type Angle = 'deg' | 'rad' | 'gra';
const s = (n: number, r: number, d: number): Term => ({ n: BigInt(n), d: BigInt(d), s: r, p: 0 });
/** sin of 0, 15 ... 90 degrees */
const SIN15: Ex[] = [
  [], [s(-1, 2, 4), s(1, 6, 4)], [s(1, 1, 2)], [s(1, 2, 2)], [s(1, 3, 2)], [s(1, 2, 4), s(1, 6, 4)], [s(1, 1, 1)],
];
const toDeg = (a: R, u: Angle): R => (u === 'deg' ? a : u === 'gra' ? mul(a, rat(9, 10)) : div(mul(a, num(180)), PI));
const fromDeg = (a: R, u: Angle): R => (u === 'deg' ? a : u === 'gra' ? mul(a, rat(10, 9)) : div(mul(a, PI), num(180)));
export const convertAngle = (a: R, from: Angle, to: Angle) => (from === to ? a : fromDeg(toDeg(a, from), to));

function step15(a: R, u: Angle): number | null {
  if (!exactOn || !a.x) return null;
  const q = asRat(toDeg(a, u));
  return q && q.d === 1n && q.n % 15n === 0n ? Number(((q.n / 15n) % 24n + 24n) % 24n) : null;
}
function sinStep(k: number): R {
  k = ((k % 24) + 24) % 24;
  const flip = k >= 12;
  if (flip) k -= 12;
  if (k > 6) k = 12 - k;
  const r = fromEx(SIN15[k], 0);
  return flip ? neg(r) : r;
}
function radians(a: R, u: Angle): number {
  if (Math.abs(a.v) >= (u === 'rad' ? 157079632.7 : u === 'deg' ? 9e9 : 1e10)) mathErr();
  if (u === 'rad') return a.v;
  const turn = u === 'deg' ? 360 : 400;
  return ((a.v % turn) / turn) * 2 * Math.PI;
}
const dust = (v: number) => (Math.abs(v) < 2e-15 ? ZERO : snap(v));
export function trig(f: 'sin' | 'cos' | 'tan', a: R, u: Angle): R {
  const k = step15(a, u);
  if (k !== null) {
    if (f === 'sin') return sinStep(k);
    if (f === 'cos') return sinStep(k + 6);
    return div(sinStep(k), sinStep(k + 6));
  }
  const r = radians(a, u);
  if (f === 'tan') {
    if (Math.abs(Math.cos(r)) < 1e-15) mathErr();
    return dust(Math.tan(r));
  }
  return dust(f === 'sin' ? Math.sin(r) : Math.cos(r));
}
export function atrig(f: 'sin' | 'cos' | 'tan', a: R, u: Angle): R {
  if (f !== 'tan' && Math.abs(a.v) > 1) mathErr();
  if (a.x && exactOn)
    for (let k = -6; k <= 6; k++) {
      if (f === 'tan' && Math.abs(k) === 6) continue;
      const t = f === 'tan' ? div(sinStep(k), sinStep(k + 6)) : sinStep(k);
      if (Math.abs(t.v - a.v) < 1e-14) return fromDeg(num(15 * (f === 'cos' ? 6 - k : k)), u);
    }
  const r = f === 'sin' ? Math.asin(a.v) : f === 'cos' ? Math.acos(a.v) : Math.atan(a.v);
  return u === 'rad' ? num(r) : snap((r / Math.PI) * (u === 'deg' ? 180 : 200));
}
export function atan2(y: R, x: R, u: Angle): R {
  if (x.v === 0) return y.v === 0 ? ZERO : fromDeg(num(y.v > 0 ? 90 : -90), u);
  const a = atrig('tan', div(y, x), u);
  if (x.v > 0) return a;
  return add(a, fromDeg(num(y.v < 0 ? -180 : 180), u));
}

// ── Complex ───────────────────────────────────────────────────────────────
export interface C { t: 'c'; re: R; im: R }
export const cx = (re: R, im: R = ZERO): C => ({ t: 'c', re, im });
export const real = (a: C): R => (a.im.v === 0 ? a.re : mathErr());
export const cadd = (a: C, b: C) => cx(add(a.re, b.re), add(a.im, b.im));
export const cneg = (a: C) => cx(neg(a.re), neg(a.im));
export const csub = (a: C, b: C) => cadd(a, cneg(b));
export const cmul = (a: C, b: C) =>
  a.im.v === 0 && b.im.v === 0 ? cx(mul(a.re, b.re)) : cx(sub(mul(a.re, b.re), mul(a.im, b.im)), add(mul(a.re, b.im), mul(a.im, b.re)));
export const conj = (a: C) => cx(a.re, neg(a.im));
export const norm2 = (a: C) => add(mul(a.re, a.re), mul(a.im, a.im));
export function cdiv(a: C, b: C): C {
  if (b.im.v === 0) return cx(div(a.re, b.re), a.im.v === 0 ? ZERO : div(a.im, b.re));
  const n = norm2(b), t = cmul(a, conj(b));
  return cx(div(t.re, n), div(t.im, n));
}
export const cabs = (a: C) => (a.im.v === 0 ? (a.re.v < 0 ? neg(a.re) : a.re) : sqrt(norm2(a)));
export const carg = (a: C, u: Angle) => atan2(a.im, a.re, u);
export const polar = (r: R, th: R, u: Angle) => cx(mul(r, trig('cos', th, u)), mul(r, trig('sin', th, u)));
export function cpow(a: C, b: C): C {
  if (a.im.v === 0 && b.im.v === 0 && (a.re.v >= 0 || isInt(b.re) || asRat(b.re)?.d! % 2n === 1n)) return cx(pow(a.re, b.re));
  if (b.im.v !== 0) mathErr();
  if (isInt(b.re) && Math.abs(b.re.v) <= 50) {
    let r = cx(ONE);
    for (let i = 0; i < Math.abs(b.re.v); i++) r = cmul(r, a);
    return b.re.v < 0 ? cdiv(cx(ONE), r) : r;
  }
  if (b.re.v === 0.5) return csqrt(a);
  const m = cabs(a).v ** b.re.v, th = Math.atan2(a.im.v, a.re.v) * b.re.v;
  return cx(dust(m * Math.cos(th)), dust(m * Math.sin(th)));
}
export function csqrt(a: C): C {
  if (a.im.v === 0) return a.re.v >= 0 ? cx(sqrt(a.re)) : cx(ZERO, sqrt(neg(a.re)));
  // √((|z|+a)/2) ± i√((|z|−a)/2)
  const m = cabs(a), two = num(2);
  const re = sqrt(div(add(m, a.re), two)), im = sqrt(div(sub(m, a.re), two));
  return cx(re, a.im.v < 0 ? neg(im) : im);
}
