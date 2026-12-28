// The maths behind the modes: equations, inequalities, statistics, distributions.
import { add, asRat, CalcError, csqrt, cx, div, fast, isZero, mathErr, mul, neg, num, rat, real, simplest, sqrt, sub, ZERO, type C, type R } from './num';
import { mat, normCdf, reduce } from './eval';

/** Simultaneous equations; each row is [a, b, ..., constant]. */
export function solveLinear(rows: R[][]): R[] | 'none' | 'many' {
  const n = rows.length;
  const { m, rank } = reduce(mat(n, n + 1, rows.flat()), true, n);
  const tail = (i: number) => m.a[i * (n + 1) + n];
  if (rank < n) {
    for (let i = rank; i < n; i++) if (Math.abs(tail(i).v) > 1e-12) return 'none';
    return 'many';
  }
  return Array.from({ length: n }, (_, i) => tail(i));
}

const horner = (c: R[], x: R) => c.reduce((s, k) => add(mul(s, x), k), ZERO);
function quadratic(a: R, b: R, c: R): C[] {
  const d = sub(mul(b, b), mul(num(4), mul(a, c))), two = mul(num(2), a);
  if (d.v >= 0) {
    const s = sqrt(d);
    return [cx(div(add(neg(b), s), two)), cx(div(sub(neg(b), s), two))];
  }
  const re = div(neg(b), two), im = div(sqrt(neg(d)), a.v < 0 ? neg(two) : two);
  return [cx(re, im), cx(re, neg(im))];
}
/** Roots by simultaneous (Durand-Kerner) iteration. */
function numericRoots(c: number[]): [number, number][] {
  const n = c.length - 1, k = c.map((v) => v / c[0]);
  const rad = 1 + Math.max(...k.slice(1).map(Math.abs));
  const z = Array.from({ length: n }, (_, i): [number, number] => [rad * 0.6 * Math.cos(0.4 + (2 * Math.PI * i) / n), rad * 0.6 * Math.sin(0.4 + (2 * Math.PI * i) / n)]);
  for (let it = 0; it < 800; it++) {
    let move = 0;
    for (let i = 0; i < n; i++) {
      let [pr, pi] = [1, 0];
      for (let j = 1; j <= n; j++) [pr, pi] = [pr * z[i][0] - pi * z[i][1] + k[j], pr * z[i][1] + pi * z[i][0]];
      let [qr, qi] = [1, 0];
      for (let j = 0; j < n; j++) if (j !== i) {
        const a = z[i][0] - z[j][0], b = z[i][1] - z[j][1];
        [qr, qi] = [qr * a - qi * b, qr * b + qi * a];
      }
      const m = qr * qr + qi * qi || 1e-300;
      const dr = (pr * qr + pi * qi) / m, di = (pi * qr - pr * qi) / m;
      z[i] = [z[i][0] - dr, z[i][1] - di];
      move = Math.max(move, Math.hypot(dr, di));
    }
    if (move < 1e-15 * rad) break;
  }
  return z;
}
export function solvePoly(coef: R[]): C[] {
  let c = coef.slice();
  if (isZero(c[0])) mathErr();
  const out: C[] = [];
  // pull out fraction roots exactly while the degree is above two
  while (c.length > 3) {
    const hit = numericRoots(c.map((k) => k.v)).filter((z) => Math.abs(z[1]) < 1e-3)
      .map((z) => simplest(z[0], 2e-4)).concat(numericRoots(c.map((k) => k.v)).map((z) => simplest(z[0], 1e-9)))
      .find((r) => asRat(r) && Math.abs(horner(c, r).v) < (horner(c, r).x ? 1e-300 : 1e-11));
    if (!hit) break;
    out.push(cx(hit));
    let k = ZERO;
    c = c.slice(0, -1).map((q) => (k = add(mul(k, hit), q)));
  }
  if (c.length === 5 && isZero(c[1]) && isZero(c[3])) {
    // x⁴ and x² only: a quadratic in x²
    for (const u of quadratic(c[0], c[2], c[4])) {
      const r = csqrt(u);
      out.push(r, cx(neg(r.re), neg(r.im)));
    }
  } else if (c.length === 3) out.push(...quadratic(c[0], c[1], c[2]));
  else if (c.length === 2) out.push(cx(div(neg(c[1]), c[0])));
  else {
    const f = c.map((k) => k.v), d = f.slice(0, -1).map((k, i) => k * (f.length - 1 - i));
    const ev = (p: number[], x: number) => p.reduce((s, k) => s * x + k, 0);
    for (const [re, im] of numericRoots(f)) {
      if (Math.abs(im) > 1e-7 * Math.max(1, Math.abs(re))) {
        out.push(cx(num(Math.abs(re) < 1e-12 ? 0 : re), num(im)));
        continue;
      }
      let x = re;
      for (let i = 0; i < 4; i++) {
        const s = ev(f, x) / ev(d, x);
        if (Number.isFinite(s)) x -= s;
      }
      out.push(cx(num(x)));
    }
  }
  const isR = (z: C) => z.im.v === 0;
  // a cubic with three real roots gives the largest first, then the other two in order
  if (coef.length === 4 && out.length === 3 && out.every(isR)) {
    const [a, b, c3] = out.sort((p, q) => p.re.v - q.re.v);
    return [c3, a, b].filter((z, i, l) => !l.slice(0, i).some((w) => w.re.v === z.re.v));
  }
  const sorted = out.sort((a, b) => Number(isR(b)) - Number(isR(a)) || (coef.length === 3 ? 0 : 1) * (a.re.v - b.re.v) || b.im.v - a.im.v);
  return sorted.filter((z, i) => !i || z.re.v !== sorted[i - 1].re.v || z.im.v !== sorted[i - 1].im.v);
}
/** Turning points of a quadratic or cubic. */
export function turning(c: R[]): { x: R; y: R; min: boolean }[] {
  if (c.length === 3) {
    const x = div(neg(c[1]), mul(num(2), c[0]));
    return [{ x, y: horner(c, x), min: c[0].v > 0 }];
  }
  if (c.length === 4) {
    const r = quadratic(mul(num(3), c[0]), mul(num(2), c[1]), c[2]);
    if (r[0].im.v !== 0 || r[0].re.v === r[1].re.v) return [];
    return r.map(({ re }) => ({ x: re, y: horner(c, re), min: 6 * c[0].v * re.v + 2 * c[1].v > 0 })).sort((a, b) => Number(a.min) - Number(b.min));
  }
  return [];
}

