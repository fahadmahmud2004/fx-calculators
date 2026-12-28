// What the LCD can show. Each screen draws itself and answers to key actions;
// app.ts keeps them on a stack.
import { CalcError, cabs, cadd, carg, cdiv, cmul, csub, cx, isInt, num, type C, type R } from './num';
import { bracket, evaluate, parse, run, varsIn, VARS, type Item, type M, type Node, type Row, type TplKind, type V } from './eval';
import { Editor, rowHtml, tokenHtml } from './editor';
import { esc, fmtC, fmtR, fmtV, hasExact, isMath, type View } from './format';
import { evalBase, fmtBase, newton, type Base } from './tools';
import { at, drawGrid, drawList, end, line, WARN } from './cwdraw';
import { drawEs } from './esdraw';
import type { App } from './app';
import type { Key } from './models';

export interface Screen {
  /** which mode's options apply */
  html(): string;
  act(a: string, key?: Key): boolean | void;
  ind?: string;
  ed?: Editor | null;
  cls?: string;
  over?: boolean;
  /** menus leave the status row empty */
  bare?: boolean;
}
/** The error messages, in each machine's own words. */
export function errHtml(app: App, kind: string): string {
  if (app.model.id === '991cw') return at(3, 10, /^(Cannot Solve|Time Out)$/.test(kind) ? kind : kind === 'Undefined' ? 'Not Defined' : `${kind} ERROR`) + WARN + line(3, 'Back', { on: true });
  if (kind === 'Insufficient MEM') return '<div class="er"><b>Insufficient MEM</b></div>';
  const ms = app.model.id === '100ms', es = app.model.id === '991es';
  const name = kind === 'Cannot Solve' ? (app.hi ? 'Cannot Solve' : "Can't Solve") : `${ms && kind === 'Syntax' ? 'Syntax' : ms && kind === 'Argument' ? 'Arg' : ms && kind === 'Dimension' ? 'Dim' : kind} ERROR`;
  return `<div class="er"><b>${name}</b>${ms ? '' : app.hi ? '<span>[AC]&nbsp;&nbsp;:Cancel</span><span>[◀][▶]:Goto</span>' : '<span>[AC]&nbsp; :Cancel</span><span>[◀][▶]:Goto</span>'}</div>`;
}
const arrows = (up: boolean, dn: boolean) => `${dn ? '▼' : ''}${up ? '▲' : ''}`;

