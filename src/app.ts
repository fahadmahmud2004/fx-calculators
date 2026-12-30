// The calculator itself: builds the body, routes key presses, keeps memory.
import qrcode from 'qrcode-generator';
import { cx, num, ONE, rat, ZERO, type C, type R } from './num';
import { parse, type Env, type M, type Row, type V } from './eval';
import { DEFAULT_SETUP, isMath, rounded, type Setup } from './format';
import { MODELS, type Key, type Model, type ModelId } from './models';
import { look } from './editor';
import { CalcScreen, GridScreen, MenuScreen, PagesScreen, TextScreen, type Screen } from './screens';
import type { Reg, StatRow } from './tools';
import * as modes from './modes';
import { editMatrix } from './cw';
import { feel, keyDown, keyUp } from './feel';
import { goodbye, REPLAY, skin, tongue, type Box } from './skins';
import { CONSTS, CONVS } from './data';

export type Mode = 'comp' | 'cmplx' | 'base' | 'mat' | 'vct' | 'stat' | 'dist' | 'sheet' | 'table' | 'eqn' | 'ineq' | 'ratio' | 'box';
export interface AppOpts {
  /** the only model or colour to show; nothing else can be picked */
  model?: ModelId;
  edition?: string;
  /** localStorage name for memories and settings; empty keeps nothing */
  store: string;
  /** ends every listener on the window */
  signal: AbortSignal;
  /** whether the computer keyboard belongs to this calculator just now */
  typing: () => boolean;
}
interface Saved {
  model: ModelId;
  editions: Partial<Record<ModelId, string>>;
  setups: Partial<Record<ModelId, Setup>>;
  vars: Record<string, C>;
  mats: Record<string, M | undefined>;
  fn: { f?: Row; g?: Row };
  range: R[];
  rows: StatRow[];
  kind: Reg;
  sheet: Record<string, Row>;
  dist?: Record<string, number>;
  sound: boolean;
  vibrate: boolean;
  size?: number;
}
/** The 100MS has one line, and answers in mixed fractions. */
const fresh = (id: ModelId): Setup => ({ ...DEFAULT_SETUP, ...(id === '100ms' ? { io: 'line', frac: 'abc', seg: true } : {}) });
const pack = (o: unknown) => JSON.stringify(o, (_, v) => (typeof v === 'bigint' ? { $: String(v) } : v));
const unpack = (s: string) => JSON.parse(s, (_, v) => (v && typeof v === 'object' && typeof v.$ === 'string' ? BigInt(v.$) : v));

/** The parts of the fx-100MS's glass that are not lit now and still show faintly: signs, twelve boxes for letters, ten figures and the exponent. */
const UNLIT = `<div class="gh" aria-hidden="true">${([[1.5, 'S'], [5, 'A'], [9, 'hyp'], [15.5, 'M'], [19.5, 'STO'], [27, 'RCL'], [36, 'SD'], [41, 'REG'], [48, 'CMPLX'], [62, 'D'], [65.5, 'R'], [69, 'G'], [72.6, 'FIX'], [77, 'SCI'], [82, 'Eng']] as [number, string][]).map(([x, l]) => `<b style="left:${x}%">${l}</b>`).join('')}<i class="gc"></i><i class="gd">8.8.8.8.8.8.8.8.8.8.</i><i class="gs">−</i><i class="ge">88</i></div>`;
/** the arrows at the right end of the display of the 100MS */
const msArrow = (c: string, d: string) => `<svg class="sg ${c}" viewBox="0 0 12 8"><path d="${d}"/></svg>`;
const GO = { right: msArrow('go', 'M0 2.900h6V.500L12 4 6 7.500V5.100H0z'), left: msArrow('go', 'M12 2.900H6V.500L0 4l6 3.500V5.100h6z') };
const msSide = (s: string) =>
  `${s.includes('R⇔I') ? '<em class="rx">R⇔I</em>' : ''}${s.includes('▼') ? msArrow(s.includes('▲') ? 'dn two' : 'dn', 'M0 1h12L6 7z') : ''}${s.includes('▲') ? msArrow('up', 'M0 7h12L6 1z') : ''}${s.includes('→') ? GO.right : s.includes('←') ? GO.left : ''}${s.includes('Disp') ? '<em class="di">Disp</em>' : ''}`;
/** the arrow that says there is more above */
const TRI = '<i class="tri id"></i>';
export class App {
  model: Model = MODELS['991ex'];
  /** the width in px chosen with the slider; none means the page's own */
  size?: number;
  mode: Mode = 'comp';
  stack: Screen[] = [];
  vars: Record<string, C> = {};
  mats: Record<string, M | undefined> = {};
  fn: { f?: Row; g?: Row } = {};
  range: R[] = [ONE, num(5), ONE];
  statRows: StatRow[] = [];
  statKind: Reg = '1var';
  /** a regression has been chosen for the statistics screen of the CW */
  statReg = false;
  /** the parameters of the CW's Distribution app */
  dist: Record<string, number> = {};
  sheet: Record<string, Row> = {};
  editions: Partial<Record<ModelId, string>> = {};
  setups: Partial<Record<ModelId, Setup>> = {};
  shift = false;
  alpha = false;
  wasShift = false;
  sto = false;
  rcl = false;
  hyp = false;
  off = false;
  private keys = new Map<string, Key>();
  private dev!: HTMLElement;
  private body!: HTMLElement;
  private status!: HTMLElement;
  onchange?: () => void;

  constructor(private host: HTMLElement, private o: AppOpts) {
    this.load();
    if (o.model) this.model = MODELS[o.model];
    this.home();
    this.build();
    this.listen();
  }