export type Ineq = '>' | '<' | '≥' | '≤';
export function solveIneq(c: R[], op: Ineq, show: (r: R) => string): string[] {
  const roots = solvePoly(c).filter((z) => z.im.v === 0).map(real).sort((a, b) => a.v - b.v).filter((r, i, a) => !i || r.v !== a[i - 1].v);
  const eq = op === '≥' || op === '≤', want = op === '>' || op === '≥' ? 1 : -1;
  const sign = (x: number) => Math.sign(fast(() => horner(c.map((k) => num(k.v)), num(x)).v));
  if (!roots.length) return [sign(0) === want ? 'All Real Numbers' : 'No Solution'];
  const mids = [roots[0].v - 1, ...roots.slice(1).map((r, i) => (r.v + roots[i].v) / 2), roots.at(-1)!.v + 1];
  const ok = mids.map((x) => sign(x) === want);
  const out: string[] = [], lt = eq ? '≤' : '&lt;', x = 'x';
  let from: R | null = null, open = false;
  const put = (a: R | null, b: R | null) => out.push(a && b ? `${show(a)}${lt}${x}${lt}${show(b)}` : b ? `${x}${lt}${show(b)}` : a ? `${show(a)}${lt}${x}` : 'All Real Numbers');
  ok.forEach((good, i) => {
    if (good && !open) (open = true), (from = i ? roots[i - 1] : null);
    const wall = i < roots.length ? roots[i] : null;
    // two good stretches meeting at a root join only when the root itself counts
    if (good && (!wall || !ok[i + 1] || !eq)) put(from, wall), (open = false);
    if (!good && eq && wall && !ok[i + 1]) out.push(`${x}=${show(wall)}`);
  });
  return out.length ? out : ['No Solution'];
}

