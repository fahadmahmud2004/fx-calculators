// The menus and apps of the fx-991CW, as CASIO's guide for it shows them:
// https://support.casio.com/global/en/calc/manual/fx-570CW_991CW_en/
import { add, asRat, CalcError, cx, div, mul, neg, num, rat, real, ZERO, type C, type R } from './num';
import { evaluate, mat, parse, run, type M, type Node, type Row } from './eval';
import { Editor, rowHtml, STAT_HTML, tokenHtml } from './editor';
import { fmtNum, fmtR, type Setup } from './format';
import { CONST_GROUPS, CONSTS, CONVS } from './data';
import { binomPd, cumulative, estimate, invNorm, normCd, normPd, poisPd, solveIneq, solveLinear, solvePoly, statistics, turning, type Ineq, type Reg, type StatRow } from './tools';
import { AskScreen, BaseScreen, CalcScreen, DigitsScreen, editKey, errHtml, GridScreen, PagesScreen, solveFor, TextScreen, type GridOpts, type Page, type Screen } from './screens';
import { at, drawList, end, fill, line, tight, track } from './cwdraw';
import type { App, Mode } from './app';
import { ContrastScreen, modeMenu, SheetScreen } from './modes';

const X = '<i class="v">x</i>', Y = '<i class="v">y</i>', RUN = '⊙';
export type Item = [label: string, run: () => void, sub?: boolean | 'stay'];
interface ListOpts {
  /** lines that stand above the choices */
  title?: string;
  /** which choice is set now; such a list stays open until AC */
  now?: () => number;
  /** small letters in two columns */
  small?: boolean;
  /** an app that opens on this list: back goes to HOME, AC does nothing */
  root?: boolean;
  back?: () => void;
  /** a key that acts on the chosen line */
  key?: (a: string, i: number) => boolean;
}
/** A list with one dark line. */
export class CwList implements Screen {
  i = 0;
  cls = 'dot';
  bare = true;
  over: boolean;
  private top = 0;
  constructor(private app: App, public items: Item[], private o: ListOpts = {}) {
    this.over = !o.root;
    this.bare = !o.root;
    if (o.now) this.i = Math.max(0, o.now());
  }
  html() {
    const n = this.items.length, { title, small } = this.o;
    if (small) {
      const rows = Math.ceil(n / 2), row = Math.floor(this.i / 2), room = 5;
      this.top = Math.max(0, Math.min(Math.max(0, rows - room), Math.max(row - room + 1, Math.min(this.top, row))));
      return this.items.slice(this.top * 2, (this.top + room) * 2).map(([l], j) => {
        const i = this.top * 2 + j, col = j % 2;
        return `<b class="c s l${i === this.i ? ' on' : ''}" style="--x:${2 + 96 * col};--y:${9 + 13 * Math.floor(j / 2)};--w:${rows > room ? 92 : 94};--h:11;--e:1" data-i="${i}">${l}</b>`;
      }).join('') + (rows > room ? track(this.top / rows, room / rows) : '');
    }
    const heads = title ? title.split('<br>') : [], room = 4 - heads.length;
    this.top = Math.max(0, Math.min(Math.max(0, n - room), Math.max(this.i - room + 1, Math.min(this.top, this.i))));
    const now = this.o.now?.() ?? -1;
    return heads.map((t, k) => at(3, 10 + 16 * k, t)).join('') + this.items.slice(this.top, this.top + room).map(([l, , sub], j) => {
      const i = this.top + j;
      return line(heads.length + j, `${this.o.now ? `<i class="ra${i === now ? ' y' : ''}"></i>` : ''}${l}`, { on: i === this.i, sub: sub === true, i, bar: n > room });
    }).join('') + (n > room ? track(this.top / n, room / n) : '');
  }
  private pick(i: number) {
    if (!this.items[i]) return;
    this.i = i;
    const [, run, sub] = this.items[i];
    if (this.over && !sub && !this.o.now) this.app.closeMenus();
    run();
  }
  act(a: string): boolean {
    const n = this.items.length, col = this.o.small ? 2 : 1, go = (i: number) => ((this.i = Math.max(0, Math.min(n - 1, i))), true);
    if (a.startsWith('tap:')) return this.pick(+a.slice(4)), true;
    if (this.o.key?.(a, this.i)) return true;
    switch (a) {
      case 'ac': if (this.o.back) return this.app.closeMenus(), this.o.back(), true; return this.app.closeMenus(), true;
      case 'back': case 'optn':
        if (this.over) this.app.pop();
        if (this.o.back) this.o.back();
        else if (!this.over && a === 'back') modeMenu(this.app);
        return true;
      case 'eq': return this.pick(this.i), true;
      case 'up': return go(this.i - col >= 0 ? this.i - col : col === 1 ? n - 1 : this.i);
      case 'down': return go(this.i + col < n ? this.i + col : col === 1 ? 0 : this.i);
      case 'left': if (col === 2) return go(this.i - 1); if (this.app.stack[this.app.stack.length - 2] instanceof CwList) this.app.pop(); return true;
      case 'right': if (col === 2) return go(this.i + 1); if (this.items[this.i][2]) this.pick(this.i); return true;
      case 'pgup': return go(this.i - 4 * col);
      case 'pgdn': return go(this.i + 4 * col);
    }
    return true;
  }
}
export const menu = (app: App, items: Item[], o: ListOpts = {}) => app.push(new CwList(app, items, o));
/** A setting: the ring in front of the one that is set moves as OK is pressed. */
export const choose = <T>(app: App, items: [string, T][], get: () => T, set: (v: T) => void) => () =>
  menu(app, items.map(([l, v]): Item => [l, () => set(v)]), { now: () => items.findIndex(([, v]) => JSON.stringify(v) === JSON.stringify(get())) });
const guard = (app: App, f: () => void) => {
  try {
    f();
  } catch (e) {
    if (e instanceof RangeError) e = new CalcError('Math');
    if (!(e instanceof CalcError)) throw e;
    app.push(new TextScreen(app, errHtml(app, e.kind)));
  }
};