  /** Input/Output as the setup has it, whatever the app in use does with it */
  get io() {
    return (this.set, this.setups[this.model.id]!.io);
  }
  get set(): Setup {
    const s = (this.setups[this.model.id] ??= fresh(this.model.id));
    // the ES PLUS works on one line in these modes, whatever the setup says
    if (this.hi && isMath(s) && /^(stat|dist|sheet|mat|vct|base)$/.test(this.mode)) return { ...s, io: s.io === 'math' ? 'line' : 'lineDec' };
    return this.model.id === '991es' && /^(stat|base|mat|vct)$/.test(this.mode) ? { ...s, io: 'line' } : s;
  }
  /** the ClassWiz pair, with the fine display */
  get hi(): boolean {
    return this.model.id === '991ex' || this.model.id === '991cw';
  }
  get edition(): string {
    return this.o.edition ?? this.editions[this.model.id] ?? 'black';
  }
  get top(): Screen {
    return this.stack[this.stack.length - 1];
  }

  // ── memory ──────────────────────────────────────────────────────────────
  private load() {
    if (!this.o.store) return;
    try {
      const s = unpack(localStorage.getItem(this.o.store) ?? '{}') as Partial<Saved>;
      if (s.model && MODELS[s.model]) this.model = MODELS[s.model];
      this.editions = s.editions ?? {};
      for (const [k, v] of Object.entries(s.setups ?? {})) this.setups[k as ModelId] = { ...fresh(k as ModelId), ...v };
      this.vars = s.vars ?? {};
      this.mats = s.mats ?? {};
      this.fn = s.fn ?? {};
      if (s.range?.length === 3) this.range = s.range;
      this.statRows = s.rows ?? [];
      this.statKind = s.kind ?? '1var';
      this.sheet = s.sheet ?? {};
      this.dist = s.dist ?? {};
      feel.sound = s.sound ?? true;
      feel.vibrate = s.vibrate ?? true;
      this.size = s.size;
    } catch {
      /* a damaged or blocked store: start fresh */
    }
  }
  save() {
    if (!this.o.store) return;
    try {
      const s: Saved = {
        model: this.model.id, editions: this.editions, setups: this.setups, vars: this.vars, mats: this.mats, fn: this.fn, range: this.range,
        rows: this.statRows, kind: this.statKind, sheet: this.sheet, dist: this.dist, sound: feel.sound, vibrate: feel.vibrate, size: this.size,
      };
      localStorage.setItem(this.o.store, pack(s));
    } catch {
      /* private window */
    }
  }
  reset(what: 'setup' | 'memory' | 'all') {
    if (what !== 'memory') this.setups[this.model.id] = fresh(this.model.id);
    if (what !== 'setup') {
      this.vars = {};
      if (what === 'all') this.clearData();
    }
    this.mode = 'comp';
    this.home();
    this.save();
  }
  /** matrices, functions, lists and what the apps were given */
  clearData() {
    (this.mats = {}), (this.fn = {}), (this.statRows = []), (this.sheet = {}), (this.dist = {}), (this.range = [ONE, num(5), ONE]);
  }
  /** Going from one app of the CW to another forgets the last matrix and the range of the table. */
  leaveApp() {
    delete this.mats.MatAns;
    delete this.mats.VctAns;
    this.range = [ONE, num(5), ONE];
    this.statKind = '1var';
  }
  setup(p: Partial<Setup>) {
    // boxes and one line cannot be read in each other's way
    if (p.io && this.model.id === '991cw' && /^math/.test(p.io) !== isMath(this.set)) this.fn = {};
    const was = this.set.io;
    Object.assign(this.setups[this.model.id] ?? this.set, p);
    const t = this.stack[0];
    if (p.io && t instanceof CalcScreen && p.io !== was) (t.hist = []), (t.at = 0), t.reset();
    this.save();
  }
  env(mode: string = this.mode): Env {
    const env: Env = { year: { '991ex': 2010, '991cw': 2018, '991es': 2006, '100ms': 2006 }[this.model.id], angle: this.set.angle, p5: this.model.id === '100ms', round: (v) => rounded(v, this.set), complex: mode === 'cmplx', vars: this.vars, mats: this.mats };
    if (mode === 'stat') env.stat = modes.statEnv(this);
    try {
      if (this.fn.f) env.f = parse(this.fn.f)[0];
      if (this.fn.g) env.g = parse(this.fn.g)[0];
    } catch {
      /* an unfinished f(x) only matters when it is used */
    }
    return env;
  }
  remember(v: V) {
    if (v.t === 'm') this.mats[v.vec ? 'VctAns' : 'MatAns'] = v;
    else {
      if (v.t === 'p' && v.names[0]) {
        const [a, b] = this.model.id === '100ms' ? ['E', 'F'] : ['X', 'Y'];
        this.vars[a] = cx(v.a);
        this.vars[b] = cx(v.b);
      }
      this.vars.PreAns = this.vars.Ans ?? cx(ZERO);
      this.vars.Ans = v.t === 'p' ? cx(v.a) : v;
    }
    this.save();
  }