/** Newton's method with a numeric slope, as SOLVE does from the value typed in. */
export function newton(f: (x: number) => number, start: number): { x: R; left: number } {
  const safe = (x: number) => {
    try {
      return f(x);
    } catch {
      return NaN;
    }
  };
  for (const s of [start, start + 1, start - 1, start + 10, start - 10, start * 2 + 0.5, 0.1, -0.1, 100, -100]) {
    let x = s, y = safe(x);
    for (let i = 0; i < 120 && Number.isFinite(y); i++) {
      if (y === 0) return { x: simplest(x), left: 0 };
      const h = Math.max(1e-6, Math.abs(x) * 1e-6), a = safe(x + h), b = safe(x - h);
      const slope = Number.isFinite(a) && Number.isFinite(b) ? (a - b) / (2 * h) : Number.isFinite(a) ? (a - y) / h : (y - b) / h;
      if (!slope || !Number.isFinite(slope)) break;
      let step = y / slope, nx = x - step, ny = safe(nx);
      for (let k = 0; k < 40 && !(Math.abs(ny) <= Math.abs(y)); k++) (step /= 2), (nx = x - step), (ny = safe(nx));
      if (!Number.isFinite(ny)) break;
      const done = Math.abs(nx - x) <= 1e-14 * Math.max(1, Math.abs(nx));
      (x = nx), (y = ny);
      if (done) break;
    }
    if (Number.isFinite(y) && Math.abs(y) < 1e-9) {
      const r = simplest(x, 1e-10), e = safe(r.v);
      // rounding dust in the last digits is a zero on a ten-digit display
      const z = (v: number) => (Math.abs(v) < 1e-13 ? 0 : v);
      return Math.abs(e) <= Math.max(Math.abs(y), 1e-13) ? { x: r, left: z(e) } : { x: num(x), left: z(y) };
    }
  }
  throw new CalcError('Cannot Solve');
}

