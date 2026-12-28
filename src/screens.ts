// What the LCD can show. Each screen draws itself and answers to key actions;
// app.ts keeps them on a stack.
import { CalcError, cabs, cadd, carg, cdiv, cmul, csub, cx, isInt, num, type C, type R } from './num';
import { bracket, evaluate, parse, run, varsIn, VARS, type Item, type M, type Node, type Row, type TplKind, type V } from './eval';
import { Editor, rowHtml, tokenHtml } from './editor';
import { esc, fmtC, fmtR, fmtV, hasExact, isMath, type View } from './format';
import { evalBase, fmtBase, newton, type Base } from './tools';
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
  if (kind === 'Insufficient MEM') return '<div class="er"><b>Insufficient MEM</b></div>';
  const ms = app.model.id === '100ms', es = app.model.id === '991es';
  const name = kind === 'Cannot Solve' ? (app.hi ? 'Cannot Solve' : es ? "Can't Solve" : 'Math ERROR') : `${ms && kind === 'Syntax' ? 'Syntax' : ms && kind === 'Argument' ? 'Arg' : ms && kind === 'Dimension' ? 'Dim' : kind} ERROR`;
  return `<div class="er"><b>${name}</b>${ms ? '' : app.hi ? '<span>[AC]&nbsp;&nbsp;:Cancel</span><span>[◀][▶]:Goto</span>' : '<span>[AC]&nbsp; :Cancel</span><span>[◀][▶]:Goto</span>'}</div>`;
}
const arrows = (up: boolean, dn: boolean) => `${dn ? '▼' : ''}${up ? '▲' : ''}`;

/** Keys that type or move within an input line. */
export function editKey(ed: Editor, a: string, app: App): boolean {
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
    else if (k === 'root' && !ed.math) ed.insert('ˣ√');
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
    case 'dms': ed.insert('°'); return true;
  }
  return false;
}
const CONTINUES = /^i:(\+|−|×|÷|÷R|nPr|nCr|∠|•|²|³|⁻¹|!|%|\^|ˣ√|and|or|xor|xnor|ᵒ|ʳ|ᵍ|cv:.*|u:.*|▸.*|s:(x̂|ŷ|x̂1|x̂2|▸t)|⌟|×₁₀)$/;

interface Hist { row: Row; v?: V; view?: View; want?: 'polar' | 'rect' }