  // ── screens ─────────────────────────────────────────────────────────────
  home() {
    this.stack = [new CalcScreen(this)];
  }
  enter(m: Mode) {
    // what a mode holds is gone once it is left, as on the machine
    if (m !== 'sheet') this.sheet = {};
    if (m !== 'stat') this.statRows = [];
    this.mode = m;
    this.shift = this.alpha = this.sto = this.rcl = false;
  }
  root(s: Screen) {
    this.stack = [s];
  }
  push(s: Screen) {
    this.stack.push(s);
  }
  pop() {
    if (this.stack.length > 1) this.stack.pop();
  }
  closeMenus() {
    while (this.stack.length > 1 && this.top.over) this.stack.pop();
  }
  type(tok: string) {
    this.exec('i:' + tok);
  }
  exec(a: string) {
    this.closeMenus();
    this.top.act(a);
  }
  store(name: string) {
    this.closeMenus();
    const t = this.top;
    if (t instanceof CalcScreen) return t.store(name);
    if (t instanceof GridScreen && t.o.store) return t.o.store(name);
    const v = t instanceof PagesScreen ? t.value : t instanceof GridScreen ? t.o.value?.(t.r, t.c) : undefined;
    if (v) (this.vars[name] = v), this.save();
  }
  /** the data line DT added last, for DT again */
  lastData: StatRow | null = null;
  baseMenu() {
    modes.baseOptions(this);
  }

  /** the ClassWiz shows a matrix answer on a screen of its own */
  matrix(name: string) {
    this.model.id === '991cw' ? editMatrix(this, name) : modes.editMat(this, name);
  }
  private slept = false;
  private idleAt = 0;
  /** The CW turns itself off when nothing is pressed for a while. ON brings the same screen back. */
  private idle() {
    clearTimeout(this.idleAt);
    if (this.model.id === '991cw' && !this.off) this.idleAt = window.setTimeout(() => ((this.off = this.slept = true), this.draw()), (this.set.apo ?? 10) * 60000);
  }
  /** Get Started: CASIO's own guide, as a code to scan. */
  guide() {
    this.code('https://support.casio.com/global/en/calc/manual/fx-570CW_991CW_en/');
  }
  // ── keys ────────────────────────────────────────────────────────────────
  press(id: string) {
    const k = this.keys.get(id);
    if (!k) return;
    this.idle();
    if (this.off) {
      if (id === 'on') (this.off = false), this.slept ? (this.slept = false) : this.home(), this.wake(), this.draw();
      return;
    }
    const a = k.act;
    if (a === 'shift') (this.shift = !this.shift), (this.alpha = false);
    else if (a === 'alpha') (this.alpha = !this.alpha), (this.shift = false);
    else {
      const act = this.shift ? k.sAct ?? a : this.alpha ? k.aAct ?? a : a;
      this.wasShift = this.shift || this.alpha;
      this.shift = this.alpha = false;
      this.route(act, k);
    }
    this.draw();
  }
  /** The variable a key stands for in STO and RCL. */
  private varOf(k: Key): string | null {
    const t = [k.aAct, k.act].map((a) => a?.slice(2)).find((x) => x && /^[A-FMXYZ]$/.test(x));
    return t ?? null;
  }
  route(a: string, k: Key) {
    const t: Screen = this.top;
    if (this.sto || this.rcl) {
      const name = this.varOf(k), store = this.sto;
      this.sto = this.rcl = false;
      if (name) {
        this.closeMenus();
        if (store) return this.store(name);
        t.act('i:' + name);
        if (t instanceof CalcScreen && t.ed.row.length === 1) t.act('eq');
        return;
      }
      if (a === 'ac' || a === 'sto' || a === 'rcl') return;
    }
    if (this.hyp) {
      this.hyp = false;
      const h = /^i:(sin|cos|tan)(⁻¹)? $/.exec(a);
      if (h) a = `i:${h[1]}h${h[2] ?? ''} `;
    }
    const ms = this.model.id === '100ms';
    switch (a) {
      case 'on': if (this.model.id === '991cw') this.fn = {}; this.enter('comp'); this.home(); this.wake(); return;
      case 'off': this.off = this.bye = true; clearTimeout(this.byeAt); this.byeAt = window.setTimeout(() => ((this.bye = false), this.draw()), 1000); return;
      case 'menu':
        if (t instanceof MenuScreen && ms) return void t.act('menu');
        this.closeMenus();
        return modes.modeMenu(this);
      case 'setup': this.closeMenus(); return modes.setupMenu(this);
      case 'reset': this.closeMenus(); return modes.resetMenu(this);
      case 'const': if (this.mode === 'base' || (this.model.id === '991es' && this.mode === 'table')) return; this.closeMenus(); return modes.constMenu(this);
      case 'conv': if (this.mode === 'base' || (this.model.id === '991es' && this.mode === 'table')) return; this.closeMenus(); return modes.convMenu(this);
      case 'optn': if (t.act(a) || !this.stack.includes(t)) return; if (t instanceof MenuScreen) return void t.act('back'); return modes.optn(this);
      case 'catalog': this.closeMenus(); return modes.catalog(this);
      case 'func': this.closeMenus(); return modes.funcMenu(this);
      case 'recall': this.closeMenus(); return modes.recallMenu(this);
      case 'format': return this.mode === 'base' ? void t.act(a) : modes.formatMenu(this);
      case 'sto': this.sto = true; return;
      case 'rcl': this.rcl = true; return;
      case 'hyp': if (ms) this.hyp = true; else modes.hypMenu(this); return;
      case 'drg': this.closeMenus(); return modes.drgMenu(this);
      case 'qr': return this.qr();
      case 'ms1': case 'ms2': case 'ms3': case 'ms4': case 'ms5': case 'ms6': case 'ms7': case 'ms8': case 'ms9': return modes.msShift(this, +a[2]);
      case 'mode:mat': return this.mode === 'mat' ? modes.matOptions(this, 'Mat') : undefined;
      case 'mode:vct': return this.mode === 'vct' ? modes.matOptions(this, 'Vct') : undefined;
      case 'mode:stat': if (this.mode !== 'stat') return; if (t instanceof GridScreen) return t.o.optn?.(); return modes.statOptions(this);
      case 'mode:cmplx': return this.mode === 'cmplx' ? modes.cplxOptions(this) : undefined;
      case 'mode:base': return this.mode === 'base' ? modes.baseOptions(this) : undefined;
    }
    if (ms) {
      if (this.mode === 'stat' && t instanceof CalcScreen && !t.err) {
        if (a === 'm+' && !t.ed.empty && !t.res) return modes.statData(this, t);
        // DT straight after DT enters the same data once more
        if (a === 'm+' && this.lastData && t.note === 'n=') {
          this.statRows.push({ ...this.lastData });
          this.save();
          t.res = cx(num(this.statRows.reduce((s, r) => s + r.f, 0)));
          return;
        }
        if ((a === 'up' || a === 'down') && this.statRows.length && t.ed.empty) return t.reset(), this.push(new modes.MsData(this, a === 'up' ? this.statRows.length * (this.statKind === '1var' ? 2 : 3) - 1 : 0));
        if (a === 'm-') return;
      }
      if (this.mode === 'cmplx') {
        if (this.wasShift && k.id === 'plus') a = 'i:▸r∠θ';
        else if (this.wasShift && k.id === 'minus') a = 'i:▸a+bi';
        else if (this.wasShift && k.id === 'comma') a = 'i:Conjg ';
        else if (this.wasShift && k.id === 'eq') a = 'ri';
      } else if (a === 'i:Arg ') a = 'i:(';
      if (this.mode === 'eqn' && this.wasShift && k.id === 'eq') a = 'ri';
    }
    if (t.act(a, k) === undefined && (t as Screen).over) this.closeMenus();
  }
  private qr() {
    const t = this.stack[0];
    const row = t instanceof CalcScreen ? t.ed.copy() : [];
    if (!row.length) return this.push(new TextScreen(this, 'Type something first,<br>then make its QR code.'));
    const url = `${location.origin}${location.pathname}?calc-m=${this.model.id}&calc-q=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(row)))))}`;
    this.code(url);
  }
  private code(url: string) {
    const q = qrcode(0, 'L');
    try {
      q.addData(url);
      q.make();
    } catch {
      return this.push(new TextScreen(this, 'Too long for a QR code.'));
    }
    this.push(new TextScreen(this, `<div class="qr">${q.createSvgTag({ scalable: true, margin: 2 })}</div>`));
  }
  /** Opens an expression from a scanned code. */
  open(q: string) {
    try {
      const ok = (r: unknown): r is Row => Array.isArray(r) && r.length < 200 && r.every((x) => (typeof x === 'string' ? x.length < 12 && !/[<>&]/.test(x) : x && typeof x.k === 'string' && Array.isArray(x.s) && x.s.every(ok)));
      const row = JSON.parse(decodeURIComponent(escape(atob(q))));
      if (!ok(row)) return;
      parse(row);
      this.home();
      (this.top as CalcScreen).ed.set(row);
      this.draw();
    } catch {
      /* not one of ours */
    }
  }