// ── Statistics ────────────────────────────────────────────────────────────
export type Reg = '1var' | 'lin' | 'quad' | 'log' | 'exp' | 'abexp' | 'pow' | 'inv';
export interface StatRow { x: number; y: number; f: number }
export function statistics(kind: Reg, rows: StatRow[]): Record<string, number> {
  const o: Record<string, number> = {};
  const sum = (g: (r: StatRow) => number) => rows.reduce((s, r) => s + r.f * g(r), 0);
  const n = (o.n = sum(() => 1));
  if (n <= 0) mathErr();
  const one = (k: 'x' | 'y') => {
    o[`Σ${k}`] = sum((r) => r[k]);
    o[`Σ${k}²`] = sum((r) => r[k] ** 2);
    const m = (o[k === 'x' ? 'x̄' : 'ȳ'] = o[`Σ${k}`] / n);
    const ss = sum((r) => (r[k] - m) ** 2);
    o[`σ²${k}`] = ss / n;
    o[`σ${k}`] = Math.sqrt(ss / n);
    o[`s²${k}`] = ss / (n - 1);
    o[`s${k}`] = Math.sqrt(ss / (n - 1));
    const v = rows.filter((r) => r.f > 0).sort((a, b) => a[k] - b[k]);
    o[`min(${k})`] = v[0][k];
    o[`max(${k})`] = v[v.length - 1][k];
    return v;
  };
  const v = one('x');
  if (kind === '1var') {
    const at = (i: number) => {
      let c = 0;
      for (const r of v) if ((c += r.f) > i) return r.x;
      return v[v.length - 1].x;
    };
    const med = (lo: number, c: number) => (c % 2 ? at(lo + (c - 1) / 2) : (at(lo + c / 2 - 1) + at(lo + c / 2)) / 2);
    const half = Math.floor(n / 2);
    o['Med'] = med(0, n);
    o['Q₁'] = half ? med(0, half) : at(0);
    o['Q₃'] = half ? med(n - half, half) : at(0);
    const top = Math.max(...v.map((r) => r.f));
    o['Mod'] = v.find((r) => r.f === top)!.x;
    return o;
  }
  one('y');
  o['Σxy'] = sum((r) => r.x * r.y);
  o['Σx³'] = sum((r) => r.x ** 3);
  o['Σx²y'] = sum((r) => r.x ** 2 * r.y);
  o['Σx⁴'] = sum((r) => r.x ** 4);
  const lnX = kind === 'log' || kind === 'pow', lnY = kind === 'exp' || kind === 'abexp' || kind === 'pow';
  const X = (x: number) => (lnX ? Math.log(x) : kind === 'inv' ? 1 / x : x), Y = (y: number) => (lnY ? Math.log(y) : y);
  if (kind === 'quad') {
    const m = [[n, o['Σx'], o['Σx²'], o['Σy']], [o['Σx'], o['Σx²'], o['Σx³'], o['Σxy']], [o['Σx²'], o['Σx³'], o['Σx⁴'], o['Σx²y']]];
    const s = solveLinear(m.map((r) => r.map((q) => rq(q))));
    if (typeof s !== 'string') [o.a, o.b, o.c] = s.map((r) => r.v);
    return o;
  }
  const mx = sum((r) => X(r.x)) / n, my = sum((r) => Y(r.y)) / n;
  const sxx = sum((r) => (X(r.x) - mx) ** 2), sxy = sum((r) => (X(r.x) - mx) * (Y(r.y) - my)), syy = sum((r) => (Y(r.y) - my) ** 2);
  const b = sxy / sxx, a = my - b * mx;
  o.a = lnY ? Math.exp(a) : a;
  o.b = kind === 'abexp' ? Math.exp(b) : b;
  o.r = sxy / Math.sqrt(sxx * syy);
  return o;
}
const rq = (v: number): R => (Number.isInteger(v) ? rat(v) : num(v));
export function estimate(kind: Reg, o: Record<string, number>, what: 'x̂' | 'ŷ' | 'x̂1' | 'x̂2', v: number): number {
  const { a, b, c } = o;
  if (what === 'ŷ')
    switch (kind) {
      case 'quad': return a + b * v + c * v * v;
      case 'log': return a + b * Math.log(v);
      case 'exp': return a * Math.exp(b * v);
      case 'abexp': return a * b ** v;
      case 'pow': return a * v ** b;
      case 'inv': return a + b / v;
      default: return a + b * v;
    }
  switch (kind) {
    case 'quad': {
      const d = Math.sqrt(b * b - 4 * c * (a - v));
      return (-b + (what === 'x̂2' ? -d : d)) / (2 * c);
    }
    case 'log': return Math.exp((v - a) / b);
    case 'exp': return Math.log(v / a) / b;
    case 'abexp': return Math.log(v / a) / Math.log(b);
    case 'pow': return (v / a) ** (1 / b);
    case 'inv': return b / (v - a);
    default: return (v - a) / b;
  }
}

// ── Distributions ─────────────────────────────────────────────────────────
export const normPd = (x: number, s: number, m: number) => (s > 0 ? Math.exp(-(((x - m) / s) ** 2) / 2) / (s * Math.sqrt(2 * Math.PI)) : (mathErr() as number));
export function normCd(lo: number, hi: number, s: number, m: number) {
  if (s <= 0) mathErr();
  const a = (lo - m) / s, b = (hi - m) / s;
  // subtract in the tail that keeps the digits
  return a > 0 ? normCdf(-a) - normCdf(-b) : normCdf(b) - normCdf(a);
}
export function invNorm(area: number, s: number, m: number): number {
  if (!(area > 0 && area < 1) || s <= 0) mathErr();
  let lo = -40, hi = 40;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (normCdf(mid) < area) lo = mid;
    else hi = mid;
  }
  const z = (lo + hi) / 2;
  return m + s * (Math.abs(z) < 1e-13 ? 0 : z);
}
const lnFact = (() => {
  const t = [0];
  return (n: number) => {
    for (let i = t.length; i <= n; i++) t.push(t[i - 1] + Math.log(i));
    return t[n];
  };
})();
const count = (v: number) => (Number.isInteger(v) && v >= 0 && v <= 200000 ? v : (mathErr() as number));
export function binomPd(x: number, n: number, p: number): number {
  count(n);
  if (p < 0 || p > 1) mathErr();
  if (count(x) > n) return mathErr();
  if (p === 0 || p === 1) return x === (p ? n : 0) ? 1 : 0;
  if (n <= 60) {
    let c = 1;
    for (let i = 1; i <= x; i++) c = Math.round((c * (n - x + i)) / i);
    if (c < 9e15) return c * p ** x * (1 - p) ** (n - x);
  }
  return Math.exp(lnFact(n) - lnFact(x) - lnFact(n - x) + x * Math.log(p) + (n - x) * Math.log(1 - p));
}
export function poisPd(x: number, l: number): number {
  if (l < 0) mathErr();
  if (l === 0) return x === 0 ? 1 : 0;
  return Math.exp(-l + count(x) * Math.log(l) - lnFact(x));
}
export function cumulative(pd: (k: number) => number, x: number): number {
  let s = 0;
  for (let k = 0; k <= count(x); k++) s += pd(k);
  return Math.min(1, s);
}