/** Keys that type or move within an input line. */
export function editKey(ed: Editor, a: string, app: App): boolean {
  // on the CW the ×10 key sets up a power to fill in
  if (a === 'i:×₁₀' && ed.math && app.model.id === '991cw') return ed.insert('×', '1', '0'), ed.tpl('pow'), true;
  if (a.startsWith('i:')) {
    const t = a.slice(2);
    if (t === '(−)') ed.insert('−');
    else ed.insert(t);
    return true;
  }
  if (a.startsWith('t:')) {
    const k = a.slice(2);
    if (k === 'cbrt') ed.math ? ed.tpl('root', [['3']]) : ed.insert('∛(');
    else if (k === 'pow10') ed.insert('1', '0'), ed.tpl('pow');
    else if (k === 'powe') ed.insert('e'), ed.tpl('pow');
    else if (k === 'root' && !ed.math) ed.insert('ˣ√(');
    else ed.tpl(k as TplKind);
    return true;
  }
  switch (a) {
    case 'left': if (!ed.left()) ed.end(); return true;
    case 'right': if (!ed.right()) ed.home(); return true;
    case 'up': case 'down': return ed.vertical(a);
    case 'del': ed.del(); return true;
    case 'ins': ed.math ? (ed.wrap = !ed.wrap) : (ed.over = !ed.over); return true;
    case 'undo': ed.undo(); return true;
    case 'next': case 'prev': ed.out(a === 'next'); return true;
    case 'pgup': ed.home(); return true;
    case 'pgdn': ed.end(); return true;
    case 'dms': ed.insert('°'); return true;
  }
  return false;
}
const CONTINUES = /^i:(\+|−|×|÷|÷R|nPr|nCr|∠|•|²|³|⁻¹|!|%|\^|ˣ√\(?|and|or|xor|xnor|ᵒ|ʳ|ᵍ|cv:.*|u:.*|▸.*|s:(x̂|ŷ|x̂1|x̂2|▸t)|⌟|×₁₀)$/;

/** What a value can be turned into from the FORMAT menu of the CW. */
interface Shown { view: View; shiftE?: number; want?: 'polar' | 'rect'; engs?: boolean }
function convert(s: Shown, app: App, to: string) {
  s.shiftE = undefined;
  s.engs = to === 'eng';
  if (to === 'polar' || to === 'rect') s.want = to;
  else if (to === 'eng') (s.view = 'dec'), (s.shiftE = app.set.eng ? -1 : 0);
  else if (to === 'improper' || to === 'mixed') s.view = (to === 'mixed') === (app.set.frac === 'abc') ? 'std' : 'mixed';
  else s.view = to as View;
}
/** ▶ and ◀ move the decimal point three places while these two marks are lit. */
const MARKS = '<svg class="en" viewBox="0 0 9 12"><path d="M0 0v6L9 3zM9 6.500v5L1 9z"/></svg>';
interface Hist { row: Row; v?: V; view?: View; want?: 'polar' | 'rect' }

/** the 100MS asks for the variables as they stand in the sum */
const inOrder = (vars: string[], row: Row) => [...vars].sort((a, b) => row.indexOf(a) - row.indexOf(b));

/** The main calculation screen; matrix, vector, complex and statistics modes use it too. */
export class CalcScreen implements Screen {
  ed: Editor;
  res: V | null = null;
  err: CalcError | null = null;
  view: View = 'std';
  shiftE: number | undefined;
  want?: 'polar' | 'rect';
  note = '';
  /** the CW's ENG Conversion Mode, and how the answer stood before a conversion */
  engs = false;
  private plain: Shown = { view: 'std' };
  /** the first sum still on the display of the CW in line mode */
  private from = 0;
  /** where back goes from an empty line */
  leave?: () => void;
  hist: Hist[] = [];
  at = 0;
  queue: Node[] = [];
  again: (() => void) | null = null;
  /** what the display says before anything is typed */
  intro = '';
  /** 100MS: which half of a complex answer shows, and the first number of A×B% */
  imag = false;
  private pct: C | null = null;
  /** 100MS: of a sum with colons only the part just worked out is on the display */
  private parts: Row[] = [];
  constructor(public app: App, public mode = 'comp') {
    this.ed = new Editor(isMath(app.set) && app.model.id !== '100ms');
  }
  get ind() {
    if (this.app.model.id === '991cw' && !/^(comp|cmplx)$/.test(this.mode)) return '';
    const last = this.app.model.id === '991cw' && !!this.res && this.at === this.hist.length - 1;
    const up = last || this.at > 0 || (!this.res && this.hist.length > 0), dn = this.at < this.hist.length - 1 && !!this.res;
    const ri = this.app.model.id === '100ms' && this.res?.t === 'c' && this.res.im.v !== 0;
    return `${ri ? 'R⇔I ' : ''}${arrows(up, dn)}${this.queue.length ? ' Disp' : ''}`;
  }
  html() {
    const ms = this.app.model.id === '100ms';
    if (this.err) {
      return errHtml(this.app, this.err.kind);
    }
    const note = this.note ? `<span class="nt">${this.note}</span>` : '';
    let v = this.res;
    const part = ms && v && this.parts.length > 1 ? this.parts[this.parts.length - 1 - this.queue.length] : null;
    if (ms && v?.t === 'p') v = cx(v.a);
    if (ms && v?.t === 'c' && v.im.v !== 0) {
      const polar = (this.want ?? this.app.set.cplx) === 'polar';
      const part = polar ? (this.imag ? carg(v, this.app.set.angle) : cabs(v)) : this.imag ? v.im : v.re;
      return `<div class="ex">${this.ed.html(false)}</div><div class="an">${this.imag && polar ? '<small>∠</small>' : ''}${fmtR(part, this.app.set, this.view, this.shiftE)}${this.imag && !polar ? '<small>i</small>' : ''}</div>`;
    }
    if (!v && this.intro && this.ed.empty && !this.note) return `<div class="ex">${this.ed.html()}</div><div class="an two">${this.intro}</div>`;
    if (this.app.hi && !this.ed.math) return this.lines(v, note);
    const ans = v ? fmtV(v, this.app.set, this.view, this.want, this.shiftE) + (this.engs ? MARKS : '') : ms ? '0.' : '';
    return `<div class="ex">${part ? rowHtml(part) : this.ed.html(!this.res)}${note}</div><div class="an">${ans}</div>`;
  }
  /** The ClassWiz on one line writes the answer right under its sum, and the CW keeps the sums before it as well. */
  private lines(v: V | null, note: string): string {
    const s = this.app.set, ans = (x: V, h: Shown) => {
      const p = x.t === 'c' && x.im.v ? fmtC(x, s, h.view, h.want, h.shiftE).match(/^(.*?)([+−∠](?:(?!<sup>)[^+−∠])*<i class="im">i<\/i>|∠.*)$/) : null;
      const parts = x.t === 'p' ? fmtV(x, s, h.view).split(/,(?= |<|r|θ)\s*/) : p && p[1] ? [p[1], p[2]] : [fmtV(x, s, h.view, h.want, h.shiftE)];
      return parts.map((t, i) => `<div class="lr">${t}${h.engs && i === parts.length - 1 ? MARKS : ''}</div>`).join('');
    };
    const past = this.app.model.id === '991cw' ? this.hist.slice(this.from, v ? this.at : undefined).slice(-3) : [];
    return `<div class="lns${s.small ? ' tn' : ''}">${past.map((h) => `<div class="le">${rowHtml(h.row)}</div>${h.v ? ans(h.v, { view: h.view ?? 'std', want: h.want }) : ''}`).join('')}<div class="le">${this.ed.html(!v)}${note}</div>${v ? ans(v, this) : ''}</div>`;
  }
  reset(row: Row = []) {
    this.res = this.err = null;
    this.engs = false;
    this.note = '';
    this.view = 'std';
    this.shiftE = this.want = undefined;
    this.queue = [];
    this.parts = [];
    this.again = this.pct = null;
    this.imag = false;
    this.ed.math = isMath(this.app.set) && this.app.model.id !== '100ms';
    this.ed.set(row);
    this.at = this.hist.length;
  }
  /** Puts a value on the display and into Ans. */
  show(v: V, row: Row, note = '', keep = true) {
    this.res = v;
    this.note = note;
    const io = this.app.set.io;
    // on one line, a fraction is only the answer when a fraction was typed
    this.view = io === 'mathDec' || io === 'lineDec' || (io === 'line' && !row.includes('⌟')) ? 'dec' : 'std';
    this.shiftE = undefined;
    this.engs = false;
    this.plain = { view: this.view, want: this.want };
    this.app.remember(v);
    if (keep) {
      this.hist.push({ row, v, view: this.view, want: this.want });
      if (this.hist.length > 30) this.hist.shift(), (this.from = Math.max(0, this.from - 1));
      this.at = this.hist.length - 1;
    }
    // a matrix has a screen of its own
    if (v.t === 'm' && this.app.model.id !== '100ms') {
      this.hist.pop();
      this.res = null;
      this.app.matrix(v.vec ? 'VctAns' : 'MatAns');
    }
  }
  fail(e: unknown) {
    if (!(e instanceof CalcError)) {
      if (!(e instanceof RangeError)) throw e;
      e = new CalcError('Math');
    }
    this.err = e as CalcError;
    this.res = null;
  }
  compute(view?: View): V | null {
    const row = this.ed.copy();
    if (!row.length) return null;
    try {
      const env = this.app.env(this.mode);
      const nodes = parse(row, env);
      if (nodes.some((n) => n.t === 'set')) throw new CalcError('Syntax');
      this.queue = nodes.slice(1);
      this.parts = row.reduce<Row[]>((p, x) => (x === ':' ? p.push([]) : p[p.length - 1].push(x), p), [[]]);
      const v = nodes.length === 1 ? evaluate(row, env) : run(nodes[0], env);
      this.want = env.want;
      const seen = this.app.hi ? bracket(row) : row;
      if (seen.length !== row.length) this.ed.set(seen);
      this.show(v, seen);
      if (row.includes('°') && v.t === 'c' && v.im.v === 0) this.view = 'dms';
      if (view) this.view = view;
      this.plain = { view: this.view, want: this.want };
      return v;
    } catch (e) {
      this.fail(e);
      return null;
    }
  }
  /** SHIFT = on the 100MS works the sum out as a percentage. */
  private percent() {
    const row = this.ed.copy();
    if (!row.length) return;
    try {
      const env = this.app.env(this.mode), n = parse(row, env)[0];
      if (n.t !== 'bin' || !/^[+−×÷]$/.test(n.op)) throw new CalcError('Syntax');
      const a = run(n.a, env), b = run(n.b, env), c100 = cx(num(100));
      if (a.t !== 'c' || b.t !== 'c') throw new CalcError('Math');
      const v = n.op === '×' ? cdiv(cmul(a, b), c100) : n.op === '÷' ? cmul(cdiv(a, b), c100) : cmul(cdiv((n.op === '+' ? cadd : csub)(a, b), b), c100);
      this.show(v, [...row, '%']);
      this.view = 'dec';
      this.pct = n.op === '×' ? a : null;
    } catch (e) {
      this.fail(e);
    }
  }
  /** What only the CW does. */
  private cw(a: string): boolean {
    if (this.engs) {
      if (a === 'left' || a === 'right') return (this.shiftE! += a === 'right' ? -1 : 1), true;
      if (/^(ac|back|eq)$/.test(a)) return (this.engs = false), true;
    }
    if (a === 'ac') this.from = this.hist.length;
    if (a.startsWith('f:')) return this.res && convert(this, this.app, a.slice(2)), true;
    if (a === 'back') {
      if (this.res) this.reset(this.ed.copy());
      else if (this.ed.empty) this.leave?.();
      return true;
    }
    if (!this.res) return false;
    // EXE takes a conversion back before it works the sum out again
    if (a === 'eq' && !this.queue.length && (this.view !== this.plain.view || this.want !== this.plain.want || this.shiftE !== undefined)) return Object.assign(this, { want: undefined, shiftE: undefined }, this.plain), true;
    if (a === 'pgup' || a === 'pgdn') return this.reset(this.ed.copy()), a === 'pgup' && this.ed.home(), true;
    return false;
  }
  private single(): R | null {
    return this.res?.t === 'c' && this.res.im.v === 0 ? this.res.re : null;
  }
  act(a: string): boolean | void {
    // ENG is the key of i in the Complex mode, and of ∠ with SHIFT on the EX
    if (this.app.mode === 'cmplx' && !this.err && (a === 'eng' || (a === 'engl' && this.app.model.id === '991ex'))) a = a === 'eng' ? 'i:i' : 'i:∠';
    if (this.app.hi && a === 't:abs' && /^(mat|vct)$/.test(this.mode)) a = 'i:Abs(';
    if (this.err) {
      const cw = this.app.model.id === '991cw';
      if (a === 'ac' && !cw) this.reset();
      else if (a === 'left' || a === 'right' || a === 'back' || (cw && (a === 'eq' || a === 'ac'))) {
        const p = this.err.pos;
        this.err = null;
        this.ed.end();
        if (p !== undefined && p <= this.ed.row.length) this.ed.c = { path: [], pos: p };
      }
      return true;
    }
    if (this.app.model.id === '991cw' && this.cw(a)) return true;
    if (a === 'ac') return this.reset(), true;
    if (a === 'eq' || a === 'approx') {
      if (this.queue.length) {
        const n = this.queue.shift()!;
        try {
          this.show(run(n, this.app.env(this.mode)), this.ed.copy());
        } catch (e) {
          this.fail(e);
        }
      } else if (this.again && this.res) this.again();
      else this.compute(a === 'approx' ? 'dec' : undefined);
      return true;
    }
    if (a === 'pct') return this.percent(), true;
    if (this.res) {
      const one = this.single();
      if (this.pct && (a === 'i:+' || a === 'i:−') && this.res.t === 'c') {
        const v = (a === 'i:+' ? cadd : csub)(this.pct, this.res);
        this.pct = null;
        return this.show(v, [...this.ed.copy(), a.slice(2)]), true;
      }
      switch (a) {
        case 'ri': this.imag = !this.imag; return true;
        case 'copy': {
          // the sums up to this one, joined with colons
          const rows = this.hist.slice(this.at).map((h) => h.row);
          this.reset(rows.flatMap((r, i) => (i ? [':', ...r] : r)));
          return true;
        }
        case 'sd':
          if (this.view !== 'std') this.view = 'std';
          else if (this.res.t !== 'c' || hasExact(this.res.re, this.app.set) || hasExact(this.res.im, this.app.set)) this.view = 'dec';
          this.shiftE = undefined;
          return true;
        case 'mixed': this.view = this.view === 'mixed' ? 'std' : 'mixed'; return true;
        case 'dms': if (one) this.view = this.view !== 'dms' ? 'dms' : this.plain.view !== 'dms' ? this.plain.view : isMath(this.app.set) ? 'std' : 'dec'; return true;
        case 'fact':
          if (one && isInt(one) && Math.abs(one.v) > 1 && Math.abs(one.v) < 1e10) this.view = this.view === 'fact' ? 'std' : 'fact';
          return true;
        case 'eng': case 'engl':
          if (this.res.t !== 'c') return true;
          this.view = 'dec';
          this.shiftE = this.shiftE === undefined ? (a === 'eng' ? 0 : 1) : this.shiftE + (a === 'eng' ? -1 : 1);
          return true;
        case 'polar': case 'rect': this.want = a; return true;
        case 'std': case 'dec': this.view = a; this.shiftE = undefined; return true;
        case 'left': case 'right': {
          if (this.app.wide) return (this.app.pan += a === 'right' ? 1 : -1), true;
          const r = this.ed.copy();
          this.reset(r);
          a === 'right' ? this.ed.home() : this.ed.end();
          return true;
        }
        case 'up': case 'down': return this.browse(a === 'up' ? -1 : 1), true;
        case 'del': return this.reset(this.ed.copy()), true;
      }
      if (a === 'i:⌟') return this.act('sd') as true;
      if (/^[it]:/.test(a)) {
        const go = CONTINUES.test(a) || a === 't:pow';
        const m = this.res.t === 'm' ? (this.res.vec ? 'VctAns' : 'MatAns') : 'Ans';
        this.reset(go ? [m] : []);
      }
    }
    if (a === 'ri' || a === 'copy') return true;
    if (a === 'm+' || a === 'm-') {
      const v = this.res ?? this.compute();
      if (v && v.t === 'c') {
        this.app.vars.M = (a === 'm+' ? cadd : csub)(this.app.vars.M ?? cx(num(0)), v);
        this.note = a === 'm+' ? 'M+' : 'M−';
        this.app.save();
      }
      return true;
    }
    if (a === 'calc') return this.calc(), true;
    if (a === 'solve') return this.solve(), true;
    if (a === 'up' && !this.ed.c.path.length) return this.browse(-1), true;
    if (a === 'x') a = 'i:X';
    return editKey(this.ed, a, this.app);
  }
  store(name: string) {
    const v = this.res ?? this.compute();
    if (!v) return;
    if (v.t !== 'c') return this.fail(new CalcError('Math'));
    this.app.vars[name] = v;
    this.note = '→' + tokenHtml(name);
    this.app.save();
  }
  browse(d: number) {
    const i = Math.max(0, Math.min(this.hist.length - 1, this.at + d)), h = this.hist[i];
    if (!h) return;
    this.reset(h.row);
    this.at = i;
    this.res = h.v ?? null;
    this.view = h.view ?? 'std';
    this.want = h.want;
  }
  private calc() {
    const row = this.ed.copy();
    if (!row.length) return;
    const vars = this.app.model.id === '100ms' ? inOrder(varsIn(row), row) : varsIn(row);
    const go = () => {
      try {
        const env = this.app.env(this.mode);
        const nodes = parse(row, env);
        const n = nodes[0];
        this.queue = nodes.slice(1);
        const v = run(n, env);
        if (n.t === 'set' && v.t === 'c') this.app.vars[n.n] = v;
        this.want = env.want;
        this.show(v, row, '', true);
        this.again = ask;
      } catch (e) {
        this.fail(e);
      }
    };
    const ask = () => {
      if (!vars.length) return go();
      this.app.push(new AskScreen(this.app, {
        head: rowHtml(row), one: true,
        fields: vars.map((v) => ({ label: this.app.hi ? tokenHtml(v) + ' =' : `${tokenHtml(v)}?`, init: this.app.vars[v] ?? cx(num(0)) })),
        done: (vals) => {
          vars.forEach((v, i) => (this.app.vars[v] = vals[i] as C));
          this.app.save();
          this.app.pop();
          go();
        },
      }));
    };
    try {
      parse(row, this.app.env(this.mode));
      ask();
    } catch (e) {
      this.fail(e);
    }
  }
  private solve() {
    let row = this.ed.copy();
    if (!row.length || this.mode !== 'comp') return;
    const ms = this.app.model.id === '100ms';
    // "Y=X+5,Y" names the unknown on the ES PLUS
    let ask1 = '';
    const tail = row.length > 2 && row[row.length - 2] === ',' ? row[row.length - 1] : '';
    if (!this.app.hi && !ms && typeof tail === 'string' && VARS.includes(tail)) (ask1 = tail), (row = row.slice(0, -2));
    const at = row.indexOf('=');
    const L = at < 0 ? row : row.slice(0, at), R0: Row = at < 0 ? ['0'] : row.slice(at + 1);
    const all = [...new Set([...varsIn(L), ...varsIn(R0), ...(at === 1 && VARS.includes(L[0] as string) ? [L[0] as string] : [])])];
    try {
      const env = this.app.env('comp');
      const [l] = parse(L, env), [r] = parse(R0, env);
      let unknown = ask1 || (all.includes('X') ? 'X' : all[all.length - 1]);
      if (!unknown || !all.includes(unknown)) throw new CalcError('Variable');
      // the ClassWiz lists x first and solves for the highlighted one; the others ask for the unknown last
      const vars = this.app.hi ? [...all].sort((a, b) => (a === 'X' ? -1 : b === 'X' ? 1 : 0)) : ms ? inOrder(all, row) : [...all.filter((v) => v !== unknown), unknown];
      const ask = () =>
        this.app.push(new AskScreen(this.app, {
          head: rowHtml(row), one: true, pick: this.app.hi, key: ms,
          fields: vars.map((v) => ({ label: this.app.hi ? tokenHtml(v) + ' =' : v === unknown && this.app.model.id === '991es' ? `Solve for ${tokenHtml(v)}` : `${tokenHtml(v)}?`, init: this.app.vars[v] ?? cx(num(0)) })),
          done: (vals, i) => {
            if (this.app.hi || ms) unknown = vars[i];
            vars.forEach((v, i) => (this.app.vars[v] = vals[i] as C));
            this.app.pop();
            {
              try {
                const e = this.app.env('comp'), sc = { ...e, vars: { ...e.vars } };
                const f = (x: number) => {
                  sc.vars[unknown] = cx({ v: x });
                  const p = run(l, sc), q = run(r, sc);
                  if (p.t !== 'c' || q.t !== 'c' || p.im.v || q.im.v) throw new CalcError('Math');
                  return p.re.v - q.re.v;
                };
                const s = newton(f, (vals[vars.indexOf(unknown)] as C).re.v);
                this.app.vars[unknown] = cx(s.x);
                this.app.remember(cx(s.x));
                this.app.save();
                this.app.push(new PagesScreen(this.app, [{ label: tokenHtml(unknown) + '=', v: cx(s.x), extra: ['L−R=', fmtR(num(s.left), this.app.set)] }], { head: rowHtml(row), again: ask }));
              } catch (e) {
                this.fail(e);
              }
            }
          },
        }));
      ask();
    } catch (e) {
      this.fail(e);
    }
  }
}

/** An equation for the Solver of the CW: its letters, x first, and the search from a first guess. */
export function solveFor(app: App, row: Row) {
  const k = row.indexOf('='), L = k < 0 ? row : row.slice(0, k), R0: Row = k < 0 ? ['0'] : row.slice(k + 1);
  if (!L.length || !R0.length) throw new CalcError('Syntax');
  const env = app.env('comp'), [l] = parse(L, env), [r] = parse(R0, env);
  const vars = [...new Set([...varsIn(L), ...varsIn(R0), ...(k === 1 && VARS.includes(L[0] as string) ? [L[0] as string] : [])])].filter((v) => !/Ans/.test(v)).sort((a, b) => (a === 'X' ? -1 : b === 'X' ? 1 : a < b ? -1 : 1));
  if (!vars.length) throw new CalcError('Variable');
  const solve = (v: string, from: number) => {
    const e = app.env('comp'), sc = { ...e, vars: { ...e.vars } };
    return newton((x) => {
      sc.vars[v] = cx({ v: x });
      const p = run(l, sc), q = run(r, sc);
      if (p.t !== 'c' || q.t !== 'c' || p.im.v || q.im.v) throw new CalcError('Math');
      return p.re.v - q.re.v;
    }, from);
  };
  return { vars, solve };
}

export interface Field { label: string; init?: V; row?: Row; expr?: boolean }
interface AskOpts {
  head?: string;
  fields: Field[];
  done: (vals: (V | Row)[], at: number) => void;
  cancel?: () => void;
  optn?: () => void;
  raw?: boolean;
  /** one value at a time under the expression, instead of a list */
  one?: boolean;
  /** 100MS: = only goes on to the next one, and SHIFT SOLVE starts the search for the one on the display */
  key?: boolean;
  /** = on any line runs it (SOLVE), not just on the last */
  pick?: boolean;
}
/** Asks for one or more values, or for a formula such as f(x). */
export class AskScreen implements Screen {
  /** which function this defines, on the CW */
  fn?: 'f' | 'g';
  i = 0;
  ed: Editor | null = null;
  vals: (V | Row)[];
  err: CalcError | null = null;
  constructor(private app: App, private o: AskOpts) {
    this.vals = o.fields.map((f) => f.row ?? f.init ?? cx(num(0)));
    if (!app.hi) this.o.one = true;
    this.open();
  }
  private open() {
    const f = this.o.fields[this.i];
    // what stands on a line of the spreadsheet's dialogs is dark until something else is typed
    this.ed = f.expr && !(this.o.raw && this.app.hi) ? new Editor(isMath(this.app.set) && this.app.model.id !== '100ms', this.vals[this.i] as Row) : null;
  }
  get ind() {
    return this.o.fields.length > 1 ? arrows(this.i > 0, this.i < this.o.fields.length - 1) : '';
  }
  html() {
    if (this.err) return errHtml(this.app, this.err.kind);
    const hi = this.app.hi, f = this.o.fields, c = f[this.i];
    const val = (v: V | Row, x: Field) => (x.expr ? rowHtml(v as Row) : fmtV(v as V, this.app.set, 'dec'));
    if (c.expr && (this.o.one || f.length === 1 || !this.o.head)) return `<div class="ex">${c.label}${this.ed ? this.ed.html() : ''}</div>`;
    if (this.o.one) {
      if (!hi) return `<div class="ex">${c.label}${this.ed ? '' : ''}</div><div class="an">${this.ed ? this.ed.html() : val(this.vals[this.i], c)}</div>`;
      return `<div class="ex">${this.o.head ?? ''}</div><div class="fl on${this.ed ? ' ed' : ''}"><span>${c.label}</span><span>${this.ed ? this.ed.html() : val(this.vals[this.i], c)}</span></div>`;
    }
    const room = 4 - (this.o.head ? 1 : 0), from = Math.max(0, Math.min(this.i - room + 1, f.length - room));
    const rows = f.slice(from, from + room).map((x, j) => {
      const i = from + j, on = i === this.i;
      return `<div class="fl${on ? ' on' : ''}${on && this.ed ? ' ed' : ''}" data-i="${i}"><span>${x.label}</span><span>${on && this.ed ? this.ed.html() : val(this.vals[i], x)}</span></div>`;
    }).join('');
    return `${this.o.head ? `<div>${this.o.head}</div>` : ''}<div class="fls">${rows}</div>`;
  }
  private commit(): boolean {
    if (!this.ed) return true;
    const f = this.o.fields[this.i];
    try {
      if (f.expr) {
        if (!this.ed.empty && !this.o.raw) parse(this.ed.row, this.app.env());
        this.vals[this.i] = this.ed.copy();
      } else if (!this.ed.empty) this.vals[this.i] = evaluate(this.ed.row, this.app.env());
      this.ed = null;
      return true;
    } catch (e) {
      if (!(e instanceof CalcError)) throw e;
      this.err = e;
      return false;
    }
  }
  act(a: string): boolean | void {
    if (this.err) {
      this.err = null;
      if (a === 'ac') this.ed = this.o.fields[this.i].expr && !this.o.raw ? new Editor(this.ed?.math) : null;
      return true;
    }
    const f = this.o.fields[this.i], last = this.i === this.o.fields.length - 1;
    if (a.startsWith('tap:')) return this.commit() && ((this.i = +a.slice(4)), this.open()), true;
    if (a === 'eq') {
      // on the ClassWiz a typed value is entered first, and = again runs the screen
      const typed = !!this.ed && (!f.expr || !!this.o.raw);
      if (!this.commit()) return true;
      if (this.app.hi && typed && last) return true;
      if (this.o.pick && !typed) this.o.done(this.vals, this.i);
      else if (this.o.key) (this.i = Math.min(this.i + 1, this.o.fields.length - 1)), this.open();
      else if (!last) this.i++, this.open();
      else {
        this.o.done(this.vals, this.i);
        // AC on an answer of the 100MS leads back to the first number
        if (this.app.model.id === '100ms' && this.o.fields.length > 1) (this.i = 0), this.open();
      }
      return true;
    }
    if (a === 'ac' || a === 'back') {
      if (this.ed && !this.ed.empty && a === 'ac') return this.ed.set([]), !f.expr && (this.ed = null), true;
      this.app.pop();
      this.o.cancel?.();
      return true;
    }
    if (a === 'solve' && this.o.key) return this.commit() && this.o.done(this.vals, this.i), true;
    if (a === 'optn' && this.o.optn) return this.o.optn(), true;
    if ((a === 'up' || a === 'down') && !(this.ed && this.ed.vertical(a))) {
      if (!this.commit()) return true;
      this.i = Math.max(0, Math.min(this.o.fields.length - 1, this.i + (a === 'up' ? -1 : 1)));
      this.open();
      return true;
    }
    if (a === 'eng' && this.app.mode === 'cmplx') a = 'i:i';
    if (!this.ed && a === 'calc' && this.o.raw) a = 'i:=';
    if (!this.ed && /^[it]:|^dms/.test(a)) this.ed = new Editor(false);
    return this.ed ? editKey(this.ed, a, this.app) : undefined;
  }
}

export type MenuItem = [label: string, run: () => void, sub?: boolean];
interface MenuOpts {
  icons?: string[];
  cols?: number;
  /** how many choices each page holds, when it is not simply full pages */
  pages?: number[];
  /** the small letters of the constants and conversions */
  tiny?: boolean;
  /** which choice is set now (the CW marks it) */
  now?: number;
  cancel?: () => void;
  /** 100MS: arrows show that there are more pages */
  turn?: boolean;
}
const CODES = '123456789ABCDEFMX';
/** The four machines page, number and mark their menus differently. */
export class MenuScreen implements Screen {
  i = 0;
  cls: string;
  over = true;
  bare = true;
  constructor(private app: App, public title: string, public items: MenuItem[], private o: MenuOpts = {}) {
    this.cls = o.icons ? 'grid' : this.flat ? 'flat' : '';
    if (o.now !== undefined && o.now > 0 && this.list) this.i = o.now;
  }
  private get flat() {
    return this.app.model.id === '100ms';
  }
  /** the CW scrolls a list with a highlight; the others turn pages by number */
  private get list() {
    return this.app.model.id === '991cw' && !this.o.tiny;
  }
  private get sizes(): number[] {
    if (this.o.pages && !this.o.tiny) return this.o.pages;
    const room = this.o.tiny ? 99 : this.flat ? 3 : (4 - (this.title ? this.title.split('<br>').length : 0)) * (this.o.cols ?? 1);
    return this.items.reduce<number[]>((a, _, i) => (i % room ? a[a.length - 1]++ : a.push(1), a), []);
  }
  private page(): [start: number, count: number, index: number, pages: number] {
    const p = this.sizes;
    let s = 0;
    for (let k = 0; k < p.length; k++) {
      if (this.i < s + p[k]) return [s, p[k], k, p.length];
      s += p[k];
    }
    return [0, p[0], 0, p.length];
  }
  get ind(): string {
    if (this.o.icons) return this.list ? '' : arrows(this.i > 3, this.i < 8);
    const [, , k, n] = this.page(), under = this.app.stack[this.app.stack.indexOf(this) - 1] instanceof MenuScreen;
    if (this.o.turn) return k < n - 1 ? '→' : k ? '←' : '';
    return this.app.model.id === '991es' && n > 1 ? arrows(k > 0, k < n - 1) : this.app.hi && under ? '◀' : '';
  }
  html() {
    if (this.flat) {
      const [s, n] = this.page();
      // one line of dots with a space between the words, and the numbers in the places of the big figures under it
      const now = this.items.slice(s, s + n);
      let from = 0;
      // each number takes the figure place that lies under the start of its word
      const at = now.map(([l]) => { const p = Math.round(from * 0.9255); from += l.replace(/<[^>]*>/g, '').length + 1; return p; });
      return `<div class="fm">${now.map(([l], j) => `<span data-i="${s + j}">${l.replace(/[²³⁴]/g, (c) => `<sup>${{ '²': 2, '³': 3, '⁴': 4 }[c]}</sup>`)}</span>`).join(' ')}</div><div class="fn">${now.map((_, j) => `<b data-i="${s + j}" style="--p:${at[j]}">${j + 1}</b>`).join('')}</div>`;
    }
    if (this.o.icons && this.list) {
      // three apps in a row, two rows on the display, and a thin bar at the right that shows how far down they are
      const all = Math.ceil(this.items.length / 3), top = this.top(Math.floor(this.i / 3)), dots = (n: number) => `calc(${n}*var(--px))`;
      return `<div class="ic">${this.items.slice(top * 3, top * 3 + 6).map(([l], j) => ((i) => `<span class="${i === this.i ? 'on' : ''}" data-i="${i}" aria-label="${l}">${this.o.icons![i]}</span>`)(top * 3 + j)).join('')}</div><i class="sb" style="top:${dots(10 + (62.5 * top) / all)};height:${dots(125 / all)}"></i>`;
    }
    if (this.o.icons) {
      const code = (i: number) => (i < 9 ? String(i + 1) : String.fromCharCode(56 + i));
      const row = Math.floor(this.i / 4), top = Math.max(0, Math.min(this.top(row), Math.ceil(this.items.length / 4) - 2));
      return `<div class="ic">${this.items.slice(top * 4, top * 4 + 8).map((_, j) => ((i) => `<span class="${i === this.i ? 'on' : ''}" data-i="${i}">${this.o.icons![i]}<b>${code(i)}</b></span>`)(top * 4 + j)).join('')}</div><div class="cp">${code(this.i)}:${this.items[this.i][0]}</div>`;
    }
    const col = this.o.cols ?? 1, head = this.title ? `<div class="mt">${this.title}</div>` : '';
    if (this.o.tiny) return `${head}<div class="pm tiny" style="--c:${col}">${this.items.map(([l], i) => `<span data-i="${i}">${CODES[i].replace('X', 'x')}:${l}</span>`).join('')}</div>`;
    if (this.list) {
      const room = 4 - (this.title ? this.title.split('<br>').length : 0), row = Math.floor(this.i / col), total = Math.ceil(this.items.length / col);
      const top = Math.max(0, Math.min(this.top(row, room), total - room));
      const radio = (i: number) => (this.o.now === undefined ? '' : `<i class="ro${i === this.o.now ? ' y' : ''}"></i>`);
      return `${head}<div class="pm${col === 2 ? ' two' : ''}">${this.items.slice(top * col, (top + room) * col).map(([l, , sub], j) => ((i) => `<span class="${i === this.i ? 'on' : ''}${sub ? ' su' : ''}" data-i="${i}">${radio(i)}${l}</span>`)(top * col + j)).join('')}</div>${total > room ? bar(top / total, room / total) : ''}`;
    }
    const [s, n, k, all] = this.page();
    return `${head}<div class="pm${col === 2 ? ' two' : col === 3 ? ' three' : ''}">${this.items.slice(s, s + n).map(([l], j) => `<span data-i="${s + j}">${j + 1}:${l}</span>`).join('')}</div>${this.app.hi && all > 1 ? bar(k / all, 1 / all) : ''}`;
  }
  private from = 0;
  private top(row: number, room = 2): number {
    if (row < this.from) this.from = row;
    if (row >= this.from + room) this.from = row - room + 1;
    return this.from;
  }
  private pick(i: number) {
    const it = this.items[i];
    if (!it) return;
    this.i = i;
    if (!it[2]) this.app.closeMenus();
    it[1]();
  }
  act(a: string, key?: Key): boolean | void {
    const n = this.items.length, col = this.o.icons ? (this.list ? 3 : 4) : this.o.cols ?? 1;
    if (a.startsWith('tap:')) return this.pick(+a.slice(4)), true;
    if (a === 'ac' || a === 'back') {
      this.app.pop();
      this.o.cancel?.();
      return true;
    }
    const digit = /^i:([1-9])$/.exec(a);
    if (this.o.icons || this.list) {
      if (digit) return this.o.icons && this.pick(+digit[1] - 1), true;
      if (this.o.icons && key?.base && /^[A-F]$/.test(key.base)) return this.pick(key.base.charCodeAt(0) - 56), true;
      const go = (i: number) => ((this.i = Math.max(0, Math.min(n - 1, i))), true);
      switch (a) {
        case 'up': return this.i - col >= 0 ? go(this.i - col) : this.list ? go(n - 1) : true;
        case 'down': return this.i + col < n ? go(this.i + col) : this.list && Math.floor(this.i / col) === Math.floor((n - 1) / col) ? go(0) : go(n - 1);
        case 'left': return this.list && col === 1 ? (this.ind && this.app.pop(), true) : go(this.i - 1);
        case 'right': return this.list && col === 1 ? (this.items[this.i][2] && this.pick(this.i), true) : go(this.i + 1);
        case 'pgup': return go(this.i - (this.o.icons ? 2 * col : 4));
        case 'pgdn': return go(this.i + (this.o.icons ? 2 * col : 4));
        case 'eq': this.pick(this.i); return true;
      }
      return true;
    }
    if (this.o.tiny) {
      const code = digit?.[1] ?? (key?.base && /^[A-F]$/.test(key.base) ? key.base : key?.id === 'mem' ? 'M' : key?.id === 'x' ? 'X' : '');
      if (code) this.pick(CODES.indexOf(code));
      else if (a === 'left') this.app.pop();
      return true;
    }
    const [s, c, k, all] = this.page(), start = (q: number) => this.sizes.slice(0, q).reduce((x, y) => x + y, 0);
    if (digit) return +digit[1] <= c && this.pick(s + +digit[1] - 1), true;
    if (a === 'down' || (this.flat && (a === 'right' || a === 'menu' || key?.base === 'logic')) || a === 'pgdn') this.i = start((k + 1) % all);
    else if (a === 'up' || (this.flat && a === 'left') || a === 'pgup') this.i = start((k + all - 1) % all);
    else if (a === 'left' && this.ind === '◀') this.app.pop();
    return true;
  }
}
const bar = (from: number, size: number) => `<i class="sb" style="top:${(100 * from).toFixed(1)}%;height:${(100 * size).toFixed(1)}%"></i>`;

/** One or two digits: Fix 0~9, constant 01~40, number of rows 1~4. */
export class DigitsScreen implements Screen {
  s = '';
  over = true;
  bare: boolean;
  constructor(private app: App, private title: string, private n: number, private done: (v: number) => void, private range?: [number, number], private cancel?: () => void, private stay = false) {
    this.bare = app.hi;
  }
  get ind(): string {
    return this.app.hi && this.app.stack.length > 1 && this.app.stack[this.app.stack.indexOf(this) - 1] instanceof MenuScreen ? '◀' : '';
  }
  html() {
    const r = this.range;
    if (r && this.app.model.id === '991cw') return at(3, 10, this.title) + at(3, 58, `Select ${r[0]}~${r[1]}`);
    if (r && this.app.hi) return `<div>${this.title.replace('<br>U', `<br>${'&nbsp;'.repeat(5)}U`).replace('<br>C', `<br>${'&nbsp;'.repeat(5)}C`)}</div><div class="bt">Select ${r[0]}~${r[1]}</div>`;
    return `<div class="tx">${this.title}${r ? `${/\?$/.test(this.title) ? '' : ` ${r[0]}~${r[1]}?`}` : ''}</div>${this.n > 1 ? `<div class="an dg">[${(this.s + '__').slice(0, this.n)}]</div>` : ''}`;
  }
  act(a: string) {
    if (a === 'ac' || a === 'back' || (a === 'left' && this.app.hi)) this.app.pop(), this.cancel?.();
    else if (/^i:\d$/.test(a)) {
      this.s += a[2];
      const r = this.range;
      if (r && this.n === 1 && (+this.s < r[0] || +this.s > r[1])) this.s = '';
      else if (this.s.length === this.n) this.stay ? this.app.pop() : this.app.closeMenus(), this.done(+this.s);
    }
    return true;
  }
}

export interface Page { label: string; v?: C; html?: string; extra?: [label: string, value: string]; head?: string; all?: string }
/** Results stepped through with = and the arrows. */
export class PagesScreen implements Screen {
  i = 0;
  view: View;
  shiftE: number | undefined;
  imag = false;
  engs = false;
  want?: 'polar' | 'rect';
  /** `close` is where AC and = after the last page lead, `back` where back does */
  constructor(private app: App, private pages: Page[], private o: { head?: string; again?: () => void; close?: () => void; back?: () => void; roots?: boolean } = {}) {
    this.view = this.first;
  }
  get cls() {
    return this.pages[this.i].all ? 'dot' : '';
  }
  private get first(): View {
    return isMath(this.app.set) ? 'std' : 'dec';
  }
  /** the value on the display, for STO */
  get value(): C | undefined {
    return this.pages[this.i].v;
  }
  get ind() {
    const v = this.pages[this.i].v;
    return `${this.app.model.id === '100ms' && v?.im.v ? 'R⇔I ' : ''}${arrows(this.i > 0, this.i < this.pages.length - 1)}`;
  }
  html() {
    const p = this.pages[this.i], ms = this.app.model.id === '100ms', hi = this.app.hi;
    if (p.all) return p.all;
    let v = p.html ?? '';
    if (p.v) v = ms && p.v.im.v ? `${fmtR(this.imag ? p.v.im : p.v.re, this.app.set, 'dec', this.shiftE)}${this.imag ? '<small>i</small>' : ''}` : fmtC(p.v, this.app.set, this.view, this.want, this.shiftE) + (this.engs ? MARKS : '');
    const top = p.head ?? this.o.head;
    if (p.extra) {
      if (ms) return `<div class="ex">${p.label}</div><div class="an">${v}</div>`;
      if (this.app.model.id === '991cw') return `<div class="ex">${top ?? ''}</div>` + at(3, 42, p.label) + end(196, 42, v) + at(3, 58, p.extra[0]) + end(196, 58, p.extra[1]);
      return `<div class="ex">${this.o.head ?? ''}</div><div class="ln bt"><span>${p.label}</span><span>${v}</span></div><div class="ln"><span>${p.extra[0]}</span><span>${p.extra[1]}</span></div>`;
    }
    return `${hi && top ? `<div class="ex">${top}</div>` : ''}<div class="ex">${p.label}</div><div class="an">${v}</div>`;
  }
  act(a: string) {
    const to = (i: number) => ((this.i = i), (this.view = this.first), (this.shiftE = undefined), (this.imag = this.engs = false), (this.want = undefined));
    if (this.app.model.id === '991cw') {
      if (this.engs && (a === 'left' || a === 'right')) return (this.shiftE! += a === 'right' ? -1 : 1), true;
      if (this.engs && /^(ac|back|eq)$/.test(a)) return (this.engs = false), true;
      if (a.startsWith('f:')) return convert(this, this.app, a.slice(2)), true;
      if (a === 'back' && this.i) return to(this.i - 1), true;
      if (a === 'back' && this.o.back) return this.o.back(), true;
      if ((a === 'ac' || (a === 'eq' && this.i === this.pages.length - 1)) && this.o.close) return this.o.close(), true;
    }
    if (this.app.wide && (a === 'left' || a === 'right')) return (this.app.pan += a === 'right' ? 1 : -1), true;
    if (a === 'eq' || a === 'down') {
      if (this.i < this.pages.length - 1) to(this.i + 1);
      else if (a === 'eq') this.app.pop(), this.o.again?.();
    } else if (a === 'up') this.i && to(this.i - 1);
    else if (a === 'ac' || a === 'back') this.app.pop();
    else if (a === 'ri') this.imag = !this.imag;
    else if (a === 'sd' || a === 'format' || a === 'i:⌟') this.view = this.view === 'std' ? 'dec' : 'std';
    else if (a === 'std' || a === 'dec') this.view = a;
    else if (a === 'mixed') this.view = this.view === 'mixed' ? 'std' : 'mixed';
    else if (a === 'dms') this.view = this.view === 'dms' ? 'std' : 'dms';
    else if (a === 'eng' || a === 'engl') (this.view = 'dec'), (this.shiftE = this.shiftE === undefined ? (a === 'eng' ? 0 : 1) : this.shiftE + (a === 'eng' ? -1 : 1));
    else if (a === 'solve' || a === 'calc') return false;
    return true;
  }
}
/** Lines of small print, six to a page: every statistic at once. */
export class ListScreen implements Screen {
  at = 0;
  constructor(private app: App, private lines: [label: string, value: string][]) {}
  private get room() {
    return this.app.hi ? 6 : 4;
  }
  get ind() {
    return this.app.hi ? '◀' : arrows(this.at > 0, this.at + this.room < this.lines.length);
  }
  get cls() {
    return this.app.hi ? 'dot' : '';
  }
  get bare() {
    return this.app.hi;
  }
  html() {
    if (this.app.hi) return `<div class="shf" style="--dx:-1">${drawList(this.lines, this.at)}</div>`;
    return `<div class="ls6">${this.lines.slice(this.at, this.at + this.room).map(([l, v]) => `<span><b>${l}</b><b>=${v}</b></span>`).join('')}</div>`;
  }
  act(a: string) {
    if (a === 'down' || a === 'pgdn') this.at + this.room < this.lines.length && (this.at += this.room);
    else if (a === 'up' || a === 'pgup') this.at = Math.max(0, this.at - this.room);
    else if (a === 'ac' || a === 'back' || a === 'eq') this.app.pop();
    else return a !== 'optn';
    return true;
  }
}
export class TextScreen implements Screen {
  get ind(): string {
    return '';
  }
  over = true;
  bare = true;
  constructor(private app: App, private body: string, private keys: Record<string, () => void> = {}) {}
  html() {
    return `<div class="tx">${this.body}</div>`;
  }
  act(a: string) {
    if (this.keys[a]) this.app.pop(), this.keys[a]();
    else if (a === 'ac' || a === 'eq' || a === 'back') this.app.pop();
    return true;
  }
}

export interface GridOpts {
  /** how the ClassWiz draws it */
  kind?: 'table' | 'mat' | 'eq' | 'ratio' | 'sheet';
  /** column widths in dots, and what stands to the right of the table (CW) */
  widths?: number[];
  side?: string;
  head: string[];
  rows: () => number;
  max?: number;
  get: (r: number, c: number) => string;
  /** the full value for the line at the bottom */
  full?: (r: number, c: number) => string;
  put?: (r: number, c: number, v: C, row: Row) => void;
  putRow?: (r: number, c: number, row: Row) => boolean;
  /** null: no numbers in front of the rows (CW) */
  label?: ((r: number) => string) | null;
  next?: 'right' | 'down';
  done?: () => void;
  exit?: () => void;
  optn?: () => void;
  del?: (r: number, c: number) => void;
  cols?: number;
  title?: string;
  /** what follows each cell, for equations written out as 2x + 3y = 5 */
  after?: (r: number, c: number) => string;
  /** other keys this table answers to */
  key?: (a: string, r: number, c: number) => boolean;
  /** what STO and a letter do here, when it is not the value of a cell */
  store?: (name: string) => void;
  /** AC clears instead of leaving */
  clear?: () => void;
  /** the CW shows here whether complex roots are on */
  roots?: boolean;
  /** the value the memory keys take */
  value?: (r: number, c: number) => C | undefined;
  left?: boolean;
}
/** Every table on the machine: coefficients, matrices, data, f(x) tables, the spreadsheet. */
export class GridScreen implements Screen {
  r = 0;
  c = 0;
  ed: Editor | null = null;
  err: CalcError | null = null;
  get cls() {
    return this.err ? '' : 'tb';
  }
  /** first row and column on the display of the CW */
  top = 0;
  side = 0;
  constructor(protected app: App, public o: GridOpts) {}
  html() {
    if (this.err) return errHtml(this.app, this.err.kind);
    if (this.app.hi) return drawGrid(this, this.ed ? this.ed.html() : this.r < this.o.rows() ? (this.o.full ?? this.o.get)(this.r, this.c) : '', !!this.ed);
    if (this.app.model.id === '991es') return drawEs(this, this.ed ? this.ed.html() : this.r < this.o.rows() ? (this.o.full ?? this.o.get)(this.r, this.c) : '', !!this.ed);
    const o = this.o, n = Math.min(o.rows() + (o.max && o.rows() < o.max ? 1 : 0), o.max ?? 999);
    const line = this.ed ? this.ed.html() : this.r < o.rows() ? (o.full ?? o.get)(this.r, this.c) : '';
    const foot = `<div class="gl${this.ed || o.left ? ' l' : ''}">${line}</div>`;
    const cell = (r: number, c: number, tag: string) => {
      const on = r === this.r && c === this.c;
      return `<${tag} class="${on ? 'on' : ''}"${on ? ' data-cur' : ''} data-i="${r}.${c}">${r < o.rows() ? o.get(r, c) : ''}</${tag}>`;
    };
    const heads = o.head.some(Boolean), show = 4;
    const from = n <= show ? 0 : (this.first = Math.max(0, Math.min(n - show, this.r < this.first ? this.r : this.r >= this.first + show ? this.r - show + 1 : this.first)));
    let t = heads ? `<tr><th></th>${o.head.map((h) => `<th>${h}</th>`).join('')}</tr>` : '';
    for (let r = from; r < Math.min(n, from + show); r++) t += `<tr>${heads ? `<th>${o.label ? o.label(r) : r + 1}</th>` : ''}${o.head.map((_, c) => cell(r, c, 'td')).join('')}</tr>`;
    return `${o.title ? `<div class="gt">${o.title}</div>` : ''}<div class="gw"><table>${t}</table></div>${foot}`;
  }
  private first = 0;
  go(dr: number, dc: number) {
    const o = this.o, n = o.max ? Math.min(o.max, o.rows() + 1) : o.rows();
    this.c += dc;
    if (this.c >= o.head.length) this.r + 1 < n ? ((this.c = 0), this.r++) : (this.c = o.head.length - 1);
    if (this.c < 0) this.r > 0 ? ((this.c = o.head.length - 1), this.r--) : (this.c = 0);
    this.r = Math.max(0, Math.min(n - 1, this.r + dr));
  }
  /** Up and down go round in the tables of the ClassWiz. */
  private step(d: number) {
    const o = this.o, n = o.max ? Math.min(o.max, o.rows() + 1) : o.rows();
    if ((this.app.hi || this.app.model.id === '991es') && o.kind === 'table' && n && this.r === (d < 0 ? 0 : n - 1)) this.r = d < 0 ? n - 1 : 0;
    else this.go(d, 0);
  }
  commit(): boolean {
    if (!this.ed) return true;
    try {
      const row = this.ed.copy();
      if (row.length && !this.o.putRow?.(this.r, this.c, row)) {
        const v = evaluate(row, this.app.env());
        if (v.t !== 'c') throw new CalcError('Math');
        this.o.put?.(this.r, this.c, v, row);
      }
      this.ed = null;
      return true;
    } catch (e) {
      if (!(e instanceof CalcError)) throw e;
      this.err = e;
      return false;
    }
  }
  act(a: string): boolean | void {
    if (this.err) {
      this.err = null;
      if (a === 'ac' && this.app.model.id !== '991cw') this.ed = null;
      return true;
    }
    if (a.startsWith('tap:')) {
      if (this.commit()) [this.r, this.c] = a.slice(4).split('.').map(Number);
      return true;
    }
    if (this.ed && a !== 'eq' && a !== 'ac' && a !== 'up' && a !== 'down') return editKey(this.ed, a, this.app);
    if (!this.ed && this.o.key?.(a, this.r, this.c)) return true;
    switch (a) {
      case 'eq':
        if (this.ed) this.commit() && (this.o.next === 'down' ? this.go(1, 0) : this.go(0, 1));
        else this.o.done?.();
        return true;
      case 'ac':
        if (this.ed) this.ed = null;
        else if (this.o.clear) this.o.clear();
        else this.exit();
        return true;
      case 'back': return this.exit(), true;
      case 'up': case 'down':
        if (this.ed && this.ed.vertical(a)) return true;
        if (this.commit()) this.step(a === 'up' ? -1 : 1);
        return true;
      case 'pgup': case 'pgdn': this.go(a === 'pgup' ? -4 : 4, 0); return true;
      case 'left': this.go(0, -1); return true;
      case 'right': this.go(0, 1); return true;
      case 'del': this.o.del?.(this.r, this.c); this.go(0, 0); return true;
      case 'optn': return this.o.optn ? (this.o.optn(), true) : undefined;
    }
    if (/^[it]:|^dms|^eng$/.test(a) && (this.o.put || this.o.putRow)) {
      if (a === 'eng') a = this.app.mode === 'cmplx' ? 'i:i' : '';
      if (!a) return true;
      this.ed = new Editor(false);
      return editKey(this.ed, a, this.app);
    }
  }
  exit() {
    this.o.exit ? this.o.exit() : this.app.pop();
  }
}

const CW_BASE = { 10: 'Decimal', 16: 'Hexadecimal', 2: 'Binary', 8: 'Octal' };
export class BaseScreen implements Screen {
  ed = new Editor(false);
  base: Base = 10;
  res: number | null = null;
  err: CalcError | null = null;
  constructor(private app: App) {}
  get cls() {
    return this.app.model.id === '991ex' && !this.err ? 'dot' : '';
  }
  get ind() {
    return this.app.model.id === '991cw' && this.res !== null ? '▲' : '';
  }
  /** how many binary digits a number has on this model */
  private bits = (b: Base): number => (b === 2 ? (this.app.hi ? 32 : this.app.model.id === '991es' ? 16 : 10) : b === 8 && this.app.model.id === '100ms' ? 30 : 32);
  html() {
    if (this.err) return errHtml(this.app, this.err.kind);
    const m = this.app.model.id, ms = m === '100ms', tag = { 10: 'Dec', 16: 'Hex', 2: 'Bin', 8: 'Oct' }[this.base];
    if (m === '991cw' && this.res === null && this.ed.empty) return `<div class="ex">[${CW_BASE[this.base]}]</div><div class="ex">${this.ed.html()}</div><div class="an two">Press [FORMAT]<br>to change format.</div>`;
    const line = this.ed.html(this.res === null).replace(/b:([dhbo])/g, '$1');
    let v: string;
    try {
      v = this.res === null ? (ms || m === '991es' ? fmtBase(0, this.base, this.bits(this.base), !ms) : '') : fmtBase(this.res, this.base, this.bits(this.base), !ms);
    } catch {
      return errHtml(this.app, 'Math');
    }
    if (ms) return `<div class="ex">${line}</div><div class="an bs">${v}<sub>${{ 10: 'd', 16: 'H', 2: 'b', 8: 'o' }[this.base]}</sub></div>`;
    if (m === '991es') return `<div class="ex">${line}</div><div class="an bs"><span class="lb">${tag}</span>${v.replace(/ /g, '')}</div>`;
    const cw = m === '991cw', rows = this.base === 2 && this.res !== null ? [v.slice(0, 19), v.slice(20)].map((r) => r.replace(/ /g, '<i class="g4"></i>')) : [v];
    return (cw ? `<div class="ex">[${CW_BASE[this.base]}]</div><div class="ex">${line}</div>` : at(3, 9, `[${tag}]`) + at(3, 23, line, 'long')) + rows.map((r, k) => end(cw ? 196 : 194, 37 + 14 * k, r)).join('');
  }
  act(a: string, key?: Key): boolean | void {
    if (this.err) return (this.err = null), a === 'ac' && this.app.model.id !== '991cw' && this.ed.set([]), true;
    if (a === 'format') return (this.base = { 10: 16, 16: 2, 2: 8, 8: 10 }[this.base] as Base), true;
    if (a.startsWith('base:')) return (this.base = +a.slice(5) as Base), true;
    if (key?.base) {
      if (/^b\d/.test(key.base) && !this.app.wasShift) return (this.base = +key.base.slice(1) as Base), this.res === null && !this.ed.empty && this.eval(), true;
      if (key.base === 'logic') return this.app.baseMenu(), true;
      if (/^[A-F]$/.test(key.base) && !this.app.wasShift && this.base === 16) a = 'i:' + key.base;
      else if (key.id === 'neg' && !this.app.wasShift) a = 'i:−';
    }
    if (a === 'ac') return this.ed.set([]), (this.res = null), true;
    if (a === 'eq') return this.eval(), true;
    if (this.res !== null) {
      if (a === 'left' || a === 'right') return (this.res = null), true;
      if (a.startsWith('i:')) this.ed.set(/^i:(\+|−|×|÷|and|or|xor|xnor)$/.test(a) ? ['Ans'] : []);
      if (!/^i:|^del|^undo/.test(a)) return;
      this.res = null;
    }
    if (a.startsWith('i:') && !/^i:([0-9A-FMXY]|\+|−|×|÷|\(|\)|Ans|and|or|xor|xnor|Not[( ]|Neg[( ]|b:[dhbo])$/.test(a)) return true;
    return editKey(this.ed, a, this.app);
  }
  private eval() {
    if (this.ed.empty) return;
    try {
      const vars = Object.fromEntries(Object.entries(this.app.vars).map(([k, v]) => [k, v.re.v]));
      const was = (this.res = evalBase(this.ed.row as string[], this.base, vars, this.bits));
      fmtBase(was, this.base, this.bits(this.base));
      this.app.vars.Ans = cx(num(this.res));
    } catch (e) {
      if (!(e instanceof CalcError)) throw e;
      this.err = e;
      this.res = null;
    }
  }
}
export { esc };
export type { Item, M };