  /** the slide cover is on the machine, so nothing can be pressed */
  covered = false;
  private disc: HTMLElement | null = null;
  private bye = false;
  private byeAt = 0;
  private beams: HTMLElement[] = [];
  /** what the two parts of the display hold now, so equal content is not laid out again */
  private shown = ['', ''];
  /** Slides the reflections; they are layers of their own, so nothing is redrawn. */
  light(x: number, y: number) {
    for (const b of this.beams) b.style.transform = `translate3d(${(x * 13).toFixed(1)}%, ${b.parentElement!.className === 'shine' ? (y * 5).toFixed(1) : 0}%, 0)`;
  }
  onbuild?: () => void;
  // ── the body ────────────────────────────────────────────────────────────
  pick(model: ModelId, edition?: string) {
    if (model !== this.model.id) {
      this.model = MODELS[model];
      this.mode = 'comp';
      this.off = false;
      this.home();
    }
    if (edition) this.editions[model] = edition;
    this.save();
    this.build();
    this.onchange?.();
  }
  build() {
    const m = this.model, ed = this.edition, classic = ed === 'classic', sk = skin(m.id, classic), ms = m.id === '100ms', cw = m.id === '991cw';
    this.keys.clear();
    // legends that the real machine puts between two little hooks
    const hook = (k: Key, c: 's' | 'a' | 'b') =>
      cw ? false : c === 'a' ? !ms && /^[A-F]$/.test(k.a ?? '') : c === 's' ? (k.id === 'neg' && !/log/.test(k.s ?? '')) || /^(MATRIX|VECTOR|STAT|CMPLX|BASE|S-SUM|S-VAR|DISTR)$/.test(k.s ?? '') : /[▸⇔]/.test(k.b ?? '');
    const leg = (k: Key, c: 's' | 'a' | 'b') => (k[c] ? `<span class="l${c}${hook(k, c) ? ` hk h-${/^[A-Z]{4,}$/.test(k.s ?? '') ? k.s!.toLowerCase() : c}` : ''}">${k[c]}</span>` : '');
    const key = (k: Key | null, zone: string, box: Box): string => {
      if (!k) return '';
      this.keys.set(k.id, k);
      const order = ms && /^(plus|minus|eq)$/.test(k.id) ? 'bsa' : zone === 'top' ? 'bsa' : 'sba';
      const l = [...order].map((c) => leg(k, c as 's')).join(''), n = [k.s, k.a, k.b].filter(Boolean).length;
      const side = n === 1 && zone !== 'top' && (k.a || (ms && /^n[4-9]$/.test(k.id))) ? ' end' : '';
      return `<span class="kc ${zone}c k-${k.id}" style="--x:${box[0]};--y:${box[1]};--w:${box[2]};--k:${box[3]}">${l ? `<span class="lg n${n}${side}">${l}</span>` : ''}<button type="button" class="key ${zone}${k.tone ? ' ' + k.tone : ''}" data-k="${k.id}" aria-label="${k.aria}"><span class="cap"><span class="ci">${classic && k.id === 'exp' && ms ? 'EXP' : k.cap}</span></span></button>${k.u ? `<span class="lu">${k.id === 'mem' ? '<i>DT</i><span>CL</span>' : `<span>${k.u}</span>`}</span>` : ''}</span>`;
    };
    const rows = (r: (Key | null)[][], z: 'sci' | 'num', c: string) => r.map((row, i) => row.map((k, j) => key(k, c, [sk[z].x[j], sk[z].y[i], sk[z].w, sk[z].h])).join('')).join('');
    // the one-piece cursor pads: a tilting disc, or the split ring of the EX
    const disc = sk.at.disc, ring = sk.at.ring;
    const pad = (k: Key): Box => {
      if (!disc) return sk.at[k.id] ?? ring;
      const [x, y, w, h] = disc, q = { up: [0, -0.33], down: [0, 0.33], left: [-0.33, 0], right: [0.33, 0] }[k.id] ?? [0, 0];
      return [x + q[0] * w, y + q[1] * h, w * 0.36, h * 0.34];
    };
    const isNav = (k: Key) => ['up', 'down', 'left', 'right', 'ok', 'pgup', 'pgdn'].includes(k.id);
    const place = ([x, y, w, h]: number[]) => `left:calc(${x}*var(--u));top:calc(${y}*var(--u));width:calc(${w}*var(--u));height:calc(${h}*var(--u))`;
    this.host.innerHTML = `<div class="dev m-${m.id} e-${ed}${classic ? ' classic' : ' second'}${m.id === '991ex' || cw ? ' hi' : ''}" lang="en" role="group" aria-label="${m.name}" style="--h:${sk.h}">
      <div class="mach">${cw ? tongue() : ''}<div class="base"><div class="shade"></div>${sk.svg}</div>
        ${sk.solar ? `<div class="sol" style="${place(sk.solar)}"><i class="beam"></i></div>` : ''}<div class="shine"><i class="beam"></i></div>
        <div class="plate" data-plate style="height:calc(${sk.lcd[1] - 2}*var(--u))"></div>
        <div class="lcd" style="${place(sk.lcd)}">${ms ? UNLIT : ''}<div class="ind"></div><div class="scr" role="status" aria-live="polite"></div>${ms ? '' : goodbye(this.hi ? 192 : 96)}<div class="glare"><i class="beam"></i></div></div>
        ${disc ? `<div class="disc" style="${place([disc[0] - disc[2] / 2, disc[1] - disc[3] / 2, disc[2], disc[3]])}">${ms ? REPLAY : '<span>REPLAY</span>'}</div>` : ''}
        ${disc || ring ? `<div class="pad" data-pad style="${place(disc ? [disc[0] - disc[2] / 2, disc[1] - disc[3] / 2, disc[2], disc[3]] : [ring[0] - ring[2] / 2, ring[1] - ring[3] / 2, ring[2], ring[3]])}"></div>` : ''}
        ${m.top.map((k) => key(k, isNav(k) ? 'nv' : 'top', isNav(k) ? pad(k) : sk.at[k.id])).join('')}${ms && !classic ? '<span class="cpy">COPY</span>' : ''}
        ${rows(m.sci, 'sci', 'sk')}${rows(m.num, 'num', 'nk')}
      </div>
      <div class="cclip"><div class="cov"><div class="shade"></div>${sk.cover}</div></div></div>`;
    this.dev = this.host.firstElementChild as HTMLElement;
    this.body = this.dev.querySelector('.scr')!;
    this.status = this.dev.querySelector('.ind')!;
    this.disc = this.dev.querySelector('.disc');
    this.shown = ['', ''];
    this.beams = [...this.dev.querySelectorAll<HTMLElement>('.beam')];
    this.onbuild?.();
    this.draw();
  }
  /** ON: the whole display goes blank for a moment, then the signs come back, then the line. */
  private wake() {
    this.shown[1] = ''; // a fresh line, so the cursor starts lit
    const gone = [{ visibility: 'hidden' }, { visibility: 'hidden' }];
    this.status.animate?.(gone, 220);
    this.body.animate?.(gone, 320);
  }
  draw() {
    look.ms = this.model.id === '100ms';
    look.old = this.edition === 'classic';
    look.caps = !this.hi;
    look.cw = this.model.id === '991cw';
    look.ex = this.model.id === '991ex';
    const s = this.set, t = this.top;
    this.dev.classList.toggle('off', this.off);
    this.dev.classList.toggle('byes', this.off && this.bye);
    this.dev.classList.toggle('sh', this.shift);
    this.dev.classList.toggle('al', this.alpha);
    const ink = String(Math.min(1, 0.7 + s.contrast * 0.05));
    if (this.dev.style.getPropertyValue('--ink') !== ink) this.dev.style.setProperty('--ink', ink);
    const mode = { cmplx: 'CMPLX', stat: this.model.id === '100ms' ? (this.statKind === '1var' ? 'SD' : 'REG') : 'STAT', mat: 'MAT', vct: 'VCT', base: '' }[this.mode as string] ?? '';
    const box = (c: string) => `<i class="bxd">${c}</i>`;
    const ang = { deg: 'D', rad: 'R', gra: 'G' }[s.angle], hasM = !!this.vars.M && this.vars.M.re.v !== 0, hi = this.hi;
    let ind: string;
    // every sign has its own fixed place on the glass
    const put = (c: boolean, x: number, h: string) => (c ? `<b style="left:${x}%">${h}</b>` : '');
    if (hi) {
      const full = !t.bare, cw = this.model.id === '991cw';
      ind = [
        put(this.shift, 0.5, box('S')), put(this.alpha, 5, box('A')), put(this.sto, 13.5, '→'), put(full && isMath(s) && this.mode !== 'base', cw ? 12.2 : 20.5, '<svg class="mth" viewBox="0 0 14 8"><path d="M.500 4.500 1.500 4 2.800 7.300 4.500 .600H9.200M8.600 2.500H5.500v4.700h3.600"/><path d="M9.300 5.200 13 2" style="stroke-width:1.700"/><path d="M8 4.300v2.100h2.200z" style="fill:currentColor;stroke:none"/></svg>'),
        put(full && this.mode !== 'base', cw ? { deg: 21.9, rad: 26, gra: 30 }[s.angle] : 29.5, `<i class="bxd o">${ang}</i>`), put(full && s.fmt.t !== 'norm', cw && s.fmt.t === 'sci' ? 42 : 34.5, s.fmt.t === 'fix' ? 'FIX' : 'SCI'), put(full && hasM, this.model.id === '991ex' ? 8.6 : 46, 'M'), put(full && s.eng, 51, 'E'),
        put(full && (this.mode === 'cmplx' || (this.mode === 'eqn' && s.roots && (!cw || !!(t as { o?: { roots?: boolean } }).o?.roots))), cw ? (s.cplx === 'polar' ? 57.5 : 54.5) : 60.5, s.cplx === 'polar' ? '∠' : '<i class="im">i</i>'), cw ? put(!!t.ind?.includes('▼'), 76.3, TRI.replace('id', 'dn')) + put(!!t.ind?.includes('▲'), 80.6, TRI) : put(!!t.ind, t.ind === '◀' ? 73.5 : 76, t.ind ?? ''),
        put(true, 94.5, '<svg class="sun" viewBox="0 0 20 20"><circle cx="10" cy="10" r="3.4"/><path d="M10 1v4M10 15v4M1 10h4M15 10h4M3.600 3.600l2.800 2.800M13.600 13.600l2.800 2.800M16.400 3.600l-2.800 2.800M6.400 13.600l-2.800 2.800"/></svg>'),
      ].join('');
    } else {
      // measured on photos of an fx-100MS and an fx-991ES PLUS
      const ms = this.model.id === '100ms', turn = { deg: 0, rad: 1, gra: 2 }[s.angle];
      const at = ms ? { m: 15.5, sto: 19.5, rcl: 27, mode: { SD: 36, REG: 41 }[mode] ?? 48, ang: 62, step: 3.5, fix: 72.6, sci: 77 } : { m: 9.5, sto: 12, rcl: 17, mode: { stat: 22.5, cmplx: 32, mat: 41, vct: 47.5 }[this.mode as string] ?? 31, ang: 56, step: 3.4, fix: 67, sci: 71.500 };
      const side = ms ? msSide(t.ind ?? '') : `<em>${t.ind ?? ''}</em>`;
      ind = ms && t.cls === 'flat' ? side : [
        put(this.shift, 1.5, box('S')), put(this.alpha, 5, box('A')), put(this.hyp, 9, 'hyp'), put(hasM, at.m, 'M'), put(this.sto, at.sto, 'STO'), put(this.rcl, at.rcl, 'RCL'), put(!!mode, at.mode, mode),
        put(this.mode !== 'base', at.ang + turn * at.step, box(ang)), put(s.fmt.t !== 'norm', s.fmt.t === 'fix' ? at.fix : at.sci, s.fmt.t === 'fix' ? 'FIX' : 'SCI'), put(ms && s.eng, 82, 'Eng'), put(isMath(s) && !ms && this.mode !== 'base', t.ind?.includes('Disp') ? 74 : 82, 'Math'), side,
      ].join('');
    }
    if (ind !== this.shown[0]) this.status.innerHTML = this.shown[0] = ind;
    const cls = `scr ${t.cls ?? ''}`, html = this.off ? '' : t.html();
    if (this.body.className !== cls) this.body.className = cls;
    else if (html === this.shown[1] && !this.wide) return;
    this.body.innerHTML = this.shown[1] = html;
    this.fit();
  }
  /** how far a wide answer of the ClassWiz has been moved, and whether there is one */
  pan = 0;
  wide = false;
  private panned = '';
  /** Shrinks a wide answer to the display and keeps the cursor in sight. */
  fit() {
    const an = this.body.querySelector<HTMLElement>('.an, .lr:last-child');
    if (this.panned !== an?.innerHTML) (this.pan = 0), (this.panned = an?.innerHTML ?? '');
    this.wide = this.hi && !!an && an.scrollWidth > an.clientWidth + 2 && !an.querySelector('br');
    if (an && this.wide) {
      // the ClassWiz moves the answer under its display
      const dot = parseFloat(getComputedStyle(this.body).fontSize) / 16.667, room = an.scrollWidth - an.clientWidth;
      this.pan = Math.max(0, Math.min(this.pan, Math.ceil(room / (33 * dot))));
      an.classList.add('pan');
      an.scrollLeft = this.pan * 33 * dot;
      const box = this.body.getBoundingClientRect(), at = an.getBoundingClientRect(), k = box.width / this.body.offsetWidth || 1;
      const put = (d: string, side: string) => this.body.insertAdjacentHTML('beforeend', `<span class="more" style="${side}:0;top:${(at.bottom - box.top) / k - Math.min(at.height / k / 2 + 6.5 * dot, 14 * dot)}px"><svg viewBox="0 0 9 13"><path d="${d}" style="fill:currentColor"/></svg></span>`);
      if (an.scrollLeft < room - 2) put('M1.500 2.500 7.500 6.500 1.500 10.500z', 'right');
      if (an.scrollLeft > 2) put('M7.500 2.500 1.500 6.500 7.500 10.500z', 'left');
    } else if (an?.className.startsWith('an')) {
      // a number being typed here leaves room for its cursor, so the cursor neither moves nor shrinks it
      const typing = an.querySelector<HTMLElement>('[data-cur]');
      if (typing) an.style.paddingRight = `${Math.ceil(typing.offsetWidth)}px`;
      const size = parseFloat(getComputedStyle(an).fontSize);
      let k = Math.max(0.55, Math.min(1, an.clientWidth / an.scrollWidth));
      // a tall matrix takes the room under the line that was typed
      const mx = an.querySelector<HTMLElement>('.mx');
      if (mx) {
        const room = this.body.clientHeight - (this.body.querySelector<HTMLElement>('.ex')?.offsetHeight ?? 0);
        k = Math.max(0.4, Math.min(k, (room - 4) / mx.offsetHeight));
      }
      if (k < 1) an.style.fontSize = `${k * size}px`;
    }
    // a tall line and a tall answer share rows when they stand beside each other
    const line = this.body.querySelector<HTMLElement>('.ex');
    if (this.hi && line && an?.classList.contains('an') && !this.wide && line.scrollHeight > line.clientHeight + 1 && line.scrollHeight <= this.body.clientHeight + 1 && line.scrollWidth <= line.clientWidth + 1) {
      const wide = (el: HTMLElement) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        return r.getBoundingClientRect();
      };
      if (wide(line).right + 4 < wide(an).left) {
        const over = line.scrollHeight - line.clientHeight;
        line.style.flex = 'none';
        line.style.height = `${line.scrollHeight}px`;
        an.style.marginTop = `${-over}px`;
      }
    }
    const list = this.body.querySelector<HTMLElement>('.ml'), on = list?.querySelector<HTMLElement>('.on');
    if (list && on) list.scrollTop = Math.max(0, on.offsetTop - list.offsetTop + on.offsetHeight - list.clientHeight);
    const ll = this.body.querySelector<HTMLElement>('.lns');
    if (ll) ll.scrollTop = ll.scrollHeight;
    const cur = this.body.querySelector<HTMLElement>('[data-cur]');
    for (let p = cur?.parentElement; cur && p && p !== this.dev; p = p.parentElement) {
      // a box as wide as its number grows by the cursor, which would else push the first digit out
      const css = getComputedStyle(p), own = p.style.paddingRight;
      if (css.overflowX !== 'visible' && p.scrollWidth > p.clientWidth && p.scrollWidth - p.clientWidth <= cur.offsetWidth + 1) {
        p.style.paddingRight = `${parseFloat(css.paddingRight) + cur.offsetWidth + 1}px`;
        if (p.scrollWidth > p.clientWidth) p.style.paddingRight = own;
      }
      if (p.scrollWidth <= p.clientWidth && p.scrollHeight <= p.clientHeight) continue;
      const a = cur.getBoundingClientRect(), b = p.getBoundingClientRect();
      if (this.model.id === '100ms' && p.className === 'ex') {
        // this display moves its line by whole letters
        const w = b.width / 12, by = a.right > b.right + 1 ? Math.ceil((a.right - b.right - 1) / w) : a.left < b.left - 1 ? -Math.ceil((b.left - a.left - 1) / w) : 0;
        if (by) p.scrollLeft = Math.round(p.scrollLeft / w + by) * w;
        continue;
      }
      if (a.right > b.right - 6) p.scrollLeft += a.right - b.right + 12;
      else if (a.left < b.left) p.scrollLeft -= b.left - a.left + 12;
      if (a.bottom > b.bottom) p.scrollTop += a.bottom - b.bottom + 2;
      else if (a.top < b.top) p.scrollTop -= b.top - a.top + 2;
    }
    // a line too long for the display goes on behind an arrow
    if (this.model.id === '100ms') {
      const line = this.body.querySelector<HTMLElement>('.ex');
      // the line keeps one empty place at its end for the cursor
      if (line && line.scrollWidth - line.clientWidth - line.scrollLeft > line.clientWidth / 12 + 2) this.body.insertAdjacentHTML('beforeend', GO.right);
      else if (line && line.scrollLeft > 2) this.body.insertAdjacentHTML('beforeend', GO.left);
    }
    const es = this.model.id === '991es', ex = this.hi || es ? this.body.querySelector<HTMLElement>('.ex') : null;
    if (ex) {
      const dot = parseFloat(getComputedStyle(ex).fontSize) / (es ? 10 : 16.667), more = ex.scrollWidth - ex.clientWidth - ex.scrollLeft > 2, less = ex.scrollLeft > 2;
      const put = (c: string, side: string) => ex.insertAdjacentHTML('afterend', `<span class="more" style="${side}:0;top:${ex.offsetTop + (ex.clientHeight - 13 * dot) / 2}px"><svg viewBox="0 0 9 13"><path d="${c === '▷' ? 'M1.500 2.500 7.500 6.500 1.500 10.500z' : 'M7.500 2.500 1.500 6.500 7.500 10.500z'}"/></svg></span>`);
      if (more) put('▷', 'right');
      if (less) put('◁', 'left');
    }
  }

  private listen() {
    const held = new Map<number, { el: HTMLElement; t: number; timer?: number }>();
    const big = (el: HTMLElement) => el.classList.contains('nk');
    const lean = (el: HTMLElement, on: boolean) => {
      el.classList.toggle('dn', on);
      if (this.disc && el.classList.contains('nv')) this.disc.dataset.p = on ? el.dataset.k : '';
    };
    const drop = (id: number) => {
      const h = held.get(id);
      if (!h) return;
      held.delete(id);
      clearTimeout(h.timer);
      // a very quick tap still shows the key going down
      const up = () => (lean(h.el, false), keyUp(big(h.el)));
      const left = 55 - (performance.now() - h.t);
      if (left > 0) setTimeout(up, left);
      else up();
    };
    // The key moves first and the sum is worked out right after that is on screen.
    // Presses keep their order: the next one finishes whatever is still waiting.
    let waiting: string | null = null;
    const work = () => {
      const id = waiting;
      waiting = null;
      if (id) this.press(id);
    };
    this.host.addEventListener('pointerdown', (e) => {
      let el = (e.target as HTMLElement).closest<HTMLElement>('[data-k]');
      // a one-piece pad gives way wherever it is pressed: the middle and the gaps go to the nearest side
      const pad = el ? null : (e.target as HTMLElement).closest('[data-pad]');
      if (pad) {
        const r = pad.getBoundingClientRect(), x = (e.clientX - r.x) / r.width - 0.5, y = (e.clientY - r.y) / r.height - 0.5;
        if (Math.hypot(x, y) < 0.5) el = this.host.querySelector(`[data-k="${Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down'}"]`);
      }
      if (!el || e.button) return;
      e.preventDefault();
      work();
      lean(el, true);
      keyDown(big(el));
      const id = el.dataset.k!, h: { el: HTMLElement; t: number; timer?: number } = { el, t: performance.now() };
      held.set(e.pointerId, h);
      waiting = id;
      requestAnimationFrame(() => setTimeout(work));
      if (/^(up|down|left|right|del)$/.test(id)) {
        const again = () => {
          this.press(id);
          h.timer = window.setTimeout(again, 90);
        };
        h.timer = window.setTimeout(again, 480);
      }
    });
    for (const n of ['pointerup', 'pointercancel'] as const) window.addEventListener(n, (e) => drop(e.pointerId), { signal: this.o.signal });
    this.host.addEventListener('contextmenu', (e) => e.preventDefault());
    // keyboard and screen-reader activation arrive as clicks without a pointer
    this.host.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-k]');
      if (el && e.detail === 0) this.press(el.dataset.k!);
      const it = (e.target as HTMLElement).closest<HTMLElement>('.scr [data-i]');
      if (it && !this.off) this.top.act('tap:' + it.dataset.i), this.draw();
    });
    window.addEventListener('keydown', (e) => {
      if (!this.o.typing() || e.metaKey || e.ctrlKey || e.altKey || this.off || this.covered) return;
      const f = document.activeElement as HTMLElement | null;
      if (f && (f.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName))) return;
      const inner = (this.host.getRootNode() as ShadowRoot).activeElement;
      if (inner?.closest('button') && !this.host.contains(inner) && /^(Enter| )$/.test(e.key)) return;
      if (f && f.closest('a,button,dialog') && !this.host.contains(f) && /^(Enter| )$/.test(e.key)) return;
      if ((this.host.getRootNode() as ShadowRoot).querySelector('dialog[open]')) return;
      const a = KEYBOARD[e.key];
      if (!a) return;
      e.preventDefault();
      const [act, id] = Array.isArray(a) ? a : [a, ''];
      const k = [...this.keys.values()].find((x) => (id ? x.id === id : x.act === act)) ?? { id: '', cap: '', act, aria: '' };
      const el = this.host.querySelector<HTMLElement>(`[data-k="${k.id}"]`);
      if (el && !e.repeat) {
        el.classList.add('dn');
        keyDown(big(el));
        setTimeout(() => (el.classList.remove('dn'), keyUp(big(el))), 90);
      }
      this.wasShift = false;
      this.shift = this.alpha = false;
      this.route(this.model.id === '100ms' ? act.replace(/^i:(sin|cos|tan|log|ln|√)\($/, 'i:$1 ').replace('t:sqrt', 'i:√ ').replace('t:pow', 'i:^').replace('t:frac', 'i:⌟') : act, k);
      this.draw();
    }, { signal: this.o.signal });
  }
}
const KEYBOARD: Record<string, string | [string, string]> = {
  ...Object.fromEntries('0123456789'.split('').map((d) => [d, `i:${d}`])),
  '.': 'i:.', ',': 'i:,', '+': 'i:+', '-': 'i:−', '*': 'i:×', x: 'i:X', '/': 'i:÷', '(': 'i:(', ')': 'i:)', '^': 't:pow', '!': 'i:!', '%': 'i:%', '=': 'i:=', ':': 'i::',
  Enter: 'eq', Backspace: 'del', Delete: 'del', Escape: 'ac', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  s: 'i:sin(', c: 'i:cos(', t: 'i:tan(', l: 'i:log(', n: 'i:ln(', p: 'i:π', e: 'i:e', i: 'i:i', r: 't:sqrt', f: 't:frac', d: 'sd',
  A: 'i:A', B: 'i:B', C: 'i:C', D: 'i:D', E: 'i:E', F: 'i:F', M: 'i:M', X: 'i:X', Y: 'i:Y',
};
export { CONSTS, CONVS, rat };
