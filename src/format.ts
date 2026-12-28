// Values to LCD markup.
import { asRat, cabs, carg, convertAngle, type Angle, type C, type Ex, type R, type Term } from './num';
import type { M, V } from './eval';
import { RADICAL } from './icons';

export interface Setup {
  io: 'math' | 'mathDec' | 'line' | 'lineDec';
  angle: Angle;
  fmt: { t: 'norm' | 'fix' | 'sci'; n: number };
  eng: boolean;
  frac: 'dc' | 'abc';
  cplx: 'rect' | 'polar';
  freq: boolean;
  roots: boolean;
  table: 'f' | 'fg' | 'g';
  mark: 'dot' | 'comma';
  sep: boolean;
  contrast: number;
  /** the 100MS always lights a decimal point */
  seg?: boolean;
  /** ClassWiz only */
  auto?: boolean;
  show?: 'formula' | 'value';
  small?: boolean;
  /** minutes until the machine turns itself off */
  apo?: 10 | 60;
  qr?: 3 | 11;
}
export const DEFAULT_SETUP: Setup = {
  io: 'math', angle: 'deg', fmt: { t: 'norm', n: 1 }, eng: false, frac: 'dc', cplx: 'rect', freq: false, roots: true, table: 'fg', mark: 'dot', sep: false, contrast: 5,
};
/** The older machines print X in capitals, the 100MS has its own letters for statistics, and the CW a short sign for negative numbers. */
export const look = { ms: false, old: false, caps: false, cw: false, ex: false };
export type View = 'std' | 'dec' | 'mixed' | 'dms' | 'fact';
export const isMath = (s: Setup) => s.io === 'math' || s.io === 'mathDec';

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const fr = (a: string, b: string) => `<span class="fr"><span>${a}</span><span>${b}</span></span>`;
const RAD = RADICAL;
export const rt = (a: string, idx = '') => `<span class="rt">${idx && `<span class="ri">${idx}</span>`}${RAD}<span class="rb">${a}</span></span>`;
const NEG = () => (look.cw ? '‐' : '−');
const minus = (s: string) => s.replace('-', NEG());

function digits(s: string, set: Setup): string {
  const [i, f] = s.split('.');
  const whole = set.sep ? i.replace(/\B(?=(\d{3})+$)/g, '<i class="sp"></i>') : i;
  return minus(whole) + (f || set.seg ? (set.mark === 'dot' ? '.' : ',') + (f ?? '') : '');
}
const sci = (m: string, e: number, set: Setup) => {
  // the ES PLUS sets a small ten, and the minus of the power stands on it
  if (look.caps && !look.ms) return `${digits(m, set)}<span class="xp">×${e < 0 ? '₁' : '⏨'}<sup>${Math.abs(e)}</sup></span>`;
  return `${digits(m, set)}<span class="xp"><span class="x10">×10</span><sup>${minus(set.seg ? String(e).replace(/^(-?)(\d)$/, '$10$2') : String(e))}</sup></span>`;
};