/** The main calculation screen; matrix, vector, complex and statistics modes use it too. */
export class CalcScreen implements Screen {
  ed: Editor;
  res: V | null = null;
  err: CalcError | null = null;
  view: View = 'std';
  shiftE: number | undefined;
  want?: 'polar' | 'rect';
  note = '';
  hist: Hist[] = [];
  at = 0;
  queue: Node[] = [];
  again: (() => void) | null = null;
  /** what the display says before anything is typed */
  intro = '';
  /** 100MS: which half of a complex answer shows, and the first number of A×B% */
  imag = false;
  private pct: C | null = null;
  constructor(public app: App, public mode = 'comp') {
    this.ed = new Editor(isMath(app.set) && app.model.id !== '100ms');
  }
  get ind() {
    const up = this.at > 0 || (!this.res && this.hist.length > 0), dn = this.at < this.hist.length - 1 && !!this.res;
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
    if (ms && v?.t === 'p') v = cx(v.a);
    if (ms && v?.t === 'c' && v.im.v !== 0) {
      const polar = (this.want ?? this.app.set.cplx) === 'polar';
      const part = polar ? (this.imag ? carg(v, this.app.set.angle) : cabs(v)) : this.imag ? v.im : v.re;
      return `<div class="ex">${this.ed.html(false)}</div><div class="an">${this.imag && polar ? '<small>∠</small>' : ''}${fmtR(part, this.app.set, this.view, this.shiftE)}${this.imag && !polar ? '<small>i</small>' : ''}</div>`;
    }
    if (!v && this.intro && this.ed.empty && !this.note) return `<div class="ex">${this.ed.html()}</div><div class="an">${this.intro}</div>`;
    const ans = v ? fmtV(v, this.app.set, this.view, this.want, this.shiftE) : ms ? '0.' : '';
    return `<div class="ex">${this.ed.html(!this.res)}${note}</div><div class="an">${ans}</div>`;
  }
  reset(row: Row = []) {
    this.res = this.err = null;
    this.note = '';
    this.view = 'std';
    this.shiftE = this.want = undefined;
    this.queue = [];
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
    this.app.remember(v);
    if (keep) {
      this.hist.push({ row, v, view: this.view, want: this.want });
      if (this.hist.length > 30) this.hist.shift();
      this.at = this.hist.length - 1;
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
      const v = nodes.length === 1 ? evaluate(row, env) : run(nodes[0], env);
      this.want = env.want;
      const seen = this.app.hi ? bracket(row) : row;
      if (seen.length !== row.length) this.ed.set(seen);
      this.show(v, seen);
      if (row.includes('°') && v.t === 'c' && v.im.v === 0) this.view = 'dms';
      if (view) this.view = view;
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
  private single(): R | null {
    return this.res?.t === 'c' && this.res.im.v === 0 ? this.res.re : null;
  }
  act(a: string): boolean | void {
    if (this.err) {
      if (a === 'ac') this.reset();
      else if (a === 'left' || a === 'right' || a === 'back') {
        const p = this.err.pos;
        this.err = null;
        this.ed.end();
        if (p !== undefined && p <= this.ed.row.length) this.ed.c = { path: [], pos: p };
      }
      return true;
    }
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
        case 'dms': if (one) this.view = this.view === 'dms' ? 'std' : 'dms'; return true;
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
    if (a === 'eng' && this.app.mode === 'cmplx') a = 'i:i';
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
    const vars = varsIn(row);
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
    // "Y=X+5,Y" names the unknown on the ES PLUS and 100MS
    let ask1 = '';
    const tail = row.length > 2 && row[row.length - 2] === ',' ? row[row.length - 1] : '';
    if (!this.app.hi && typeof tail === 'string' && VARS.includes(tail)) (ask1 = tail), (row = row.slice(0, -2));
    const at = row.indexOf('=');
    const L = at < 0 ? row : row.slice(0, at), R0: Row = at < 0 ? ['0'] : row.slice(at + 1);
    const all = [...new Set([...varsIn(L), ...varsIn(R0), ...(at === 1 && VARS.includes(L[0] as string) ? [L[0] as string] : [])])];
    try {
      const env = this.app.env('comp');
      const [l] = parse(L, env), [r] = parse(R0, env);
      let unknown = ask1 || (all.includes('X') ? 'X' : all[all.length - 1]);
      if (!unknown || !all.includes(unknown)) throw new CalcError('Variable');
      // the ClassWiz lists x first and solves for the highlighted one; the others ask for the unknown last
      const vars = this.app.hi ? [...all].sort((a, b) => (a === 'X' ? -1 : b === 'X' ? 1 : 0)) : [...all.filter((v) => v !== unknown), unknown];
      const ask = () =>
        this.app.push(new AskScreen(this.app, {
          head: rowHtml(row), one: true, pick: this.app.hi,
          fields: vars.map((v) => ({ label: this.app.hi ? tokenHtml(v) + ' =' : v === unknown && this.app.model.id === '991es' ? `Solve for ${tokenHtml(v)}` : `${tokenHtml(v)}?`, init: this.app.vars[v] ?? cx(num(0)) })),
          done: (vals, i) => {
            if (this.app.hi) unknown = vars[i];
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
  /** = on any line runs it (SOLVE), not just on the last */
  pick?: boolean;
}
/** Asks for one or more values, or for a formula such as f(x). */
export class AskScreen implements Screen {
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
    this.ed = f.expr ? new Editor(isMath(this.app.set) && this.app.model.id !== '100ms', this.vals[this.i] as Row) : null;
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
      if (a === 'ac') this.ed = this.o.fields[this.i].expr ? new Editor(this.ed?.math) : null;
      return true;
    }
    const f = this.o.fields[this.i], last = this.i === this.o.fields.length - 1;
    if (a.startsWith('tap:')) return this.commit() && ((this.i = +a.slice(4)), this.open()), true;
    if (a === 'eq') {
      // on the ClassWiz a typed value is entered first, and = again runs the screen
      const typed = !!this.ed && !f.expr;
      if (!this.commit()) return true;
      if (this.app.hi && typed && last) return true;
      if (this.o.pick && !typed) this.o.done(this.vals, this.i);
      else if (!last) this.i++, this.open();
      else this.o.done(this.vals, this.i);
      return true;
    }
    if (a === 'ac' || a === 'back') {
      if (this.ed && !this.ed.empty && a === 'ac') return this.ed.set([]), !f.expr && (this.ed = null), true;
      this.app.pop();
      this.o.cancel?.();
      return true;
    }
    if (a === 'optn' && this.o.optn) return this.o.optn(), true;
    if ((a === 'up' || a === 'down') && !(this.ed && this.ed.vertical(a))) {
      if (!this.commit()) return true;
      this.i = Math.max(0, Math.min(this.o.fields.length - 1, this.i + (a === 'up' ? -1 : 1)));
      this.open();
      return true;
    }
    if (a === 'eng' && this.app.mode === 'cmplx') a = 'i:i';
    if (!this.ed && /^[it]:|^dms/.test(a)) this.ed = new Editor(isMath(this.app.set) && this.app.model.id !== '100ms' && !this.app.hi);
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
    if (this.o.icons) return arrows(this.i > 3, this.i < 8);
    const [, , k, n] = this.page(), under = this.app.stack[this.app.stack.indexOf(this) - 1] instanceof MenuScreen;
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
    if (this.o.icons) {
      const code = (i: number) => (i < 9 ? String(i + 1) : String.fromCharCode(56 + i));
      const row = Math.floor(this.i / 4), top = Math.max(0, Math.min(this.top(row), Math.ceil(this.items.length / 4) - 2));
      const cw = this.app.model.id === '991cw';
      return `<div class="ic">${this.items.slice(top * 4, top * 4 + 8).map((_, j) => ((i) => `<span class="${i === this.i ? 'on' : ''}" data-i="${i}">${this.o.icons![i]}${cw ? '' : `<b>${code(i)}</b>`}</span>`)(top * 4 + j)).join('')}</div><div class="cp">${cw ? '' : code(this.i) + ':'}${this.items[this.i][0]}</div>`;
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
    const n = this.items.length, col = this.o.icons ? 4 : this.o.cols ?? 1;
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
        case 'down': return this.i + col < n ? go(this.i + col) : this.list ? go(0) : go(n - 1);
        case 'left': return this.list && col === 1 ? (this.ind && this.app.pop(), true) : go(this.i - 1);
        case 'right': return this.list && col === 1 ? (this.items[this.i][2] && this.pick(this.i), true) : go(this.i + 1);
        case 'pgup': return go(this.i - 4);
        case 'pgdn': return go(this.i + 4);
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
    if (a === 'down' || (this.flat && (a === 'right' || a === 'menu')) || a === 'pgdn') this.i = start((k + 1) % all);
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
  constructor(private app: App, private title: string, private n: number, private done: (v: number) => void, private range?: [number, number], private cancel?: () => void) {
    this.bare = app.hi;
  }
  get ind(): string {
    return this.app.hi && this.app.stack.length > 1 && this.app.stack[this.app.stack.indexOf(this) - 1] instanceof MenuScreen ? '◀' : '';
  }
  html() {
    const r = this.range;
    if (r && this.app.hi) return `<div>${this.title}</div><div class="bt">Select ${r[0]}~${r[1]}</div>`;
    return `<div class="tx">${this.title}${r ? `${/\?$/.test(this.title) ? '' : ` ${r[0]}~${r[1]}?`}` : ''}</div>${this.n > 1 ? `<div class="an">[${(this.s + '__').slice(0, this.n).replace(/_/g, '&nbsp;')}]</div>` : ''}`;
  }
  act(a: string) {
    if (a === 'ac' || a === 'back' || (a === 'left' && this.app.hi)) this.app.pop(), this.cancel?.();
    else if (/^i:\d$/.test(a)) {
      this.s += a[2];
      const r = this.range;
      if (r && this.n === 1 && (+this.s < r[0] || +this.s > r[1])) this.s = '';
      else if (this.s.length === this.n) this.app.closeMenus(), this.done(+this.s);
    }
    return true;
  }
}

export interface Page { label: string; v?: C; html?: string; extra?: [label: string, value: string] }
/** Results stepped through with = and the arrows. */
export class PagesScreen implements Screen {
  i = 0;
  view: View;
  shiftE: number | undefined;
  imag = false;
  constructor(private app: App, private pages: Page[], private o: { head?: string; again?: () => void } = {}) {
    this.view = this.first;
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
    let v = p.html ?? '';
    if (p.v) v = ms && p.v.im.v ? `${fmtR(this.imag ? p.v.im : p.v.re, this.app.set, 'dec', this.shiftE)}${this.imag ? '<small>i</small>' : ''}` : fmtC(p.v, this.app.set, this.view, undefined, this.shiftE);
    if (p.extra) {
      if (ms) return `<div class="ex">${p.label}</div><div class="an">${v}</div>`;
      return `<div class="ex">${this.o.head ?? ''}</div><div class="ln bt"><span>${p.label}</span><span>${v}</span></div><div class="ln"><span>${p.extra[0]}</span><span>${p.extra[1]}</span></div>`;
    }
    return `${hi && this.o.head ? `<div class="ex">${this.o.head}</div>` : ''}<div class="ex">${p.label}</div><div class="an">${v}</div>`;
  }
  act(a: string) {
    const to = (i: number) => ((this.i = i), (this.view = this.first), (this.shiftE = undefined), (this.imag = false));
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
    return arrows(this.at > 0, this.at + this.room < this.lines.length);
  }
  html() {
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
  head: string[];
  rows: () => number;
  max?: number;
  get: (r: number, c: number) => string;
  /** the full value for the line at the bottom */
  full?: (r: number, c: number) => string;
  put?: (r: number, c: number, v: C, row: Row) => void;
  putRow?: (r: number, c: number, row: Row) => boolean;
  label?: (r: number) => string;
  next?: 'right' | 'down';
  done?: () => void;
  exit?: () => void;
  optn?: () => void;
  del?: (r: number, c: number) => void;
  cols?: number;
  title?: string;
  /** what follows each cell, for equations written out as 2x + 3y = 5 */
  after?: (r: number, c: number) => string;
  /** width of a column on the ClassWiz, in hundredths */
  wide?: number;
  /** other keys this table answers to */
  key?: (a: string, r: number, c: number) => boolean;
  /** AC clears instead of leaving */
  clear?: () => void;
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
  cls = 'tb';
  constructor(protected app: App, public o: GridOpts) {}
  html() {
    if (this.err) return errHtml(this.app, this.err.kind);
    const o = this.o, hi = this.app.hi, n = Math.min(o.rows() + (o.max && o.rows() < o.max ? 1 : 0), o.max ?? 999);
    const line = this.ed ? this.ed.html() : this.r < o.rows() ? (o.full ?? o.get)(this.r, this.c) : '';
    const foot = `<div class="gl${this.ed || o.left ? ' l' : ''}">${line}</div>`;
    const cell = (r: number, c: number, tag: string) => {
      const on = r === this.r && c === this.c;
      return `<${tag} class="${on ? 'on' : ''}"${on ? ' data-cur' : ''} data-i="${r}.${c}">${r < o.rows() ? o.get(r, c) : ''}</${tag}>`;
    };
    if (o.after && hi) {
      const per = o.rows() > 1 ? o.head.length : 3;
      let t = '';
      for (let r = 0; r < o.rows(); r++) t += `<div class="er2" style="--n:${per}">${o.head.map((_, c) => `<span>${cell(r, c, 'b')}<i>${o.after!(r, c)}</i></span>`).join('')}</div>`;
      return `${o.title ? `<div class="gt">${o.title}</div>` : ''}<div class="gw eq${o.rows() > 1 ? ' many' : ''}">${t}</div>${foot}`;
    }
    const heads = o.head.some(Boolean), show = this.app.model.id === '991es' ? 3 : 4;
    const from = n <= show ? 0 : (this.first = Math.max(0, Math.min(n - show, this.r < this.first ? this.r : this.r >= this.first + show ? this.r - show + 1 : this.first)));
    let t = heads ? `<tr><th></th>${o.head.map((h) => `<th>${h}</th>`).join('')}</tr>` : '';
    for (let r = from; r < Math.min(n, from + show); r++) t += `<tr>${heads ? `<th>${o.label ? o.label(r) : r + 1}</th>` : ''}${o.head.map((_, c) => cell(r, c, 'td')).join('')}</tr>`;
    const w = o.wide ?? (o.head.length > 3 ? 17.8 : 24.2);
    return `${o.title ? `<div class="gt">${o.title}</div>` : ''}<div class="gw"><table${hi ? ` style="width:calc(${(heads ? 8.4 : 0) + w * o.head.length}*var(--u))"` : ''}>${t}</table></div>${foot}`;
  }
  private first = 0;
  go(dr: number, dc: number) {
    const o = this.o, n = o.max ? Math.min(o.max, o.rows() + 1) : o.rows();
    this.c += dc;
    if (this.c >= o.head.length) this.r + 1 < n ? ((this.c = 0), this.r++) : (this.c = o.head.length - 1);
    if (this.c < 0) this.r > 0 ? ((this.c = o.head.length - 1), this.r--) : (this.c = 0);
    this.r = Math.max(0, Math.min(n - 1, this.r + dr));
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
      if (a === 'ac') this.ed = null;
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
        if (this.commit()) this.go(a === 'up' ? -1 : 1, 0);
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
      this.ed = new Editor(isMath(this.app.set) && this.app.model.id === '991es');
      return editKey(this.ed, a, this.app);
    }
  }
  exit() {
    this.o.exit ? this.o.exit() : this.app.pop();
  }
}

export class BaseScreen implements Screen {
  ed = new Editor(false);
  base: Base = 10;
  res: number | null = null;
  err: CalcError | null = null;
  constructor(private app: App) {}
  /** how many binary digits a number has on this model */
  private bits = (b: Base): number => (b === 2 ? (this.app.hi ? 32 : this.app.model.id === '991es' ? 16 : 10) : b === 8 && this.app.model.id === '100ms' ? 30 : 32);
  html() {
    if (this.err) return errHtml(this.app, this.err.kind);
    const m = this.app.model.id, ms = m === '100ms', tag = { 10: 'Dec', 16: 'Hex', 2: 'Bin', 8: 'Oct' }[this.base];
    const line = this.ed.html(this.res === null).replace(/b:([dhbo])/g, '$1');
    let v: string;
    try {
      v = this.res === null ? (ms || m === '991es' ? fmtBase(0, this.base, this.bits(this.base), !ms) : '') : fmtBase(this.res, this.base, this.bits(this.base), !ms);
    } catch {
      return errHtml(this.app, 'Math');
    }
    if (ms) return `<div class="ex">${line}</div><div class="an bs">${v}<sub>${{ 10: 'd', 16: 'H', 2: 'b', 8: 'o' }[this.base]}</sub></div>`;
    if (m === '991es') return `<div class="ex">${line}</div><div class="an bs"><span class="lb">${tag}</span>${v.replace(/ /g, '')}</div>`;
    return `<div>[${tag}]</div><div class="ex">${line}</div><div class="an${this.base === 2 ? ' bin' : ''}">${v}</div>`;
  }
  act(a: string, key?: Key): boolean | void {
    if (this.err) return (this.err = null), a === 'ac' && this.ed.set([]), true;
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
    if (a.startsWith('i:') && !/^i:([0-9A-FMXY]|\+|−|×|÷|\(|\)|Ans|and|or|xor|xnor|Not\(|Neg\(|b:[dhbo])$/.test(a)) return true;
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