interface Line {
  /** what the line is called; `text` is how it stands on the display, up to its value */
  name: string;
  text?: string;
  get?: () => string;
  put?: (v: C) => void;
  row?: { get: () => Row; put: (r: Row) => void };
  open?: () => void;
  run?: () => void;
}
const pad = (s: string, n: number) => s + '&nbsp;'.repeat(Math.max(0, n - s.length));
/** A name, its values line by line, and Execute or Confirm at the end. */
export class FormScreen implements Screen {
  i = 0;
  cls = 'dot';
  ed: Editor | null = null;
  err: CalcError | null = null;
  private top = 0;
  constructor(private app: App, private title: string, private lines: Line[], private back: () => void) {}
  /** the names of the lines, as in a list */
  get items() {
    return this.lines.map((l): [string] => [l.name]);
  }
  html() {
    if (this.err) return errHtml(this.app, this.err.kind);
    const heads = this.title ? this.title.split('<br>') : [], n = this.lines.length, k = heads.length, room = 4 - k;
    this.top = Math.max(0, Math.min(Math.max(0, n - room), Math.max(this.i - room + 1, Math.min(this.top, this.i))));
    return heads.map((t, j) => at(3, 10 + 16 * j, t)).join('') + this.lines.slice(this.top, this.top + room).map((l, j) => {
      const i = this.top + j, on = i === this.i, t = (l.text ?? l.name).replace(/&nbsp;/g, ' ').replace(/<[^>]*>/g, '');
      const v = on && this.ed ? `<span class="fe" style="width:calc(${190 - 11 * t.length}*var(--px))">${this.ed.html()}</span>` : l.row ? rowHtml(l.row.get()) : l.get?.() ?? '';
      return line(k + j, (l.run ? RUN : '') + (l.text ?? l.name) + v, { on: on && !this.ed, sub: !!l.open, i, bar: n > room });
    }).join('') + (n > room ? track(this.top / n, room / n) : '');
  }
  private commit(): boolean {
    if (!this.ed) return true;
    const l = this.lines[this.i];
    try {
      if (l.row) l.row.put(this.ed.copy());
      else if (!this.ed.empty) l.put?.(evaluate(this.ed.row, this.app.env()) as C);
      this.ed = null;
      return true;
    } catch (e) {
      if (!(e instanceof CalcError)) throw e;
      this.err = e;
      return false;
    }
  }
  act(a: string): boolean | void {
    if (this.err) return (this.err = null), true;
    const l = this.lines[this.i], n = this.lines.length;
    if (a.startsWith('tap:')) {
      if (!this.commit()) return true;
      const j = +a.slice(4), same = j === this.i;
      this.i = j;
      if (same || this.lines[j].open || this.lines[j].run) this.act('eq');
      return true;
    }
    if (this.ed && a !== 'eq' && a !== 'ac' && a !== 'back') {
      if (a === 'up' || a === 'down') {
        if (l.row) return a === 'up' ? this.ed.home() : this.ed.end(), true;
        if (!this.commit()) return true;
      } else return editKey(this.ed, a, this.app);
    }
    switch (a) {
      case 'eq':
        if (this.ed) return this.commit() && (this.i = Math.min(n - 1, this.i + 1)), true;
        if (l.open) l.open();
        else if (l.run) guard(this.app, l.run);
        else if (l.row && l.row.get().length) (this.ed = new Editor(false, l.row.get())), this.ed.home();
        else this.i = Math.min(n - 1, this.i + 1);
        return true;
      case 'ac': case 'back': if (this.ed) this.ed = null; else this.back(); return true;
      case 'up': this.i = (this.i + n - 1) % n; return true;
      case 'down': this.i = (this.i + 1) % n; return true;
      case 'right': if (l.open) l.open(); return true;
      case 'optn': return true;
    }
    if (/^[it]:|^dms/.test(a) && (l.put || l.row)) return (this.ed = new Editor(false)), editKey(this.ed, a, this.app);
    return true;
  }
}

// ── SETTINGS ──────────────────────────────────────────────────────────────
export function settings(app: App) {
  const set = <K extends keyof Setup>(k: K, l: [string, Setup[K]][]) => choose(app, l, () => (k === 'io' ? (app.io as Setup[K]) : app.set[k]), (v) => app.setup({ [k]: v } as Partial<Setup>));
  const onoff = (k: 'eng' | 'sep') => set(k, [['On', true], ['Off', false]]);
  const digits = (t: 'fix' | 'sci' | 'norm', name: string, r: [number, number]) => (): void => app.push(new DigitsScreen(app, name, 1, (n) => app.setup({ fmt: { t, n } }), r, undefined, true));
  const format = () => {
    const kinds = ['fix', 'sci', 'norm'];
    menu(app, [['Fix', digits('fix', 'Fix', [0, 9]), true], ['Sci', digits('sci', 'Sci', [0, 9]), true], ['Norm', digits('norm', 'Norm', [1, 2]), true]], { now: () => kinds.indexOf(app.set.fmt.t) });
  };
  const yes = (what: 'setup' | 'memory' | 'all') => (): void => menu(app, [['Yes', () => { if (what === 'setup') app.clearData(); app.reset(what); if (what !== 'memory') modeMenu(app); }]]);
  menu(app, [
    ['Calc Settings', () => menu(app, [
      ['Input/Output', set('io', [['MathI/MathO', 'math'], ['MathI/DecimalO', 'mathDec'], ['LineI/LineO', 'line'], ['LineI/DecimalO', 'lineDec']]), true],
      ['Angle Unit', set('angle', [['Degree', 'deg'], ['Radian', 'rad'], ['Gradian', 'gra']]), true], ['Number Format', format, true], ['Engineer Symbol', onoff('eng'), true],
      ['Fraction Result', set('frac', [['Mixed Fraction', 'abc'], ['Improp Fraction', 'dc']]), true], ['Complex Result', set('cplx', [['<i class="v">a</i>+<i class="v">b</i><i class="v">i</i>', 'rect'], ['<i class="v">r</i>∠<i class="v">θ</i>', 'polar']]), true],
      ['Decimal Mark', set('mark', [['Dot', 'dot'], ['Comma', 'comma']]), true], ['Digit Separator', onoff('sep'), true],
    ]), true],
    ['System Settings', () => menu(app, [
      ['Contrast', () => app.push(new ContrastScreen(app)), true], ['Auto Power Off', set('apo', [['10 Min.', 10], ['60 Min.', 60]]), true],
      ['MultiLine Font', set('small', [['Normal Font', false], ['Small Font', true]]), true], ['QR Code', set('qr', [['Version 3', 3], ['Version 11', 11]]), true],
    ]), true],
    ['Reset', () => menu(app, [['Settings &amp; Data', yes('setup'), true], ['Variable Memory', yes('memory'), true], ['Initialize All', yes('all'), true]]), true],
    ['Get Started', () => app.guide(), true],
  ]);
}