const PREFIX: Record<string, string> = { '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'μ', '-3': 'm', '3': 'k', '6': 'M', '9': 'G', '12': 'T', '15': 'P', '18': 'E' };
/** `shift` is how far the ENG key has moved the exponent, or undefined for normal display. */
export function fmtNum(v: number, set: Setup, shift?: number): string {
  if (v === 0 && shift === undefined) return set.fmt.t === 'fix' ? digits((0).toFixed(set.fmt.n), set) : set.fmt.t === 'sci' ? sci((0).toFixed(Math.max(0, set.fmt.n - 1)), 0, set) : digits('0', set);
  if (shift !== undefined || (set.eng && Math.abs(v) >= 1e-15 && Math.abs(v) < 1e21)) {
    let e = v === 0 ? 0 : Math.floor(Math.log10(Math.abs(Number(v.toPrecision(10)))) / 3) * 3;
    if (shift !== undefined) e += shift * 3;
    const m = String(Number((v / 10 ** e).toPrecision(10)));
    if (set.eng && PREFIX[e]) return digits(m, set) + PREFIX[e];
    return set.eng && e === 0 ? digits(m, set) : sci(m.includes('e') ? Number(m).toFixed(9).replace(/\.?0+$/, '') : m, e, set);
  }
  if (set.fmt.t === 'fix' && Math.abs(v) < 1e10) return digits(v.toFixed(set.fmt.n), set);
  if (set.fmt.t === 'sci') {
    const [m, e] = v.toExponential((set.fmt.n || 10) - 1).split('e');
    return sci(m, Number(e), set);
  }
  const r = Number(v.toPrecision(10)), a = Math.abs(r);
  const small = set.fmt.t === 'norm' && set.fmt.n === 1 ? 1e-2 : 1e-9;
  if (a >= 1e10 || a < small) {
    const [m, e] = r.toExponential().split('e');
    return sci(m, Number(e), set);
  }
  // at most ten digits on the display, leading zeros counted
  // the 100MS cuts the last figure off a number below one instead of rounding it
  const s = a < 1 ? (set.seg ? Math.trunc(Math.round(r * 1e10) / 10) / 1e9 : r).toFixed(set.seg ? 9 : 10).replace(/\.?0+$/, '') : String(r);
  return digits(s, set);
}

const len = (n: bigint) => String(n < 0n ? -n : n).length;
/** Digits of a fraction as the guides count them: as a mixed number, with its separators. */
function digitsOf(n: bigint, d: bigint): number {
  const a = n < 0n ? -n : n;
  return a > d ? len(a / d) + len(a % d) + len(d) + 2 : len(a) + len(d) + 1;
}
/** What Rnd( leaves: the value as Fix, Sci or Norm would show it. */
export function rounded(v: number, set: Setup): number {
  if (set.fmt.t === 'fix' && Math.abs(v) < 1e10) return Number(v.toFixed(set.fmt.n));
  return Number(v.toPrecision(set.fmt.t === 'sci' ? set.fmt.n || 10 : 10));
}
/** Would the real calculator show this exact form? */
function showable(x: Ex): boolean {
  if (!x.length) return true;
  if (x.length > 2) return false;
  if (x.length === 1 && x[0].s === 1) {
    const t = x[0];
    if (t.p === 0) return t.d === 1n ? false : digitsOf(t.n, t.d) <= 10;
    return t.p === 1 && len(t.n) + len(t.d) <= 8;
  }
  return x.every((t) => t.p === 0 && t.s < 1000 && len(t.n) <= 3 && len(t.d) <= 2);
}
const single = (t: Term): string => {
  const n = t.n < 0n ? -t.n : t.n;
  const surd = t.s > 1 ? rt(String(t.s)) : '', pi = t.p ? 'π' : '';
  if (t.p) return (t.d === 1n ? (n === 1n ? '' : n) : fr(String(n), String(t.d))) + pi;
  const top = (n === 1n && surd ? '' : n) + surd;
  return t.d === 1n ? top : fr(top, String(t.d));
};
function fmtEx(x: Ex, set: Setup, mixed: boolean): string {
  const q = x.length === 1 && x[0].s === 1 && x[0].p === 0 ? x[0] : null;
  if (q) {
    const n = q.n < 0n ? -q.n : q.n, sign = q.n < 0n ? NEG() : '';
    const m = mixed && n > q.d;
    const end = set.seg ? (set.mark === 'dot' ? '.' : ',') : '';
    if (!isMath(set)) return (m ? `${sign}${n / q.d}⌟${n % q.d}⌟${q.d}` : `${sign}${n}⌟${q.d}`) + end;
    return m ? `${sign}${n / q.d}${fr(String(n % q.d), String(q.d))}` : sign + fr(String(n), String(q.d));
  }
  // √a/d ± √b/d goes over one line; the positive term leads, on the ClassWiz the rational one
  const t = [...x].sort((a, b) => ((look.cw || look.ex) && (a.s === 1) !== (b.s === 1) ? (a.s === 1 ? -1 : 1) : (a.n < 0n ? 1 : 0) - (b.n < 0n ? 1 : 0)));
  // the ClassWiz brings 1+√2/2 over one line as well
  if (t.length === 2 && t[0].d !== t[1].d && (look.cw || look.ex)) {
    let [g, h] = [t[0].d, t[1].d];
    while (h) [g, h] = [h, g % h];
    const all = (t[0].d * t[1].d) / g;
    t.forEach((k, i) => (t[i] = { ...k, n: (k.n * all) / k.d, d: all }));
  }
  if (t.length === 2 && t[0].d === t[1].d && t[0].d > 1n) {
    const [a, b] = t.map((k) => ({ ...k, d: 1n }));
    return fr((a.n < 0n ? NEG() : '') + single(a) + (b.n < 0n ? '−' : '+') + single(b), String(t[0].d));
  }
  return t.map((k, i) => (k.n < 0n ? (i ? '−' : NEG()) : i ? '+' : '') + single(k)).join('');
}
/** True when the value has a form other than a plain decimal. */
export const hasExact = (a: R, set: Setup) => !!a.x && showable(a.x) && a.x.length > 0 && (isMath(set) || !!asRat(a));

export function fmtDms(v: number, set: Setup): string {
  if (Math.abs(v) >= 1e7) return fmtNum(v, set);
  const sec = Math.round(Math.abs(v) * 360000) / 100;
  const d = Math.floor(sec / 3600), m = Math.floor((sec - d * 3600) / 60);
  const s = Number((sec - d * 3600 - m * 60).toFixed(2));
  return `${v < 0 ? NEG() : ''}${d}°${m}${set.seg ? '°' : '<i class="pr">′</i>'}${digits(String(s), set)}${set.seg ? '' : '<i class="pr">″</i>'}`;
}
export function factorise(v: number): string {
  let n = Math.abs(v);
  const out: string[] = [];
  for (let p = 2; p < 1000 && n > 1; p++) {
    let k = 0;
    while (n % p === 0) (n /= p), k++;
    if (k) out.push(`${p}${k > 1 ? `<sup>${k}</sup>` : ''}`);
  }
  // what cannot be split any further on the machine stays in brackets
  if (n > 1) out.push(n < 1018081 ? String(n) : `(${n})`);
  return (v < 0 ? NEG() : '') + out.join('×');
}
export function fmtR(a: R, set: Setup, view: View = 'std', shift?: number): string {
  if (view === 'dms') return fmtDms(a.v, set);
  if (view === 'fact') return factorise(a.v);
  const mixed = view === 'mixed' ? set.frac === 'dc' : set.frac === 'abc';
  if (shift === undefined && view !== 'dec' && hasExact(a, set)) return fmtEx(a.x!, set, mixed);
  return fmtNum(a.v, set, shift);
}
export function fmtC(z: C, set: Setup, view: View = 'std', want?: 'polar' | 'rect', shift?: number): string {
  if (z.im.v === 0 && want !== 'polar') return fmtR(z.re, set, view, shift);
  if ((want ?? set.cplx) === 'polar') return `${fmtR(cabs(z), set, view)}∠${fmtR(carg(z, set.angle), set, view)}`;
  const im = fmtR(z.im, set, view, shift).replace(/^[−‐]/, '');
  const p = z.re.x, q = z.im.x;
  // the CW writes both parts over one line
  if (look.cw && view === 'std' && shift === undefined && p?.length === 1 && q?.length === 1 && p[0].d === q[0].d && p[0].d > 1n && p[0].s * q[0].s > 1 && !p[0].p && !q[0].p && isMath(set) && hasExact(z.re, set) && hasExact(z.im, set))
    return fr(`${p[0].n < 0n ? NEG() : ''}${single({ ...p[0], d: 1n })}${q[0].n < 0n ? '−' : '+'}${single({ ...q[0], d: 1n })}<i class="im">i</i>`, String(p[0].d));
  const re = z.re.v === 0 ? '' : fmtR(z.re, set, view, shift);
  if (re && look.caps && !look.ms && !isMath(set)) return `<span class="ln2">${re}</span><span class="ln2">${z.im.v < 0 ? '−' : '+'}${im === '1' ? '' : im}<i class="im">i</i></span>`;
  return `${re}${z.im.v < 0 ? (re ? '−' : NEG()) : re ? '+' : ''}${im === '1' ? '' : im}<i class="im">i</i>`;
}
export function fmtM(m: M, set: Setup, view: View = 'std'): string {
  let rows = '';
  for (let i = 0; i < m.r; i++) rows += `<span class="mr">${Array.from({ length: m.c }, (_, j) => `<span>${fmtR(m.a[i * m.c + j], set, view)}</span>`).join('')}</span>`;
  return `<span class="mx">${rows}</span>`;
}
export function fmtV(v: V, set: Setup, view: View = 'std', want?: 'polar' | 'rect', shift?: number): string {
  if (v.t === 'm') return fmtM(v, set, view);
  if (v.t === 'p') {
    const [p, q] = look.cw ? v.names.map((n) => (/^[xy]$/.test(n) ? `<i class="v">${n}</i>` : n)) : v.names, gap = look.ms ? ', ' : ',';
    // in line mode the ES PLUS gives each number a line
    if (look.caps && !look.ms && !isMath(set) && p) return `<span class="ln2"><i class="l2">${p}=</i>${fmtR(v.a, set, view)}</span><span class="ln2"><i class="l2">${q}=</i>${fmtR(v.b, set, view)}</span>`;
    return p ? `${p}=${fmtR(v.a, set, view)}${gap}${q}=${fmtR(v.b, set, view)}` : `${fmtR(v.a, set)}${gap}${q}=${fmtR(v.b, set)}`;
  }
  return fmtC(v, set, view, want, shift);
}
export { convertAngle };