// ── Base-n ────────────────────────────────────────────────────────────────
export type Base = 10 | 16 | 2 | 8;
/** 32-bit signed arithmetic on tokens; d h b o prefixes set the base of one number. */
export function evalBase(row: string[], base: Base, vars: Record<string, number>, bits: (b: Base) => number = () => 32): number {
  let i = 0;
  const synt = (): never => {
    throw new CalcError('Syntax', i);
  };
  const wrap = (v: number) => (v > 2147483647 || v < -2147483648 ? (mathErr() as number) : v);
  const level = (ops: string[], next: () => number): number => {
    let a = next();
    while (ops.includes(row[i])) {
      const op = row[i++], b = next();
      if (op === '÷' && b === 0) mathErr();
      a = op === '+' ? wrap(a + b) : op === '−' ? wrap(a - b) : op === '×' ? wrap(a * b) : op === '÷' ? Math.trunc(a / b) : op === 'and' ? a & b : op === 'or' ? a | b : op === 'xor' ? a ^ b : ~(a ^ b);
    }
    return a;
  };
  const expr = (): number => level(['or', 'xor', 'xnor'], () => level(['and'], () => level(['+', '−'], () => level(['×', '÷'], unary))));
  function unary(): number {
    const t = row[i];
    if (t === '−' || t === '(−)') return i++, wrap(-unary());
    if (t === '(' || t === 'Not(' || t === 'Neg(') {
      i++;
      const v = expr();
      if (row[i] === ')') i++;
      else if (i < row.length) synt();
      return t === '(' ? v : t === 'Not(' ? ~v : wrap(-v);
    }
    if (t === 'Not ' || t === 'Neg ') return i++, t === 'Not ' ? ~unary() : wrap(-unary());
    if (t === 'Ans' || t === 'M' || t === 'X' || t === 'Y') return i++, Math.trunc(vars[t] ?? 0);
    let b: number = base;
    if (t?.startsWith('b:')) (b = { d: 10, h: 16, b: 2, o: 8 }[t.slice(2) as 'd']), i++;
    let s = '';
    while (i < row.length && /^[0-9A-F]$/.test(row[i])) s += row[i++];
    if (!s || [...s].some((c) => parseInt(c, 16) >= b)) synt();
    const v = parseInt(s, b), size = bits(b as Base), top = b === 10 ? 2147483648 : 2 ** size;
    if (v >= top) mathErr();
    return b === 10 || v < top / 2 ? v : v - top;
  }
  if (!row.length) synt();
  const v = expr();
  if (i < row.length) synt();
  return v;
}
/** `bits` is the size of a number in that base; `pad` shows its leading zeros. */
export function fmtBase(v: number, base: Base, bits = 32, pad = true): string {
  if (base === 10) return String(v).replace('-', '−');
  if (v >= 2 ** (bits - 1) || v < -(2 ** (bits - 1))) mathErr();
  const s = (v < 0 ? v + 2 ** bits : v).toString(base).toUpperCase();
  // the 100MS writes b and d small, as seven-segment figures have to
  if (!pad) return s.replace(/[BD]/g, (c) => c.toLowerCase());
  return base === 2 ? s.padStart(bits, '0').replace(/(.{4})(?!$)/g, '$1 ') : s.padStart(base === 16 ? 8 : 11, '0');
}