// ── CATALOG ───────────────────────────────────────────────────────────────
const label = (n: string) => (/^[xy][̂̄]/.test(n) || /^[ŷȳ]/.test(n) ? STAT_HTML[n] ?? n : n);
export function catalog(app: App) {
  const t = app.top, types = (l: [string, string][]): Item[] => l.map(([n, tok]) => [n, () => app.type(tok)]);
  const sub = (l: string, items: Item[], o: ListOpts = {}): Item => [l, () => menu(app, items, o), true];
  const act = (a: string) => () => app.exec(a), m = app.mode;
  const other = types([['Ans', 'Ans'], ['π', 'π'], ['<i class="v">e</i>', 'e'], ['√(', '√('], ['<sup>x</sup>√(', 'ˣ√('], ['<sup>−1</sup>', '⁻¹'], ['<sup>2</sup>', '²'], ['^(', '^('], ['−', '−'], [',', ','], ['(', '('], [')', ')']]);
  if (m === 'base') {
    const hex = 'ABCDEF'.split('');
    return menu(app, [
      sub('Base Prefix', types([['Decimal(d)', 'b:d'], ['Hexadecimal(h)', 'b:h'], ['Binary(b)', 'b:b'], ['Octal(o)', 'b:o']])),
      sub('Logic Operation', types([['Neg', 'Neg('], ['Not', 'Not('], ['and', 'and'], ['or', 'or'], ['xor', 'xor'], ['xnor', 'xnor']])),
      sub('Hex Value', types(hex.map((h) => [h, h]))), sub('Other', types([['Ans', 'Ans'], ['−', '−'], ['(', '('], [')', ')']])),
    ]);
  }
  const own: Item[] = [];
  if (m === 'stat') {
    const paired = app.statKind !== '1var', quad = app.statKind === 'quad', reg = app.statReg, s = (l: string[]): Item[] => l.map((n) => [label(n), () => app.type('s:' + n)]);
    const mean = ['x̄', 'σ²x', 'σx', 's²x', 'sx', 'n'];
    own.push(sub('Statistics', [
      sub('Summation', s(['Σx', 'Σx²', ...(paired ? ['Σy', 'Σy²', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴'] : [])])),
      sub('Mean/Var/Dev...', s([...mean, ...(paired ? ['ȳ', 'σ²y', 'σy', 's²y', 'sy'] : [])])),
      ...(paired ? [sub('Min/Max', s(['min(x)', 'max(x)', 'min(y)', 'max(y)']))] : [sub('Min/Max/Quartile', s(['min(x)', 'Q₁', 'Med', 'Q₃', 'max(x)'])), sub('Norm Dist', types([['P(', 'P('], ['Q(', 'Q('], ['R(', 'R('], ['▸t', 's:▸t']]))]),
      ...(paired && reg ? [sub('Regression', s(quad ? ['a', 'b', 'c', 'x̂1', 'x̂2', 'ŷ'] : ['a', 'b', 'r', 'x̂', 'ŷ']).map(([l, f]): Item => [/^<i|^.$/.test(l) ? `<i class="v">${l.replace(/<[^>]*>/g, '')}</i>` : l, f]))] : []),
    ]));
  }
  if (m === 'sheet') own.push(sub('Spreadsheet', [...types([['Min', 'Min('], ['Max', 'Max('], ['Mean', 'Mean('], ['Sum', 'Sum('], [':', ':'], ['$', '$']]), ['Grab', () => app.exec('grab')]]));
  if (m === 'eqn' && app.stack[0] instanceof SolverScreen) own.push(sub('Equation', types([['=', '=']])));
  if (m === 'cmplx') own.push(sub('Complex', types([['<i class="v">i</i>', 'i'], ['∠', '∠'], ['Argument', 'Arg('], ['Conjugate', 'Conjg('], ['Real Part', 'ReP('], ['Imaginary Part', 'ImP(']])));
  if (m === 'mat' || m === 'vct') {
    const k = m === 'mat' ? 'Mat' : 'Vct', names = [...'ABCD', 'Ans'].map((l): [string, string] => [k + l, k + l]);
    const calc = m === 'mat' ? types([['Determinant', 'det('], ['Transposition', 'Trn('], ['Identity', 'Identity('], ['Row Echelon', 'Ref('], ['RedRow Echelon', 'Rref('], ['Inverse Matrix', '⁻¹'], ['Matrix Squared', '²'], ['Matrix Cubed', '³']])
      : types([['Dot Product', '•'], ['Cross Product', '×'], ['Angle', 'Angle('], ['Unit Vector', 'UnitV(']]);
    own.push(sub(m === 'mat' ? 'Matrix' : 'Vector', [...types(names), sub(m === 'mat' ? 'Matrix Calc' : 'Vector Calc', calc)]));
  }
  const text = t.ed && t.ed.math === false;
  menu(app, [
    ...own,
    sub('Func Analysis', [
      ['Derivative(<span class="dx"><span>d</span><span>dx</span></span>)', act('t:diff')], ['Integration(∫)', act('t:int')],
      ...(m === 'eqn' && app.stack[0] instanceof SolverScreen ? [] : ([['Summation(Σ)', act('t:sum')]] as Item[])),
      ...(text ? [] : ([['Logarithm(log<sub><i class="v">a</i></sub><i class="v">b</i>)', act('t:logb')]] as Item[])), ...types([['Logarithm(log)', 'log('], ['Natural Logarithm', 'ln(']]),
    ]),
    sub('Probability', types([['%', '%'], ['Factorial(!)', '!'], ['Permutation(P)', 'nPr'], ['Combination(C)', 'nCr'], ['Random Number', 'Ran#'], ['Random Integer', 'RanInt#(']])),
    sub('Numeric Calc', [['Absolute Value', act('t:abs')], ...types([['Round Off', 'Rnd(']])]),
    sub('Angle/Coord/Sexa', types([['Degrees', 'ᵒ'], ['Radians', 'ʳ'], ['Gradians', 'ᵍ'], ...(/^(comp|stat|mat|vct|cmplx)$/.test(m) ? ([['Rect to Polar', 'Pol('], ['Polar to Rect', 'Rec(']] as [string, string][]) : []), ['Degs Mins Secs', '°']])),
    sub('Hyperbolic/Trig', types(['sinh', 'cosh', 'tanh', 'sinh⁻¹', 'cosh⁻¹', 'tanh⁻¹', 'sin', 'cos', 'tan', 'sin⁻¹', 'cos⁻¹', 'tan⁻¹'].map((f) => [tokenHtml(f), f + '(']))),
    sub('Engineer Symbol', types([['Milli', 'm'], ['Micro', 'μ'], ['Nano', 'n'], ['Pico', 'p'], ['Femto', 'f'], ['Kilo', 'k'], ['Mega', 'M'], ['Giga', 'G'], ['Tera', 'T'], ['Peta', 'P'], ['Exa', 'E']].map(([l, u]) => [l, 'u:' + u]))),
    sub('Sci Constants', CONST_GROUPS.map(([name, ids]) => sub(name.replace('&', '&amp;'), types(ids.map((id) => [id === 'c0' ? 'c' : CONSTS.find((c) => c.id === id)!.html, 'k:' + id])), { small: true }))),
    sub('Unit Conversions', ['Length', 'Area', 'Volume', 'Mass', 'Velocity', 'Pressure', 'Energy', 'Power', 'Temperature'].map((g) => sub(g, types(CONVS.flatMap((c, i): [string, string][] => (c.group === g ? [[`${c.from}▸${c.to}`.replace(/²/g, '<sup>2</sup>'), 'cv:' + i]] : []))), { small: true }))),
    sub('Other', text ? other : ([other[0], other[1], other[2], ['√(', act('t:sqrt')], ['<sup>x</sup>√(', act('t:root')], other[5], other[6], ['^(', act('t:pow')], ...other.slice(8)] as Item[])),
  ]);
}

// ── FORMAT, FUNCTION, VARIABLE ────────────────────────────────────────────
export function formats(app: App) {
  const s = app.top, held = s instanceof CalcScreen ? s.res : s instanceof PagesScreen ? s.value ?? null : null;
  if (!held || held.t === 'm') return;
  const z = held.t === 'c' ? held : null, one = !!z && z.im.v === 0, q = one ? asRat(z!.re) : null, a = one ? Math.abs(z!.re.v) : 0;
  const frac = !!q && q.d > 1n, cplx = !!z && (app.mode === 'cmplx' || (app.mode === 'eqn' && !one)), top = q ? (q.n < 0n ? -q.n : q.n) : 0n;
  const list: [string, string, boolean][] = [
    ['Standard', 'std', true], ['Decimal', 'dec', true], ['Prime Factor', 'fact', one && Number.isInteger(a) && a > 1 && a < 1e10], ['Rectangular Coord', 'rect', cplx], ['Polar Coord', 'polar', cplx],
    ['Improper Fraction', 'improper', frac], ['Mixed Fraction', 'mixed', frac && top > q!.d], ['ENG Notation', 'eng', one], ['Sexagesimal', 'dms', one && a < 1e7],
  ];
  menu(app, list.filter((x) => x[2]).map(([l, act]): Item => [l, () => app.exec('f:' + act)]));
}
export function functions(app: App) {
  const t = app.top;
  // inside one definition only the other function can be called
  if (t instanceof AskScreen && t.fn) {
    const o = t.fn === 'f' ? 'g' : 'f';
    return menu(app, [[`<i class="v">${o}</i>(${X})`, () => app.type(o + '(')]]);
  }
  const call = (n: 'f' | 'g'): Item => [`<i class="v">${n}</i>(${X})`, () => app.type(n + '(')];
  const canDefine = !/^(dist|ineq|base|ratio|box)$/.test(app.mode) && !(app.mode === 'eqn' && !(app.stack[0] instanceof SolverScreen));
  if (app.mode === 'base' || app.mode === 'box') return;
  menu(app, [call('f'), call('g'), ...(canDefine ? ([[`Define <i class="v">f</i>(${X})`, () => define(app, 'f')], [`Define <i class="v">g</i>(${X})`, () => define(app, 'g')]] as Item[]) : [])]);
}
function define(app: App, n: 'f' | 'g') {
  const s = new AskScreen(app, {
    fields: [{ label: `<i class="v">${n}</i>(${X})=`, expr: true, row: app.fn[n] ?? [] }],
    done: ([row]) => {
      app.fn[n] = (row as Row).length ? (row as Row) : undefined;
      app.pop();
      app.save();
      const g = app.stack[0];
      if (g instanceof TableScreen) g.fresh();
    },
  });
  s.fn = n;
  app.push(s);
}
const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'Z'];
export function variables(app: App) {
  if (app.mode === 'box' && !(app.top instanceof GridScreen)) return;
  const val = (n: string) => {
    const v = app.vars[n], one = { ...app.set, fmt: { t: 'norm' as const, n: 1 }, eng: false };
    if (!v) return '0';
    return v.im.v ? `${v.re.v ? tight(fmtNum(v.re.v, one), v.re.v) : ''}${v.im.v > 0 && v.re.v ? '+' : ''}${tight(fmtNum(v.im.v, one), v.im.v)}<i class="v">i</i>` : fmtNum(v.re.v, one);
  };
  const edit = (n: string, first = '') => {
    const s = new AskScreen(app, { fields: [{ label: `${tokenHtml(n)}=`, expr: true, row: [] }], done: ([r]) => { if ((r as Row).length) (app.vars[n] = evaluate(r as Row, app.env()) as C), app.save(); app.pop(); renew(); } });
    if (first) s.ed!.insert(first === '(−)' ? '−' : first);
    app.push(s);
  };
  const items = VARS.map((n): Item => [`${tokenHtml(n)}=${val(n)}`, () => menu(app, [['Recall', () => app.type(n)], ['Store', () => app.store(n)], ['Edit', () => (app.pop(), edit(n))]].map(([l, f]): Item => [l as string, f as () => void, l === 'Edit'])), true]);
  const renew = () => VARS.forEach((n, i) => (items[i][0] = `${tokenHtml(n)}=${val(n)}`));
  // a digit on a line starts a new value for it
  menu(app, items, { small: true, key: (a, i) => (/^i:(\d|\.|\(−\)|−)$/.test(a) ? (edit(VARS[i], a.slice(2)), true) : false) });
}

// ── TOOLS ─────────────────────────────────────────────────────────────────
export function tools(app: App) {
  const undo: Item = ['Undo', () => app.exec('undo')], s = app.top;
  if (app.mode === 'mat' || app.mode === 'vct') return matrices(app, app.mode === 'mat' ? 'Mat' : 'Vct');
  if (app.mode === 'stat' && s instanceof CalcScreen) {
    if (app.statKind === '1var') return menu(app, [['1-Var Results', () => results(app)], undo]);
    return menu(app, [['2-Var Results', () => results(app)], ['Reg Results', () => results(app, app.statKind)], ['Select Reg Type', () => regTypes(app, (k) => statCalc(app, k)), true], undo]);
  }
  if (app.mode === 'eqn' && s instanceof GridScreen && s.o.head.length < 6 && s.o.rows() === 1) return menu(app, [['Complex Roots', choose(app, [['On', true], ['Off', false]], () => app.set.roots, (v) => app.setup({ roots: v })), true]]);
  if (s instanceof CalcScreen || s instanceof SolverScreen) menu(app, [undo]);
}

// ── starting an app ───────────────────────────────────────────────────────
export function start(app: App, m: Mode) {
  if (m !== app.mode) app.leaveApp();
  app.enter(m);
  switch (m) {
    case 'stat': return app.root(new CwList(app, [['1-Variable', () => statStart(app, '1var')], ['2-Variable', () => statStart(app, 'lin')]], { root: true }));
    case 'dist': return dist(app);
    case 'sheet': return app.root(new SheetScreen(app));
    case 'table': return app.root(new TableScreen(app));
    case 'eqn': return equations(app);
    case 'ineq': return ineqs(app);
    case 'ratio': return ratios(app);
    case 'box': return box(app);
    case 'base': return app.root(new BaseScreen(app));
    default: {
      const s = new CalcScreen(app, m);
      if (m === 'mat' || m === 'vct') s.intro = `Press [TOOLS]<br>to define ${m === 'mat' ? 'Matrix' : 'Vector'}.`;
      app.root(s);
    }
  }
}
const root = (app: App, items: Item[], back?: () => void) => app.root(new CwList(app, items, { root: true, back }));
const cell = (app: App, v: number, room = 6) => tight(fmtNum(v, { ...app.set, eng: false }), v, room);
const big = (app: App, r: R) => fmtR(r, app.set, 'dec');

// ── Statistics ────────────────────────────────────────────────────────────
const REGS: [Reg, string][] = [
  ['lin', 'y=a+bx'], ['quad', 'y=a+bx+cx²'], ['log', 'y=a+b·ln(x)'], ['exp', 'y=a·<i class="v">e</i>^(bx)'], ['abexp', 'y=a·b^x'], ['pow', 'y=a·x^b'], ['inv', 'y=a+b/x'],
];
const regTypes = (app: App, go: (k: Reg) => void) => menu(app, REGS.map(([k, l]): Item => [l, () => go(k)]));
function statStart(app: App, kind: Reg) {
  if ((kind === '1var') !== (app.statKind === '1var')) app.statRows = [];
  app.statKind = kind;
  app.statReg = false;
  editor(app);
}
function editor(app: App) {
  const paired = app.statKind !== '1var', keys: (keyof StatRow)[] = ['x', ...(paired ? (['y'] as const) : []), ...(app.set.freq ? (['f'] as const) : [])];
  const rows = app.statRows, max = [160, 80, 53][keys.length - 1], names = { x: 'x', y: 'y', f: 'Freq' };
  const sort = (k: keyof StatRow, d: 1 | -1) => () => (rows.sort((a, b) => d * (a[k] - b[k])), (grid.r = 0), (grid.c = keys.indexOf(k)), app.save());
  const grid: GridScreen = new GridScreen(app, {
    kind: 'table', head: keys.map((k) => names[k]), rows: () => rows.length, max, next: 'down',
    get: (r, c) => cell(app, rows[r][keys[c]]), full: (r, c) => fmtNum(rows[r][keys[c]], app.set), value: (r, c) => (rows[r] ? cx(num(rows[r][keys[c]])) : undefined),
    put: (r, c, v) => {
      if (keys[c] === 'f' && real(v).v < 0) throw new CalcError('Argument');
      if (r >= rows.length) rows.push({ x: 0, y: 0, f: 1 });
      rows[r][keys[c]] = real(v).v;
      app.save();
    },
    del: (r) => (rows.splice(r, 1), app.save()), clear: () => {}, exit: () => start(app, 'stat'),
    done: () => rows.length && menu(app, paired
      ? [['2-Var Results', () => results(app)], ['Reg Results', () => regTypes(app, (k) => results(app, k)), true], ['Statistics Calc', () => regTypes(app, (k) => statCalc(app, k)), true]]
      : [['1-Var Results', () => results(app)], ['Statistics Calc', () => statCalc(app, '1var')]]),
    optn: () => menu(app, [
      ['Frequency', choose(app, [['On', true], ['Off', false]], () => app.set.freq, (v) => {
        if (v === app.set.freq) return;
        app.setup({ freq: v });
        app.statRows = [];
        const menus = app.stack.slice(1);
        editor(app);
        app.stack.push(...menus);
      }), true],
      ['Sort', () => menu(app, keys.flatMap((k): Item[] => [[`${k === 'f' ? 'Freq' : `<i class="v">${k}</i>`} Ascending`, sort(k, 1)], [`${k === 'f' ? 'Freq' : `<i class="v">${k}</i>`} Descending`, sort(k, -1)]])), true],
      ['Edit', () => menu(app, [['Insert Row', () => rows.length < max && grid.r < rows.length && (rows.splice(grid.r, 0, { x: 0, y: 0, f: 1 }), app.save())], ['Delete All', () => (rows.splice(0), (grid.r = grid.c = 0), app.save())]]), true],
    ]),
  });
  app.root(grid);
}
function statCalc(app: App, kind: Reg) {
  app.statKind = kind;
  app.statReg = kind !== '1var';
  const s = new CalcScreen(app, 'stat');
  s.intro = `Statistics<br>${kind === '1var' ? '1-Variable' : REGS.find((r) => r[0] === kind)![1]}`;
  s.leave = () => editor(app);
  app.root(s);
}
/** Every statistic at once, six to a page. */
class ResultScreen implements Screen {
  cls = 'dot';
  private from = 0;
  constructor(private app: App, private lines: [string, string][], private title = '') {}
  html() {
    return drawList(this.lines, this.from, this.title);
  }
  act(a: string) {
    if (a === 'down' || a === 'pgdn') this.from + 6 < this.lines.length && (this.from += 6);
    else if (a === 'up' || a === 'pgup') this.from = Math.max(0, this.from - 6);
    else if (a === 'ac' || a === 'back' || a === 'eq') this.app.pop();
    return true;
  }
}
function results(app: App, reg?: Reg) {
  guard(app, () => {
    if (!app.statRows.length) throw new CalcError('Math');
    const one = ['x̄', 'Σx', 'Σx²', 'σ²x', 'σx', 's²x', 'sx', 'n'], two = app.statKind !== '1var', o = statistics(reg ?? (two ? 'lin' : '1var'), app.statRows);
    const names = reg ? ['a', 'b', 'c', 'r'] : two ? [...one, 'ȳ', 'Σy', 'Σy²', 'σ²y', 'σy', 's²y', 'sy', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴', 'min(x)', 'max(x)', 'min(y)', 'max(y)'] : [...one, 'min(x)', 'Q₁', 'Med', 'Q₃', 'max(x)'];
    app.push(new ResultScreen(app, names.filter((k) => o[k] !== undefined && !(k === 'r' && reg === 'quad')).map((k) => [label(k), Number.isFinite(o[k]) ? fmtNum(o[k], app.set) : 'ERROR']), reg ? REGS.find((r) => r[0] === reg)![1] : ''));
  });
}
export { estimate };

// ── Distribution ──────────────────────────────────────────────────────────
type P = 'x' | 'N' | 'p' | 'μ' | 'σ' | 'λ' | 'Lower' | 'Upper' | 'Area';
const FIRST: Record<P, number> = { x: 0, N: 1, p: 0.5, μ: 0, σ: 1, λ: 1, Lower: 0, Upper: 0, Area: 0.5 };
function dist(app: App) {
  const list: { x: number; p?: number | null }[] = [], back = () => start(app, 'dist');
  const get = (k: P) => app.dist[k] ?? FIRST[k];
  const params = (name: string, ps: P[], f: (...v: number[]) => number, res: string, to: () => void, many = false) => {
    app.root(new FormScreen(app, name, [
      ...ps.map((k): Line => ({ name: k, text: `&nbsp;${pad(/^[xNp]$/.test(k) && k !== 'N' ? k : k, 5)}:`, get: () => fmtNum(get(k), app.set), put: (v) => ((app.dist[k] = real(v).v), app.save()) })),
      { name: 'Execute', run: () => {
        const v = ps.map(get);
        if (many) {
          for (const r of list) {
            try {
              r.p = f(r.x, ...v);
            } catch (e) {
              if (!(e instanceof CalcError)) throw e;
              r.p = null;
            }
          }
          return data(name, ps, f);
        }
        const r = cx(num(Number(f(...v).toPrecision(10))));
        app.remember(r);
        app.push(new PagesScreen(app, [{ label: res, v: r }]));
      } },
    ], to));
  };
  const data = (name: string, ps: P[], f: (...v: number[]) => number) => {
    const [a, b] = [name.slice(0, -3), name.slice(-2)];
    const g: GridScreen = new GridScreen(app, {
      kind: 'table', head: ['x', 'P'], rows: () => list.length, max: 45, next: 'down', side: at(107, 10, a) + at(107, 26, b),
      get: (r, c) => (c === 0 ? cell(app, list[r].x) : list[r].p === undefined ? '' : list[r].p === null ? 'ERROR' : cell(app, list[r].p!)),
      full: (r, c) => (c === 0 ? fmtNum(list[r].x, app.set) : list[r].p == null ? '' : fmtNum(Number(list[r].p!.toPrecision(10)), app.set)),
      value: (r, c) => (r < list.length ? (c === 0 ? cx(num(list[r].x)) : list[r].p != null ? cx(num(list[r].p!)) : undefined) : undefined),
      put: (r, c, v) => {
        if (c) return;
        if (r >= list.length) list.push({ x: 0 });
        list[r].x = real(v).v;
        list.forEach((q) => delete q.p);
      },
      del: (r) => (list.splice(r, 1), list.forEach((q) => delete q.p)), done: () => list.length && params(name, ps, f, '', () => data(name, ps, f), true), exit: back, clear: () => {},
      optn: () => menu(app, [['Edit', () => menu(app, [['Insert Row', () => g.r < list.length && (list.splice(g.r, 0, { x: 0 }), list.forEach((q) => delete q.p))], ['Delete All', () => (list.splice(0), (g.r = g.c = 0))]]), true]]),
    });
    app.root(g);
  };
  const one = (name: string, ps: P[], f: (...v: number[]) => number, res: string): Item => [name, () => params(name, ps, f, res, back)];
  const many = (name: string, ps: P[], f: (...v: number[]) => number): Item => [name, () => {
    const s = new CwList(app, [['List', () => data(name, ps.slice(1), f)], ['Variable', () => params(name, ps, f, 'p=', back)]], { root: true, back });
    app.root(s);
  }, true];
  root(app, [
    many('Binomial PD', ['x', 'N', 'p'], binomPd), many('Binomial CD', ['x', 'N', 'p'], (k, n, q) => cumulative((i) => binomPd(i, n, q), Math.min(k, n))),
    one('Normal PD', ['x', 'μ', 'σ'], (x, m, s) => normPd(x, s, m), 'p='), one('Normal CD', ['Lower', 'Upper', 'μ', 'σ'], (a, b, m, s) => normCd(a, b, s, m), 'p='), one('Inverse Normal', ['Area', 'μ', 'σ'], (a, m, s) => invNorm(a, s, m), '<i class="v">x</i>Inv='),
    many('Poisson PD', ['x', 'λ'], poisPd), many('Poisson CD', ['x', 'λ'], (k, l) => cumulative((i) => poisPd(i, l), k)),
  ]);
}

// ── Table ─────────────────────────────────────────────────────────────────
type TRow = { x: R; f?: R | null; g?: R | null } | null;
class TableScreen extends GridScreen {
  data: TRow[] = [];
  constructor(app: App) {
    super(app, { kind: 'table', head: [], rows: () => this.data.length, get: (r, c) => this.text(r, c, false), full: (r, c) => this.text(r, c, true), next: 'down' });
    const cols = (): ('f' | 'g')[] => ({ fg: ['f', 'g'], f: ['f'], g: ['g'] })[app.set.table] as ('f' | 'g')[];
    const o = this.o;
    const shape = () => {
      o.head = ['x', ...cols().map((k) => `${k}(x)`)];
      o.max = cols().length > 1 ? 30 : 45;
      this.c = Math.min(this.c, o.head.length - 1);
    };
    shape();
    o.value = (r, c) => {
      const v = this.at(r, c);
      return v ? cx(v) : undefined;
    };
    o.put = (r, c, v) => {
      if (c) return;
      this.data[r] = this.row(real(v));
    };
    o.del = (r) => this.data.splice(r, 1);
    o.exit = () => modeMenu(app);
    o.clear = () => {};
    o.key = (a, r, c) => {
      const up = r ? this.data[r - 1] : null, by = { 'i:+': 1, eq: 1, 'i:−': -1 }[a];
      if (c || !up || !by || (a === 'eq' && this.data[r])) return false;
      this.data[r] = this.row(add(up.x, by > 0 ? app.range[2] : neg(app.range[2])));
      this.go(1, 0);
      return true;
    };
    const range = (): void => {
      const f = (i: number, name: string): Line => ({ name, text: `&nbsp;${pad(name, 5)}:`, get: () => big(app, app.range[i]), put: (v) => ((app.range = app.range.map((x, k) => (k === i ? real(v) : x))), app.save()) });
      app.push(new FormScreen(app, 'Table Range', [f(0, 'Start'), f(1, 'End'), f(2, 'Step'), { name: 'Execute', run: () => {
        const [a, b, h] = app.range, n = h.v ? Math.floor((b.v - a.v) / h.v + 1e-9) + 1 : a.v === b.v ? 1 : 0;
        if (n < 1 || n > o.max!) throw new CalcError('Range');
        this.data = Array.from({ length: n }, (_, i) => this.row(i ? add(a, mul(h, num(i))) : a));
        this.r = this.c = 0;
        app.vars.X = cx(this.data[n - 1]!.x);
        app.save();
        app.pop();
      } }], () => app.pop()));
    };
    o.optn = () => menu(app, [
      ['Table Range', range], ['Define <i class="v">f</i>(<i class="v">x</i>)/<i class="v">g</i>(<i class="v">x</i>)', () => menu(app, [[`Define <i class="v">f</i>(${X})`, () => define(app, 'f')], [`Define <i class="v">g</i>(${X})`, () => define(app, 'g')]]), true],
      ['Table Type', choose<'f' | 'g' | 'fg'>(app, [[`<i class="v">f</i>(${X})/<i class="v">g</i>(${X})`, 'fg'], [`<i class="v">f</i>(${X})`, 'f'], [`<i class="v">g</i>(${X})`, 'g']], () => app.set.table, (v) => {
        if (v !== app.set.table) this.data = [];
        app.setup({ table: v });
        shape();
      }), true],
      ['Edit', () => menu(app, [['Insert Row', () => this.r < this.data.length && this.data.length < o.max! && this.data.splice(this.r, 0, this.row(ZERO))], ['Delete All', () => ((this.data = []), (this.r = this.c = 0))]]), true], ['Recalculate', () => this.fresh()],
    ]);
  }
  private at(r: number, c: number): R | null | undefined {
    const d = this.data[r];
    return d ? (c === 0 ? d.x : d[this.o.head[c][0] as 'f']) : undefined;
  }
  private text(r: number, c: number, full: boolean): string {
    const v = this.at(r, c);
    return v ? (full ? fmtR(v, this.app.set, this.app.set.io === 'math' ? 'std' : 'dec') : cell(this.app, v.v)) : v === null ? 'ERROR' : '';
  }
  /** what stands at the bottom when a function has no formula yet */
  html() {
    const none = this.o.head.slice(1).filter((h) => !this.app.fn[h[0] as 'f']);
    if (this.ed || this.err || !none.length || this.at(this.r, this.c)) return super.html();
    return super.html() + at(3, 58, none.map((h) => `<i class="v">${h[0]}</i>(${X})`).join('/') + ':None');
  }
  private row(x: R): TRow {
    const out: TRow = { x }, env = this.app.env();
    for (const k of ['f', 'g'] as const) {
      const node = env[k] as Node | undefined;
      if (!node) continue;
      try {
        out[k] = real(run(node, { ...env, vars: { ...env.vars, X: cx(x) } }) as C);
      } catch (e) {
        if (!(e instanceof CalcError) && !(e instanceof RangeError)) throw e;
        out[k] = null;
      }
    }
    return out;
  }
  fresh() {
    this.data = this.data.map((d) => d && this.row(d.x));
  }
}

// ── Equation, Inequality, Ratio ───────────────────────────────────────────
const blank = (r: number, c: number, v = ZERO): R[][] => Array.from({ length: r }, () => Array(c).fill(v));
const POW = ['', '', '²', '³', '⁴'];
const poly = (n: number) => (Array.from({ length: n + 1 }, (_, i) => 'abcde'[i] + (n - i ? 'x' + POW[n - i] : '')).join('+'));
const DEGREES = [2, 3, 4];
/** The page of coefficients. AC sets them all back, `back` goes to the menu before it. */
function coefficients(app: App, a: R[][], o: Partial<GridOpts> & { head: string[] }, done: () => void, back: () => void, init = ZERO) {
  app.root(new GridScreen(app, {
    kind: 'eq', rows: () => a.length, get: (r, c) => cell(app, a[r][c].v, o.kind === 'ratio' ? 6 : 8), full: (r, c) => fmtR(a[r][c], app.set, app.set.io === 'math' ? 'std' : 'dec'), value: (r, c) => cx(a[r][c]),
    put: (r, c, v) => (a[r][c] = real(v)), done: () => (guard(app, done), ((app.stack[0] as GridScreen).r = (app.stack[0] as GridScreen).c = 0)), exit: back, clear: () => (o.kind === 'ratio' ? back() : a.forEach((r) => r.fill(init))), ...o,
  }));
}
function equations(app: App) {
  const again = () => start(app, 'eqn');
  const list = (items: Item[]) => root(app, items, again);
  const simul = (n: number) => {
    const a = blank(n, n + 1), names = ['x', 'y', 'z', 't'].slice(0, n);
    coefficients(app, a, { head: [...names, '='], after: (_, c) => (c === n ? '' : names[c] + (c === n - 1 ? '=' : '')) }, () => {
      const s = solveLinear(a);
      if (typeof s === 'string') return app.push(new TextScreen(app, at(3, 10, s === 'none' ? 'No Solution' : 'Infinite<br>Solution')));
      app.push(new PagesScreen(app, s.map((r, i) => ({ label: `${names[i]}=`, v: cx(r) }))));
    }, () => list(DEGREES.map((k): Item => [`${k} Unknowns`, () => simul(k)])));
  };
  const degree = (n: number) => {
    const a = blank(1, n + 1), head = `${poly(n)}=0`;
    coefficients(app, a, { head: 'abcde'.slice(0, n + 1).split(''), title: poly(n), roots: true, after: (_, c) => (c === n ? '' : 'x' + POW[n - c]) }, () => {
      if (!a[0][0].v) throw new CalcError('Math');
      const all = solvePoly(a[0]), roots = app.set.roots ? all : all.filter((z) => z.im.v === 0);
      const pages: Page[] = roots.map((v, i) => ({ label: `x${roots.length > 1 ? '₁₂₃₄'[i] : ''}=`, v, head }));
      if (!roots.length) pages.push({ label: '', html: '', head: 'No Real Roots' });
      if (n < 4) {
        const ends = turning(a[0]);
        for (const t of ends) {
          const w = `${n === 2 ? '' : 'Local '}${t.min ? 'Min' : 'Max'} of y=${n === 2 ? poly(2) : '…'}`;
          pages.push({ label: 'x=', v: cx(t.x), head: w }, { label: 'y=', v: cx(t.y), head: w });
        }
        if (n === 3 && !ends.length) pages.push({ label: '', html: '', head: 'No Local Max/Min' });
      }
      app.push(new PagesScreen(app, pages, { roots: true }));
    }, () => list(DEGREES.map((k): Item => [poly(k), () => degree(k)])));
  };
  root(app, [
    ['Simul Equation', () => list(DEGREES.map((n): Item => [`${n} Unknowns`, () => simul(n)]))], ['Polynomial', () => list(DEGREES.map((n): Item => [poly(n), () => degree(n)]))],
    ['Solver', () => app.root(new SolverScreen(app))],
  ]);
}
/** The Solver: an equation, the letter to solve it for, a first guess, the answer. */
export class SolverScreen implements Screen {
  ed: Editor;
  err: CalcError | null = null;
  constructor(private app: App, row: Row = []) {
    this.ed = new Editor(/^math/.test(app.set.io), row);
  }
  html() {
    return this.err ? errHtml(this.app, this.err.kind) : `<div class="ex">${this.ed.html()}</div>`;
  }
  act(a: string): boolean | void {
    if (this.err) {
      const p = this.err.pos;
      this.err = null;
      if (p !== undefined && p <= this.ed.row.length) this.ed.c = { path: [], pos: p };
      return true;
    }
    if (a === 'ac') return this.ed.set([]), true;
    if (a === 'back') return start(this.app, 'eqn'), true;
    if (a !== 'eq') return a === 'optn' ? undefined : editKey(this.ed, a, this.app);
    if (this.ed.empty) return true;
    try {
      const { vars, solve } = solveFor(this.app, this.ed.copy());
      this.target(vars, solve);
    } catch (e) {
      if (!(e instanceof CalcError)) throw e;
      this.err = e;
    }
    return true;
  }
  private target(vars: string[], solve: (v: string, from: number) => { x: R; left: number }) {
    const app = this.app, row = this.ed.copy();
    const pick = new CwList(app, vars.map((v): Item => [tokenHtml(v), () => ask(v)]), { title: 'Solve Target', root: true, back: () => app.pop() });
    const ask = (v: string) => app.push(new FormScreen(app, 'Enter Initial<br>Value', [
      { name: v, text: `${tokenHtml(v)}&nbsp;=`, get: () => big(app, (app.vars[v] ?? cx(ZERO)).re), put: (z) => ((app.vars[v] = cx(real(z))), app.save()) },
      { name: 'Execute', run: () => {
        const s = solve(v, (app.vars[v] ?? cx(ZERO)).re.v);
        app.vars[v] = cx(s.x);
        app.remember(cx(s.x));
        app.push(new PagesScreen(app, [{ label: `${tokenHtml(v)}=`, v: cx(s.x), extra: ['L−R=', fmtR(num(s.left), app.set, 'dec')] }], { head: rowHtml(row), close: () => app.stack.splice(1), back: () => app.pop() }));
      } },
    ], () => app.pop()));
    app.push(pick);
  }
}
function ineqs(app: App) {
  const ops: Ineq[] = ['>', '<', '≥', '≤'], esc = (s: string) => s.replace(/</g, '&lt;');
  const signs = (n: number): void => root(app, ops.map((op): Item => [`${poly(n)}${esc(op)}0`, () => {
    const a = blank(1, n + 1), head = `${poly(n)}${esc(op)}0`;
    coefficients(app, a, { head: 'abcde'.slice(0, n + 1).split(''), title: head, after: (_, c) => (c === n ? `${esc(op)}0` : 'x' + POW[n - c]) }, () => {
      if (!a[0][0].v) throw new CalcError('Math');
      const vals: R[] = [], out = solveIneq(a[0], op, (r) => (vals.push(r), fmtR(r, app.set))), it = (s: string) => s.replace(/, /g, ',');
      if (out.length === 1 && /All|No /.test(out[0])) return app.push(new PagesScreen(app, [{ label: out[0], html: '' }]));
      let i = 0;
      const shape = solveIneq(a[0], op, () => 'abcdefgh'[i++]).join(',');
      if (app.set.io === 'math') return app.push(new PagesScreen(app, [{ label: it(shape), html: it(out.join(',')) }]));
      app.push(new TextScreen(app, at(3, 10, it(shape), 's') + vals.map((r, k) => at(3, 20 + 10 * k, `${'abcdefgh'[k]}=`, 's') + end(195, 20 + 10 * k, big(app, r), 's')).join('')));
    }, () => signs(n));
  }]), () => start(app, 'ineq'));
  root(app, DEGREES.map((n): Item => [poly(n), () => signs(n)]));
}
function ratios(app: App) {
  const go = (d: boolean) => () => {
    const a = blank(1, 3, rat(1));
    coefficients(app, a, { kind: 'ratio', head: d ? ['A', 'B', 'D'] : ['A', 'B', 'C'] }, () => {
      const [p, q, r] = a[0];
      if (!p.v || !q.v || !r.v) throw new CalcError('Math');
      app.push(new PagesScreen(app, [{ label: 'X=', v: cx(d ? div(mul(p, r), q) : div(mul(q, r), p)) }]));
    }, () => start(app, 'ratio'), rat(1));
  };
  root(app, [['A:B=X:D', go(true)], ['A:B=C:X', go(false)]]);
}

// ── Matrix and Vector ─────────────────────────────────────────────────────
type Kind = 'Mat' | 'Vct';
function matrices(app: App, k: Kind) {
  const size = (m: M | undefined) => (!m ? 'None' : k === 'Mat' ? `${m.r}×${m.c}` : String(m.c));
  menu(app, [...'ABCD'].map((l): Item => {
    const n = k + l, m = app.mats[n];
    return [`${n}:${size(m)}`, () => (m ? menu(app, [['Edit', () => editMatrix(app, n)], ['Define New', () => newMatrix(app, k, n)]]) : (app.closeMenus(), newMatrix(app, k, n))), 'stay'];
  }));
}
function newMatrix(app: App, k: Kind, name: string) {
  let r = 2, c = 2;
  const pick = (max: number, min: number, unit: string, get: () => number, set: (n: number) => void) => () =>
    menu(app, Array.from({ length: max - min + 1 }, (_, i): Item => [`${i + min} ${unit}${i + min > 1 || unit === 'Dimension' ? 's' : ''}`, () => set(i + min)]), { back: undefined });
  const confirm: Line = { name: 'Confirm', run: () => {
    app.mats[name] = mat(k === 'Vct' ? 1 : r, c, Array((k === 'Vct' ? 1 : r) * c).fill(ZERO), k === 'Vct');
    app.save();
    app.pop();
    editMatrix(app, name);
  } };
  const dim = (n: string, max: number, min: number, unit: string, get: () => number, set: (v: number) => void): Line => ({ name: n, text: `${pad(n, 12)}:`, get: () => String(get()), open: pick(max, min, unit, get, set) });
  app.push(new FormScreen(app, k === 'Mat' ? 'Matrix Size?' : 'Vector Dimension?', k === 'Mat'
    ? [dim('Rows', 4, 1, 'Row', () => r, (v) => (r = v)), dim('Columns', 4, 1, 'Column', () => c, (v) => (c = v)), confirm]
    : [dim('Dimensions', 3, 2, 'Dimension', () => c, (v) => (c = v)), confirm], () => app.pop()));
}
/** A matrix in its brackets: the editor, and what MatAns and VctAns stand on. */
export function editMatrix(app: App, name: string) {
  const m = app.mats[name]!, k: Kind = name.startsWith('Mat') ? 'Mat' : 'Vct', ans = name.endsWith('Ans'), i = (r: number, c: number) => (m.vec ? r : r * m.c + c);
  const calc = () => app.stack[0] as CalcScreen;
  const leave = (clear = false) => {
    app.pop();
    if (ans) calc().reset(clear ? [] : calc().ed.copy());
  };
  app.push(new GridScreen(app, {
    kind: 'mat', head: Array(m.vec ? 1 : m.c).fill(''), title: `${name}=`, rows: () => (m.vec ? m.c : m.r), next: 'right',
    get: (r, c) => cell(app, m.a[i(r, c)].v), full: (r, c) => fmtR(m.a[i(r, c)], app.set, app.set.io === 'math' ? 'std' : 'dec'), value: (r, c) => cx(m.a[i(r, c)]),
    put: ans ? undefined : (r, c, v) => ((m.a[i(r, c)] = real(v)), app.save()),
    done: () => leave(), exit: () => leave(), clear: () => leave(true),
    key: (a) => {
      if (!ans || !/^(i:(\+|−|×|÷|\^|²|⁻¹|ˣ√\(?)|t:(pow|frac|root))$/.test(a)) return false;
      leave(true);
      calc().ed.set([name]);
      if (a === 't:root') a = 'i:ˣ√(';
      calc().act(a);
      return true;
    },
    optn: () => menu(app, [[k === 'Mat' ? 'Define Matrix' : 'Define Vector', () => (leave(), matrices(app, k))], ['Store', () => menu(app, [...'ABCD'].filter((l) => k + l !== name).map((l): Item => [k + l, () => {
      app.mats[k + l] = { ...m, a: [...m.a] };
      app.save();
      leave();
      editMatrix(app, k + l);
    }])), true]]),
  }));
}

// ── Math Box ──────────────────────────────────────────────────────────────
const DIE = '<svg class="bi" viewBox="0 0 11 11"><path d="M1.500 1.500h8v8h-8z" class="o"/><path d="M3 3h2v2H3zM6 6h2v2H6zM1 1h1v1H1z"/></svg>';
const COIN = '<svg class="bi" viewBox="0 0 11 11"><path d="M4.500 .5C2 .5 1.500 3 1.500 5.500S2 10.500 4.500 10.500 7.500 8 7.500 5.500 7 .5 4.500 .5M6 .5C8.500 .5 9.500 3 9.500 5.500S8.500 10.500 6 10.500M4.500 3v5" class="o"/></svg>';
/** The same numbers for everyone who picks the same line of Same Result. */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
function box(app: App) {
  const again = () => start(app, 'box');
  const game = (coin: boolean) => () => {
    let k = 1, n = 5, same = 0;
    const name = coin ? 'Coins' : 'Dice', back = again;
    const form: Line[] = [
      { name, text: `${pad(name, 12)}:`, get: () => String(k), open: () => menu(app, [1, 2, 3].map((i): Item => [coin ? `${i} Coin${i > 1 ? 's' : ''}` : `${i} ${i > 1 ? 'Dice' : 'Die'}`, () => (k = i)])) },
      { name: 'Attempts', text: `${pad('Attempts', 12)}:`, get: () => String(n), open: () => {
        let v = n;
        const f = new FormScreen(app, '', [{ name: 'Attempts', text: 'Attempts:', get: () => fmtNum(v, app.set), put: (z) => (v = real(z).v) }, { name: 'Confirm', run: () => {
          if (!Number.isInteger(v) || v < 1 || v > 250) throw new CalcError('Range');
          n = v;
          app.pop();
        } }], () => app.pop());
        app.push(f);
      } },
      { name: 'Same Result', text: 'Same Result&nbsp;:', get: () => (same ? `#${same}` : 'Off'), open: () => menu(app, ['Off', '#1', '#2', '#3'].map((l, i): Item => [l, () => (same = i)])) },
      { name: 'Execute', run: () => {
        const rnd = same ? dice(same * 1009 + k * 31 + n * 7 + (coin ? 5 : 0)) : Math.random;
        const all = Array.from({ length: n }, () => Array.from({ length: k }, () => Math.floor(rnd() * (coin ? 2 : 6)) + (coin ? 0 : 1)));
        app.push(new RollScreen(app, coin, () => app.push(kinds)));
        const kinds: CwList = new CwList(app, [['List', () => list(all)], ['Relative Freq', () => (coin || k !== 2 ? freq(all, false) : app.push(new CwList(app, [['Sum', () => freq(all, false)], ['Difference', () => freq(all, true)]], { root: true, back: () => app.pop() }))), !coin && k === 2]], { title: 'Result Type', root: true, back: () => app.pop() });
      } },
    ];
    const sum = (r: number[]) => r.reduce((a, b) => a + b, 0), side = at(107, 10, 'Attempts') + at(107, 26, '0');
    const show = (o: Partial<GridOpts> & Pick<GridOpts, 'head' | 'get' | 'rows'>) => app.push(new GridScreen(app, { kind: 'table', side: side.replace('>0<', `>${n}<`), exit: () => app.pop(), clear: () => {}, done: () => {}, ...o }));
    const list = (all: number[][]) => {
      const head = [...'ABC'].slice(0, k).concat(coin ? (k > 1 ? ['●'] : []) : k === 1 ? [] : k === 2 ? ['Sum', 'Diff'] : ['Sum']);
      const get = (r: number, c: number) => (c < k ? (coin ? (all[r][c] ? '●' : '○') : String(all[r][c])) : String(c === k ? sum(all[r]) : Math.abs(all[r][0] - all[r][1])));
      show({ head, get, rows: () => all.length, widths: head.map(() => (head.length > 3 ? 26 : 30)), full: (r, c) => (coin && c < k ? '' : get(r, c)), ...(head.length > 3 ? { side: '' } : {}) });
    };
    const freq = (all: number[][], diff: boolean) => {
      const f = (r: number[]) => (diff ? Math.abs(r[0] - r[1]) : sum(r)), low = coin || diff ? 0 : k, high = coin ? k : diff ? 5 : 6 * k, c = Array(high - low + 1).fill(0) as number[];
      all.forEach((r) => c[f(r) - low]++);
      const name = coin ? 'Side' : diff ? 'Diff' : 'Sum', first = (r: number) => (coin ? (k === 1 ? (r ? '○' : '●') : `●×${r}`) : String(low + r)), at2 = (r: number) => (coin && k === 1 ? c[1 - r] : c[r]);
      show({ label: null, head: [name, 'Freq', 'Rel Fr'], widths: [30, 30, 42], rows: () => c.length, get: (r, q) => (q === 0 ? first(r) : q === 1 ? String(at2(r)) : cell(app, at2(r) / n)), full: (r, q) => (q === 2 ? big(app, rat(at2(r), n)) : ''), value: (r, q) => (q === 2 ? cx(rat(at2(r), n)) : undefined) });
      (app.top as GridScreen).c = 2;
    };
    app.root(new FormScreen(app, '', form, back));
  };
  root(app, [[DIE + 'Dice Roll', game(false)], [COIN + 'Coin Toss', game(true)]]);
}
/** The moment in which the dice roll or the coins fly. */
class RollScreen implements Screen {
  cls = 'dot';
  private done = false;
  constructor(private app: App, private coin: boolean, private next: () => void) {
    setTimeout(() => this.go(), 900);
  }
  private go() {
    if (this.done || this.app.top !== this) return;
    this.done = true;
    this.app.pop();
    this.next();
    this.app.draw();
  }
  html() {
    return `<div class="roll">${(this.coin ? COIN : DIE).repeat(3)}</div>`;
  }
  act(a: string) {
    if (a === 'ac' || a === 'back') (this.done = true), this.app.pop();
    return true;
  }
}
export { fill };
