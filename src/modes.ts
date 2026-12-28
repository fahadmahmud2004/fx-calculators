// Mode flows and menus, on top of the generic screens.
import { CW_ICONS } from './cwmenu';
import { EX_ICONS } from './exmenu';
import { add, asRat, neg, CalcError, cx, div, mul, num, rat, real, ZERO, type C, type R } from './num';
import { evaluate, mat, parse, run, type Env, type M, type Node, type Row } from './eval';
import { Editor, look, rowHtml, STAT_HTML, tokenHtml } from './editor';
import { fmtM, fmtNum, fmtR, type Setup } from './format';
import { CONST_GROUPS, CONSTS, CONVS } from './data';
import {
  binomPd, cumulative, estimate, invNorm, normCd, normPd, poisPd, solveIneq, solveLinear, solvePoly, statistics, turning, type Ineq, type Reg, type StatRow,
} from './tools';
import { AskScreen, CalcScreen, DigitsScreen, errHtml, GridScreen, ListScreen, MenuScreen, PagesScreen, TextScreen, BaseScreen, type Field, type MenuItem } from './screens';
import * as cwApps from './cw';
import { at, drawGrid, end, tight } from './cwdraw';
import type { App, Mode } from './app';

const X = '<i class="v">x</i>', Y = '<i class="v">y</i>';
const menu = (app: App, title: string, items: MenuItem[], o: ConstructorParameters<typeof MenuScreen>[3] = {}) => app.push(new MenuScreen(app, title, items, o));
const short = (r: R | undefined, app: App) => (r ? fmtR(r, flat(app)) : '0');
/** The one line under a table of the ES PLUS has no room for a fraction built up. */
const flat = (app: App): Setup => (app.model.id === '991es' ? { ...app.set, io: 'line' } : app.set);
const isCW = (app: App) => app.model.id === '991cw';
const isEX = (app: App) => app.model.id === '991ex' || isCW(app);

// ── Mode menus ────────────────────────────────────────────────────────────
const MODE_NAMES: Record<Mode, string> = {
  comp: 'Calculate', cmplx: 'Complex', base: 'Base-N', mat: 'Matrix', vct: 'Vector', stat: 'Statistics', dist: 'Distribution', sheet: 'Spreadsheet',
  table: 'Table', eqn: 'Equation/Func', ineq: 'Inequality', ratio: 'Ratio', box: 'Math Box',
};
const EX_MODES: Mode[] = ['comp', 'cmplx', 'base', 'mat', 'vct', 'stat', 'dist', 'sheet', 'table', 'eqn', 'ineq', 'ratio'];
const CW_MODES: Mode[] = ['comp', 'stat', 'dist', 'sheet', 'table', 'eqn', 'ineq', 'cmplx', 'base', 'mat', 'vct', 'ratio', 'box'];

export function modeMenu(app: App) {
  const go = (m: Mode) => () => startMode(app, m);
  if (isEX(app)) {
    const list = isCW(app) ? CW_MODES : EX_MODES;
    return menu(app, '', list.map((m): MenuItem => [isCW(app) && m === 'eqn' ? 'Equation' : MODE_NAMES[m], go(m)]), { icons: isCW(app) ? CW_ICONS : EX_ICONS });
  }
  if (app.model.id === '991es')
    return menu(app, '', [['COMP', go('comp')], ['CMPLX', go('cmplx')], ['STAT', go('stat')], ['BASE-N', go('base')], ['EQN', go('eqn')], ['MATRIX', go('mat')], ['TABLE', go('table')], ['VECTOR', go('vct')]], { cols: 2 });
  const angle = (a: Setup['angle']) => () => app.setup({ angle: a });
  menu(app, '', [
    ['COMP', go('comp')], ['CMPLX', go('cmplx')], ['SD', () => startStat(app, '1var')], ['REG', () => regMenuMs(app)], ['BASE', go('base')],
    ['EQN', go('eqn')], ['Deg', angle('deg')], ['Rad', angle('rad')], ['Gra', angle('gra')],
    ['Fix', () => fix(app)], ['Sci', () => sci(app)], ['Norm', () => normM(app)], ['Disp', () => dispMs(app)], ['◀CONT▶', () => app.push(new ContrastScreen(app))],
  ], { pages: [2, 3, 1, 3, 3, 2] });
}
function dispMs(app: App) {
  const cplx: MenuItem[] = app.mode === 'cmplx' || app.mode === 'eqn' ? [['a+bi', () => app.setup({ cplx: 'rect' })], ['r∠θ', () => app.setup({ cplx: 'polar' })]] : [];
  menu(app, '', [
    ['EngON', () => app.setup({ eng: true })], ['EngOFF', () => app.setup({ eng: false })], ...cplx,
    ['ab/c', () => app.setup({ frac: 'abc' })], ['d/c', () => app.setup({ frac: 'dc' })],
    ['Dot', () => app.setup({ mark: 'dot' })], ['Comma', () => app.setup({ mark: 'comma' })],
  ], { pages: cplx.length ? [2, 2, 2, 2] : [2, 2, 2] });
}
const fix = (app: App) => app.push(new DigitsScreen(app, 'Fix', 1, (n) => app.setup({ fmt: { t: 'fix', n } }), [0, 9]));
const sci = (app: App) => app.push(new DigitsScreen(app, 'Sci', 1, (n) => app.setup({ fmt: { t: 'sci', n } }), [0, 9]));
const normM = (app: App) => app.push(new DigitsScreen(app, 'Norm', 1, (n) => app.setup({ fmt: { t: 'norm', n } }), [1, 2]));

export function setupMenu(app: App) {
  if (isCW(app)) return cwApps.settings(app);
  const choose = <K extends keyof Setup>(k: K, title: string, opts: [string, Setup[K]][]): (() => void) => () =>
    menu(app, title, opts.map(([l, v]): MenuItem => [l, () => app.setup({ [k]: v } as Partial<Setup>)]), app.model.id === '991es' ? { cols: 2 } : {});
  const onoff = (k: 'eng' | 'freq' | 'roots' | 'sep', title: string) => choose(k, title, [['On', true], ['Off', false]]);
  const contrast = () => app.push(new ContrastScreen(app));
  if (app.model.id === '991es') {
    return menu(app, '', [
      ['MthIO', () => menu(app, '', [['MathO', () => app.setup({ io: 'math' })], ['LineO', () => app.setup({ io: 'mathDec' })]], { cols: 2 }), true], ['LineIO', () => app.setup({ io: 'line' })],
      ['Deg', () => app.setup({ angle: 'deg' })], ['Rad', () => app.setup({ angle: 'rad' })], ['Gra', () => app.setup({ angle: 'gra' })], ['Fix', () => fix(app), true], ['Sci', () => sci(app), true], ['Norm', () => normM(app), true],
      ['ab/c', () => app.setup({ frac: 'abc' })], ['d/c', () => app.setup({ frac: 'dc' })], ['CMPLX', choose('cplx', '', [['a+bi', 'rect'], ['r∠θ', 'polar']]), true],
      ['STAT', choose('freq', 'Frequency?', [['ON', true], ['OFF', false]]), true], ['Disp', choose('mark', '', [['Dot', 'dot'], ['Comma', 'comma']]), true], ['◀CONT▶', contrast, true],
    ], { cols: 2 });
  }
  const io: MenuItem = ['Input/Output', choose('io', '', [['MathI/MathO', 'math'], ['MathI/DecimalO', 'mathDec'], ['LineI/LineO', 'line'], ['LineI/DecimalO', 'lineDec']]), true];
  const angle: MenuItem = ['Angle Unit', choose('angle', '', [['Degree', 'deg'], ['Radian', 'rad'], ['Gradian', 'gra']]), true];
  const format: MenuItem = ['Number Format', () => menu(app, '', [['Fix', () => fix(app), true], ['Sci', () => sci(app), true], ['Norm', () => normM(app), true]]), true];
  const eng: MenuItem = ['Engineer Symbol', onoff('eng', 'Engineer Symbol?'), true];
  const mark: MenuItem = ['Decimal Mark', choose('mark', '', [['Dot', 'dot'], ['Comma', 'comma']]), true];
  const sep: MenuItem = ['Digit Separator', onoff('sep', 'Digit Separator?'), true];
  const font: MenuItem = ['MultiLine Font', choose('small', '', [['Normal Font', false], ['Small Font', true]]), true];
  const qr: MenuItem = ['QR Code', choose('qr', '', [['Version 3', 3], ['Version 11', 11]]), true];
  menu(app, '', [
    io, angle, format, eng,
    ['Fraction Result', choose('frac', '', [['ab/c', 'abc'], ['d/c', 'dc']]), true], ['Complex', choose('cplx', '', [['a+bi', 'rect'], ['r∠θ', 'polar']]), true],
    ['Statistics', onoff('freq', 'Frequency?'), true],
    ['Spreadsheet', () => menu(app, '', [['Auto Calc', choose('auto', 'Auto Calc?', [['On', true], ['Off', false]]), true], ['Show Cell', choose('show', '', [['Formula', 'formula'], ['Value', 'value']]), true]]), true],
    ['Equation/Func', onoff('roots', 'Complex Roots?'), true], ['Table', choose('table', '', [[`f(${X})`, 'f'], [`f(${X}),g(${X})`, 'fg']]), true], mark, sep,
    font, qr, ['Contrast', contrast, true],
  ]);
}
export class ContrastScreen extends TextScreen {
  constructor(private a: App) {
    super(a, '');
  }
  html() {
    if (this.a.model.id === '100ms') return '<div class="tx">◀CONT▶</div>';
    return this.a.hi ? '<div>Contrast</div><div class="tx ce"><br>Light&nbsp;&nbsp;Dark<br>[◀]&nbsp;&nbsp;&nbsp;[▶]</div>' : '<div class="tx">CONTRAST<br><br>LIGHT&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;DARK<br>[◀]&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;[▶]</div>';
  }
  act(k: string) {
    if (k === 'left' || k === 'right') this.a.setup({ contrast: Math.max(1, Math.min(9, this.a.set.contrast + (k === 'left' ? -1 : 1))) });
    else if (/^(ac|back|menu)$/.test(k)) this.a.closeMenus();
    return true;
  }
}

export function resetMenu(app: App) {
  if (app.model.id === '100ms') {
    // CLR: choose, then = carries it out
    const ask = (what: string, go: () => void) => () => app.push(new TextScreen(app, what, { eq: () => (go(), app.push(new TextScreen(app, what.replace('?', '') + ' clear'))) }));
    const stat = app.mode === 'stat';
    return menu(app, '', [
      stat ? ['Scl', ask('Stat', () => ((app.statRows = []), app.save()))] : ['Mcl', ask('Mem', () => app.reset('memory'))],
      ['Mode', ask('Mode', () => app.reset('setup'))], ['All', ask('Reset', () => app.reset('all'))],
    ]);
  }
  const hi = app.hi;
  const ask = (what: string, go: () => void) => () =>
    app.push(new TextScreen(app, `${what}<br>${hi ? '' : '<br>'}[=]&nbsp; :Yes<br>[AC] :Cancel`, { eq: () => { go(); app.push(new TextScreen(app, `${what.replace(/\?| \w/g, (m) => (m === '?' ? '' : m))}<br>Complete!<br><br>Press [AC] key`)); } }));
  menu(app, hi ? '' : 'Clear?', [
    [isCW(app) ? 'Settings & Data' : hi ? 'Setup Data' : 'Setup', ask('Reset setup?', () => app.reset('setup'))],
    [isCW(app) ? 'Variable Memory' : 'Memory', ask('Clear memory?', () => app.reset('memory'))],
    [hi ? 'Initialize All' : 'All', ask(hi ? 'Initialize all?' : 'Reset All?', () => app.reset('all'))],
  ]);
}

export function startMode(app: App, m: Mode) {
  if (isCW(app)) return cwApps.start(app, m);
  if (m === 'stat') return isEX(app) || app.model.id === '991es' ? statTypes(app) : startStat(app, '1var');
  app.enter(m);
  if (m === 'mat' || m === 'vct') return modeCalc(app, m);
  switch (m) {
    case 'base': return app.root(new BaseScreen(app));
    case 'dist': return distMenu(app);
    case 'sheet': return app.root(new SheetScreen(app));
    case 'table': return tableAsk(app);
    case 'eqn': return eqnMenu(app);
    case 'ineq': return ineqMenu(app);
    case 'ratio': return ratioMenu(app);
    default: return app.root(new CalcScreen(app, m));
  }
}
/** Modes that open on a menu: closing it lands back on ordinary calculation. */
const rootMenu = (app: App, title: string, items: MenuItem[], cols = 1) => {
  app.root(new CalcScreen(app));
  menu(app, title, items, { cols, cancel: () => startMode(app, 'comp') });
};
const modeCalc = (app: App, m: 'mat' | 'vct') => {
  const s = new CalcScreen(app, m);
  if (app.hi) s.intro = m === 'mat' ? 'Matrix' : 'Vector';
  app.root(s);
  defineMenu(app, m === 'mat' ? 'Mat' : 'Vct');
};

// ── Matrix and vector ─────────────────────────────────────────────────────
const letters = (app: App) => (isEX(app) ? 'ABCD' : 'ABC').split('');
export function defineMenu(app: App, kind: 'Mat' | 'Vct') {
  const word = kind === 'Mat' ? 'Matrix' : 'Vector';
  menu(app, app.hi ? `Define ${word}` : `${word}?`, letters(app).map((l): MenuItem => [`${kind}${l}`, () => sizeMenu(app, kind, kind + l), true]), { cols: 2 });
}
function sizeMenu(app: App, kind: 'Mat' | 'Vct', name: string) {
  const make = (r: number, c: number) => {
    // the new size keeps what was there on the ClassWiz's Edit, and starts at zero here
    app.mats[name] = mat(r, c, Array(r * c).fill(ZERO), kind === 'Vct');
    app.save();
    editMat(app, name);
  };
  if (app.hi) {
    if (kind === 'Vct') return app.push(new DigitsScreen(app, `${name}<br>Dimension?`, 1, (c) => make(1, c), [2, 3]));
    return app.push(new DigitsScreen(app, `${name}<br>Number of Rows?`, 1, (r) => app.push(new DigitsScreen(app, `${name}<br>Number of Columns?`, 1, (c) => make(r, c), [1, 4])), [1, 4]));
  }
  if (kind === 'Vct') return menu(app, `${name}(m) m?`, [['3', () => make(1, 3)], ['2', () => make(1, 2)]], { cols: 2 });
  const all = [[3, 3], [3, 2], [3, 1], [2, 3], [2, 2], [2, 1], [1, 3], [1, 2], [1, 1]];
  menu(app, `${name}(m×n) m×n?`, all.map(([r, c]): MenuItem => [`${r}×${c}`, () => make(r, c)]), { cols: 2 });
}
export function editMat(app: App, name: string) {
  const m = app.mats[name], kind = name.startsWith('Mat') ? 'Mat' : 'Vct';
  if (!m) return app.hi ? app.push(new TextScreen(app, errHtml(app, 'Undefined'))) : sizeMenu(app, kind, name);
  if (app.model.id !== '100ms') return matScreen(app, name, m, kind);
  app.push(new GridScreen(app, {
    head: Array(m.c).fill(''), title: `${name}=`, rows: () => m.r, label: () => '',
    get: (r, c) => short(m.a[r * m.c + c], app), value: (r, c) => cx(m.a[r * m.c + c]),
    put: (r, c, v) => ((m.a[r * m.c + c] = real(v)), app.save()),
  }));
}
/** A matrix of the EX in its brackets; a vector stands upright. MatAns and VctAns can be stored and worked on from here. */
function matScreen(app: App, name: string, m: M, kind: 'Mat' | 'Vct') {
  // the ES PLUS writes a vector in one row
  const ans = name.endsWith('Ans'), word = kind === 'Mat' ? 'Matrix' : 'Vector', up = !!m.vec && app.hi, i = (r: number, c: number) => (up ? r : r * m.c + c);
  const calc = () => app.stack[0] as CalcScreen;
  const leave = (clear = false) => {
    app.pop();
    if (ans) calc().reset(clear ? [] : calc().ed.copy());
  };
  const grid = new GridScreen(app, {
    kind: 'mat', head: Array(up ? 1 : m.c).fill(''), title: app.hi ? `${name}=` : name.slice(3), rows: () => (up ? m.c : m.r), next: 'right',
    get: (r, c) => small(app, m.a[i(r, c)].v), full: (r, c) => short(m.a[i(r, c)], app), value: (r, c) => cx(m.a[i(r, c)]),
    put: ans ? undefined : (r, c, v) => ((m.a[i(r, c)] = real(v)), app.save()),
    exit: () => leave(true), done: () => ans && leave(),
    key: (a) => {
      // the menu of the ES PLUS goes back to the sum with what was chosen
      if (!app.hi && /^i:(Mat|Vct|det|Trn|•)/.test(a)) return leave(true), calc().act(a), true;
      if (!ans || !/^(i:(\+|−|×|÷|\^|²|³|⁻¹)|t:pow)$/.test(a)) return false;
      leave(true);
      calc().ed.set([name]);
      calc().act(a);
      return true;
    },
    // STO and the key of a letter copy the matrix
    store: (l) => {
      if (!/^[A-D]$/.test(l)) return;
      app.mats[kind + l] = { ...m, a: [...m.a] };
      app.save();
      leave(true);
      editMat(app, kind + l);
    },
    optn: () => !app.hi ? matOptions(app, kind) : menu(app, '', [[`Define ${word}`, () => (leave(true), defineMenu(app, kind))], [`Edit ${word}`, () => (leave(true), pickMat(app, kind, (n) => editMat(app, n)))], [`${word} Calc`, () => leave(true)], ...common(app)], { pages: [3, 3] }),
  });
  while (app.top instanceof GridScreen) app.pop();
  app.push(grid);
}
const pickMat = (app: App, kind: 'Mat' | 'Vct', go: (n: string) => void) => menu(app, app.hi ? `Edit ${kind === 'Mat' ? 'Matrix' : 'Vector'}` : '', letters(app).map((l): MenuItem => [kind + l, () => go(kind + l)]), { cols: 2 });
export function matOptions(app: App, kind: 'Mat' | 'Vct') {
  const t = (tok: string): MenuItem => [tok, () => app.type(tok)];
  const word = kind === 'Mat' ? 'Matrix' : 'Vector';
  if (!app.hi) {
    return menu(app, '', [
      ['Dim', () => defineMenu(app, kind), true], ['Data', () => pickMat(app, kind, (n) => editMat(app, n)), true], ...letters(app).map((l) => t(kind + l)), t(kind + 'Ans'),
      ...(kind === 'Mat' ? [['det', () => app.type('det(')], ['Trn', () => app.type('Trn(')]] : [['Dot', () => app.type('•')]]) as MenuItem[],
    ], { cols: 2 });
  }
  const names = letters(app).map((l) => t(kind + l));
  const fns: MenuItem[] = kind === 'Mat'
    ? [['Determinant', () => app.type('det(')], ['Transposition', () => app.type('Trn(')], ['Identity', () => app.type('Identity(')], ...(isCW(app) ? ([['Row Echelon', () => app.type('Ref(')], ['Red Row Echelon', () => app.type('Rref(')]] as MenuItem[]) : [])]
    : [['Dot Product', () => app.type('•')], ['Angle', () => app.type('Angle(')], ['Unit Vector', () => app.type('UnitV(')]];
  menu(app, '', [[`Define ${word}`, () => defineMenu(app, kind), true], [`Edit ${word}`, () => pickMat(app, kind, (n) => editMat(app, n)), true], ...names, t(kind + 'Ans'), ...fns], { pages: [6, 1 + fns.length].flatMap((n, i) => (i && n > 4 ? [4, n - 4] : [n])) });
}

// ── Options (OPTN / TOOLS) and catalog ────────────────────────────────────
const typeItems = (app: App, list: [string, string][]): MenuItem[] => list.map(([l, t]) => [l, () => app.type(t)]);
export const hypMenu = (app: App) => menu(app, '', typeItems(app, ['sinh', 'cosh', 'tanh', 'sinh⁻¹', 'cosh⁻¹', 'tanh⁻¹'].map((f) => [tokenHtml(f), f + '('])), { cols: 2 });
export const drgMenu = (app: App) => menu(app, app.hi ? 'Angle Unit' : '', typeItems(app, app.model.id === '100ms' ? [['D', 'ᵒ'], ['R', 'ʳ'], ['G', 'ᵍ']] : [['°', 'ᵒ'], ['<sup>r</sup>', 'ʳ'], ['<sup>g</sup>', 'ᵍ']]), { cols: 2 });
const engMenu = (app: App) => menu(app, '', typeItems(app, [['m', 'u:m'], ['μ', 'u:μ'], ['n', 'u:n'], ['p', 'u:p'], ['f', 'u:f'], ['k', 'u:k'], ['M', 'u:M'], ['G', 'u:G'], ['T', 'u:T'], ['P', 'u:P'], ['E', 'u:E']]), app.hi ? { cols: 4, tiny: true } : { cols: 2 });
export const baseOptions = (app: App) => {
  const m = app.model.id;
  if (m === '100ms') return menu(app, '', typeItems(app, [['And', 'and'], ['Or', 'or'], ['Xnor', 'xnor'], ['Xor', 'xor'], ['Not', 'Not '], ['Neg', 'Neg '], ['d', 'b:d'], ['h', 'b:h'], ['b', 'b:b'], ['o', 'b:o']]), { pages: [3, 3, 4], turn: true });
  const ops: [string, string][] = m === '991es' ? [['and', 'and'], ['or', 'or'], ['xor', 'xor'], ['xnor', 'xnor'], ['Not', 'Not('], ['Neg', 'Neg(']] : [['Neg', 'Neg('], ['Not', 'Not('], ['and', 'and'], ['or', 'or'], ['xor', 'xor'], ['xnor', 'xnor']];
  menu(app, '', typeItems(app, [...ops, ['d', 'b:d'], ['h', 'b:h'], ['b', 'b:b'], ['o', 'b:o']]), m === '991es' ? { cols: 2, pages: [6, 4] } : { cols: 2, pages: [6, 4] });
};
/** What every OPTN menu of the EX ends with. */
const common = (app: App): MenuItem[] => [['Hyperbolic Func', () => hypMenu(app), true], ['Angle Unit', () => drgMenu(app), true], ['Engineer Symbol', () => engMenu(app), true]];
export function cplxOptions(app: App) {
  const polar = '▸<i class="v">r</i>∠<i class="v">θ</i>', rect = '▸<i class="v">a</i>+<i class="v">bi</i>';
  if (app.model.id === '991es') return menu(app, '', typeItems(app, [['arg', 'Arg('], ['Conjg', 'Conjg('], [polar, '▸r∠θ'], [rect, '▸a+bi']]), { cols: 2 });
  menu(app, '', [
    ...typeItems(app, [['Argument', 'Arg('], ['Conjugate', 'Conjg('], ['Real Part', 'ReP('], ['Imaginary Part', 'ImP('], [polar, '▸r∠θ'], [rect, '▸a+bi']]),
    ...(isCW(app) ? typeItems(app, [['∠', '∠'], ['<i class="v">i</i>', 'i']]) : common(app)),
  ], { pages: isCW(app) ? undefined : [4, 2, 3] });
}
export function optn(app: App) {
  if (isCW(app)) return cwApps.tools(app);
  switch (app.mode) {
    case 'cmplx': return cplxOptions(app);
    case 'base': return baseOptions(app);
    case 'mat': return matOptions(app, 'Mat');
    case 'vct': return matOptions(app, 'Vct');
    case 'stat': return statOptions(app);
    // a mode built on one screen: OPTN chooses its type again
    case 'eqn': case 'ineq': case 'ratio': case 'dist': {
      const again = (): void => startMode(app, app.mode);
      if (!app.hi) return again();
      return menu(app, '', app.mode === 'eqn' ? [['Simul Equation', () => simulSize(app), true], ['Polynomial', () => polySize(app), true], ...common(app)] : [[app.mode === 'ineq' ? 'Polynomial' : 'Select Type', again], ...common(app)], { pages: app.mode === 'eqn' ? [2, 3] : [1, 3] });
    }
    default:
      menu(app, '', [
        ...(isCW(app) ? ([['Solver', () => app.exec('solve')], ['Set Variables', () => app.exec('calc')], ['Undo', () => app.exec('undo')]] as MenuItem[]) : []),
        ...common(app),
      ]);
  }
}
export function catalog(app: App) {
  return cwApps.catalog(app);
}
export function constMenu(app: App) {
  if (!isEX(app)) return app.push(new DigitsScreen(app, 'CONSTANT<br>Number 01~40?', 2, (n) => (n >= 1 && n <= 40 ? app.type('k:' + CONSTS[n - 1].id) : app.push(new TextScreen(app, errHtml(app, 'Argument'))))));
  menu(app, '', CONST_GROUPS.map(([name, ids]): MenuItem => [name, () => menu(app, '', ids.map((id): MenuItem => [CONSTS.find((c) => c.id === id)!.html, () => app.type('k:' + id)]), { cols: 3, tiny: true }), true]));
}
export function convMenu(app: App) {
  if (!isEX(app)) return app.push(new DigitsScreen(app, 'CONVERSION<br>Number 01~40?', 2, (n) => (n >= 1 && n <= 40 ? app.type('cv:' + (n - 1)) : app.push(new TextScreen(app, errHtml(app, 'Argument'))))));
  menu(app, '', ['Length', 'Area', 'Volume', 'Mass', 'Velocity', 'Pressure', 'Energy', 'Power', 'Temperature'].map((name): MenuItem => [name, () => menu(app, '', CONVS.flatMap((c, i): MenuItem[] => (c.group === name ? [[`${c.from}▸${c.to}`, () => app.type('cv:' + i)]] : [])), { cols: 2, tiny: true }), true]));
}
export function formatMenu(app: App) {
  return cwApps.formats(app);
}
export function funcMenu(app: App) {
  return cwApps.functions(app);
}
export function recallMenu(app: App) {
  if (isCW(app)) return cwApps.variables(app);
  const names = isCW(app) ? ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'Z'] : ['A', 'B', 'C', 'D', 'E', 'F', 'M', 'X', 'Y'];
  const val = (n: string) => `${tokenHtml(n)}=${app.vars[n] ? fmtNum(app.vars[n].re.v, app.set) : '0'}`;
  const edit = (n: string) => app.push(new AskScreen(app, { one: true, fields: [{ label: `${tokenHtml(n)} =`, init: app.vars[n] ?? cx(ZERO) }], done: ([v]) => ((app.vars[n] = v as C), app.save(), app.pop()) }));
  if (isCW(app)) return menu(app, '', names.map((n): MenuItem => [val(n), () => menu(app, '', [['Recall', () => app.type(n)], ['Store', () => app.store(n)], ['Edit', () => edit(n)]]), true]), { cols: 2 });
  app.push(new RecallScreen(app, names.map((n) => [n, val(n)])));
}
/** RECALL on the EX: every variable at once; press the variable's key to use it. */
class RecallScreen extends TextScreen {
  constructor(private a: App, private list: [string, string][]) {
    super(a, '');
  }
  html() {
    return `<div class="pm tiny rc" style="--c:2">${this.list.map(([n, h]) => `<span data-i="${n}">${h}</span>`).join('')}</div>`;
  }
  act(a: string, key?: { aAct?: string }) {
    const n = a.startsWith('tap:') ? a.slice(4) : key?.aAct?.slice(2);
    if (n && this.list.some(([x]) => x === n)) this.a.type(n);
    else if (a === 'ac' || a === 'eq') this.a.pop();
    return true;
  }
}

// ── Equations ─────────────────────────────────────────────────────────────
type Num2 = R[][];
/** A number as the small cells of the ClassWiz hold it. */
const small = (app: App, v: number, room = 6) => tight(fmtNum(v, { ...app.set, eng: false, ...(app.model.id === '991es' ? { fmt: { t: 'norm', n: 1 } as const } : {}) }), v, room);
interface CellOpts { kind?: 'ratio'; title?: string; after?: (r: number, c: number) => string; ask?: (r: number, c: number) => string; init?: R }
/** The coefficient editor. The 100MS asks for them one at a time instead. */
const cells = (app: App, a: Num2, head: string[], done: () => void, back: () => void, o: CellOpts = {}) => {
  if (app.model.id === '100ms') {
    const at = a.flatMap((r, i) => r.map((_, j) => [i, j]));
    return app.root(new AskScreen(app, {
      fields: at.map(([i, j]) => ({ label: (o.ask?.(i, j) ?? head[j]) + '?', init: cx(a[i][j]) })), cancel: back,
      done: (v) => { at.forEach(([i, j], k) => (a[i][j] = real(v[k] as C))); done(); },
    }));
  }
  app.root(new GridScreen(app, {
    kind: o.kind ?? 'eq', head, title: app.hi ? o.title : '', after: o.after, rows: () => a.length,
    get: (r, c) => small(app, a[r][c].v, app.hi && o.kind !== 'ratio' ? 8 : 6), full: (r, c) => short(a[r][c], app), value: (r, c) => cx(a[r][c]),
    put: (r, c, v) => (a[r][c] = real(v)), done, exit: back, clear: () => a.forEach((r) => r.fill(o.init ?? ZERO)),
  }));
};
const guard = (app: App, f: () => void) => () => {
  try {
    f();
  } catch (e) {
    if (!(e instanceof CalcError)) throw e;
    app.push(new TextScreen(app, errHtml(app, e.kind)));
  }
};
const blank = (r: number, c: number, v = ZERO): Num2 => Array.from({ length: r }, () => Array(c).fill(v));
/** ax²+bx+c, in the display's own letters */
const polyText = (n: number) => Array.from({ length: n + 1 }, (_, i) => 'abcde'[i] + ['', 'x', 'x²', 'x³', 'x⁴'][n - i]).join('+').replace(/x([²³⁴])/g, (_, d) => `x<sup>${'²³⁴'.indexOf(d) + 2}</sup>`);
const polyAfter = (n: number, end = '') => (_: number, c: number) => (c === n ? end : `x${n - c > 1 ? `<sup>${n - c}</sup>` : ''}`);
const simulSize = (app: App) => app.push(new DigitsScreen(app, 'Simul Equation<br>Number of<br>Unknowns?', 1, (n) => simul(app, n)(), [2, 4]));
const polySize = (app: App) => app.push(new DigitsScreen(app, 'Polynomial<br>Degree?', 1, (n) => degree(app, n)(), [2, 4]));

const simul = (app: App, n: number) => () => {
    const old = !app.hi, again = () => startMode(app, 'eqn');
    const a = blank(n, n + 1), names = ['x', 'y', 'z', 't'].slice(0, n);
    cells(app, a, old ? 'abcd'.slice(0, n + 1).split('') : [...names, '='], guard(app, () => {
      const s = solveLinear(a);
      if (typeof s === 'string' && app.hi) return app.push(new PagesScreen(app, [{ label: '', html: s === 'none' ? 'No Solution' : 'Infinite Solution' }]));
      if (typeof s === 'string') return app.push(new TextScreen(app, app.model.id === '100ms' ? errHtml(app, 'Math') : s === 'none' ? 'No Solution' : 'Infinite Solution'));
      app.push(new PagesScreen(app, s.map((r, i) => ({ label: (app.model.id === '991es' ? names[i].toUpperCase() : names[i]) + '=', v: cx(r) }))));
    }), again, { after: (_, c) => (c === n ? '' : names[c] + (c === n - 1 ? '=' : '')), ask: (i, j) => `${'abcd'[j]}<sub>${i + 1}</sub>` });
};
const degree = (app: App, n: number) => () => {
    const old = !app.hi, again = () => startMode(app, 'eqn');
    const a = blank(1, n + 1), head = app.hi ? `${polyText(n)}=0` : '';
    cells(app, a, 'abcde'.slice(0, n + 1).split(''), guard(app, () => {
      if (!a[0][0].v) throw new CalcError('Math');
      const all = solvePoly(a[0]), roots = app.set.roots || old ? all : all.filter((z) => z.im.v === 0);
      if (!roots.length) return app.push(new PagesScreen(app, [{ label: '', html: 'No Real Roots' }], { head }));
      const xx = app.model.id === '991es' ? 'X' : 'x';
      const pages: { label: string; v: C }[] = roots.map((v, i) => ({ label: `${xx}${roots.length > 1 ? `<sub>${i + 1}</sub>` : ''}=`, v }));
      if (app.hi && (n === 2 || (n === 3 && isCW(app)))) for (const t of turning(a[0])) {
        const w = `${n === 2 ? '' : 'Local '}${t.min ? 'Min' : 'Max'} of y<br>`;
        pages.push({ label: `${w}x=`, v: cx(t.x) }, { label: `${w}y=`, v: cx(t.y) });
      }
      app.push(new PagesScreen(app, pages, { head }));
    }), again, { title: polyText(n), after: polyAfter(n) });
};
function eqnMenu(app: App) {
  if (app.hi) {
    return rootMenu(app, '', [
      ['Simul Equation', () => simulSize(app), true],
      ['Polynomial', () => polySize(app), true],
    ]);
  }
  if (app.model.id === '991es')
    return rootMenu(app, '', [['a<sub>n</sub>X+b<sub>n</sub>Y=c<sub>n</sub>', simul(app, 2)], ['a<sub>n</sub>X+b<sub>n</sub>Y+c<sub>n</sub>Z=d<sub>n</sub>', simul(app, 3)], ['aX<sup>2</sup>+bX+c=0', degree(app, 2)], ['aX<sup>3</sup>+bX<sup>2</sup>+cX+d=0', degree(app, 3)]]);
  // 100MS: "Unknowns? 2 3", and ▶ goes on to "Degree? 2 3"
  app.root(new CalcScreen(app));
  app.push(new KindScreen(app, { Unknowns: (n) => simul(app, n), Degree: (n) => degree(app, n) }));
}
class KindScreen extends TextScreen {
  private k: 'Unknowns' | 'Degree' = 'Unknowns';
  constructor(private a: App, private go: Record<'Unknowns' | 'Degree', (n: number) => () => void>) {
    super(a, '');
  }
  html() {
    return `<div class="ex">${this.k}?</div><div class="fn"><b style="--p:0">2</b><b style="--p:4">3</b></div>`;
  }
  get ind() {
    return this.k === 'Unknowns' ? '→' : '←';
  }
  act(k: string) {
    if (k === 'left' || k === 'right') this.k = this.k === 'Unknowns' ? 'Degree' : 'Unknowns';
    else if (k === 'i:2' || k === 'i:3') this.a.closeMenus(), this.go[this.k](+k[2])();
    else if (k === 'ac') startMode(this.a, 'comp');
    return true;
  }
}
function ineqMenu(app: App) {
  const ops: Ineq[] = ['>', '<', '≥', '≤'], lt = (s: string) => s.replace('<', '&lt;');
  app.root(new CalcScreen(app));
  const size = new DigitsScreen(app, 'Polynomial<br>Degree?', 1, (n) =>
    menu(app, '', ops.map((op): MenuItem => [`${polyText(n)}${lt(op)}0`, () => {
      const a = blank(1, n + 1), head = `${polyText(n)}${lt(op)}0`;
      cells(app, a, 'abcde'.slice(0, n + 1).split(''), guard(app, () => {
        if (!a[0][0].v) throw new CalcError('Math');
        const vals: R[] = [], out = solveIneq(a[0], op, (r) => (vals.push(r), fmtR(r, app.set))), it = (s: string) => s.replace(/, /g, ',').replace(/x(?![^<]*>)/g, X);
        if (out.length === 1 && /All|No /.test(out[0])) return app.push(new PagesScreen(app, [{ label: '', html: out[0] }]));
        let i = 0;
        const shape = solveIneq(a[0], op, () => 'abcdefgh'[i++]).join(',');
        if (app.set.io === 'math') return app.push(new PagesScreen(app, [{ label: it(shape), html: it(out.join(',')) }]));
        app.push(new PagesScreen(app, [{ label: '', html: '', all: at(3, 10, it(shape), 's') + vals.map((r, k) => at(3, 20 + 10 * k, `${'abcdefgh'[k]}=`, 's') + end(194, 20 + 10 * k, fmtR(r, app.set, 'dec'), 's')).join('') }]));
      }), () => startMode(app, 'ineq'), { title: head, after: polyAfter(n, `${lt(op)}0`) });
    }]), { cancel: () => startMode(app, 'comp') }), [2, 4], () => startMode(app, 'comp'));
  app.push(size);
}
function ratioMenu(app: App) {
  const go = (kind: 1 | 2) => () => {
    const a = blank(1, 3, rat(1));
    cells(app, a, kind === 1 ? ['A', 'B', 'D'] : ['A', 'B', 'C'], guard(app, () => {
      const [p, q, r] = a[0];
      if (!p.v || !q.v || !r.v) throw new CalcError('Math');
      app.push(new PagesScreen(app, [{ label: 'X=', v: cx(kind === 1 ? div(mul(p, r), q) : div(mul(q, r), p)) }]));
    }), () => startMode(app, 'ratio'), { kind: 'ratio', init: rat(1) });
  };
  rootMenu(app, '', [['A:B=X:D', go(1)], ['A:B=C:X', go(2)]]);
}

// ── Table ─────────────────────────────────────────────────────────────────
function tableAsk(app: App) {
  const two = app.set.table === 'fg' && isEX(app);
  app.root(new CalcScreen(app));
  const es = app.model.id === '991es', vx = es ? 'X' : X;
  const fx = (n: 'f' | 'g'): Field => ({ label: `${n}(${vx})=`, expr: true, row: app.fn[n] ?? [] });
  const [s, e, st] = app.range;
  const askRange = () =>
    app.root(new AskScreen(app, {
      head: 'Table Range',
      fields: es ? [{ label: 'Start?', init: cx(s) }, { label: 'End?', init: cx(e) }, { label: 'Step?', init: cx(st) }] : [{ label: '&nbsp;Start:', init: cx(s) }, { label: '&nbsp;End&nbsp;&nbsp;:', init: cx(e) }, { label: '&nbsp;Step&nbsp;:', init: cx(st) }],
      cancel: () => tableAsk(app),
      done: guardVals(app, (v) => {
        const [a, b, h] = v.map((z) => real(z as C));
        app.range = [a, b, h];
        const n = Math.floor((b.v - a.v) / h.v + 1e-9) + 1;
        if (!h.v || n < 1 || n > (es ? 30 : two ? 30 : 45)) throw new CalcError(es ? 'Insufficient MEM' : 'Range');
        app.save();
        const env = app.env(), nodes: (Node | null)[] = (['f', 'g'] as const).map((k) => (app.fn[k] && (k === 'f' || two) ? parse(app.fn[k]!)[0] : null));
        const xs: R[] = [a];
        for (let i = 1; i < n; i++) xs.push(add(a, mul(h, num(i))));
        const val = (node: Node, x: R): R | null => {
          try {
            return real(run(node, { ...env, vars: { ...env.vars, X: cx(x) } }) as C);
          } catch (err) {
            if (err instanceof CalcError) return null;
            throw err;
          }
        };
        const cols = nodes.filter(Boolean) as Node[];
        const data = xs.map((x) => [x, ...cols.map((k) => val(k, x))]);
        app.root(new GridScreen(app, {
          head: es ? ['X', 'F(X)'] : [vx, ...(nodes[0] ? [`f(${vx})`] : []), ...(nodes[1] ? [`g(${vx})`] : [])], rows: () => n, value: (r, c) => (data[r][c] ? cx(data[r][c]!) : undefined),
          // + and − step on from the row above
          key: (a, r, c) => {
            if (!app.hi || c || !r || !/^i:[+−]$/.test(a) || !data[r - 1][0]) return false;
            const x = add(data[r - 1][0]!, a === 'i:+' ? h : neg(h));
            data[r] = [x, ...cols.map((k) => val(k, x))];
            return true;
          },
          kind: 'table', get: (r, c) => (data[r][c] ? small(app, data[r][c]!.v) : 'ERROR'), full: (r, c) => (data[r][c] ? fmtR(data[r][c]!, flat(app)) : 'ERROR'),
          put: (r, c, v) => {
            if (c) return;
            if (es) return;
            const x = real(v);
            data[r] = [x, ...cols.map((k) => val(k, x))];
          },
          exit: () => tableAsk(app),
        }));
      }),
    }));
  const askG = () =>
    app.root(new AskScreen(app, { fields: [fx('g')], cancel: () => tableAsk(app), done: ([g]) => { app.fn.g = (g as Row).length ? (g as Row) : undefined; app.fn.f || app.fn.g ? askRange() : tableAsk(app); } }));
  app.root(new AskScreen(app, {
    fields: [fx('f')], cancel: () => startMode(app, 'comp'),
    done: ([f]) => { app.fn.f = (f as Row).length ? (f as Row) : undefined; two ? askG() : app.fn.f && askRange(); },
  }));
}
const guardVals = (app: App, f: (v: unknown[]) => void) => (v: unknown[]) => guard(app, () => f(v))();

// ── Distribution ──────────────────────────────────────────────────────────
function distMenu(app: App) {
  type P = [label: string, init: number];
  const pad = (s: string, n = 5) => (n === 5 ? '&nbsp;' : '') + s + '&nbsp;'.repeat(Math.max(0, n - 1 - (s.length > 9 ? 1 : s.length))) + ':';
  const σ: P = [pad('σ'), 1], μ: P = [pad('μ'), 0], x: P = [pad('x'), 0], N: P = [pad('N'), 1], p: P = [pad('p'), 0.5], λ: P = [pad('λ'), 1];
  const back = () => startMode(app, 'dist');
  const ask = (name: string, ps: P[], f: (...v: number[]) => number, res: string, before: number[] | null, list?: { x: number; p?: number | null }[]) =>
    app.root(new AskScreen(app, {
      head: name, fields: ps.map(([label, v], i) => ({ label, init: cx(num(before?.[i] ?? v)) })), cancel: back, optn: back,
      done: guardVals(app, (v) => {
        const n = v.map((z) => real(z as C).v);
        if (list) {
          for (const r of list) {
            try {
              r.p = f(r.x, ...n);
            } catch (e) {
              if (!(e instanceof CalcError)) throw e;
              r.p = null;
            }
          }
          return listScreen(name, ps, f, list, n);
        }
        const r = cx(num(Number(f(...n).toPrecision(10))));
        app.remember(r);
        app.push(new PagesScreen(app, [{ label: res, v: r }], { head: '' }));
      }),
    }));
  const listScreen = (name: string, ps: P[], f: (...v: number[]) => number, rows: { x: number; p?: number | null }[] = [], last: number[] | null = null) =>
    app.root(new GridScreen(app, {
      kind: 'table', head: ['x', 'P'], side: at(107, 10, name.slice(0, -3)) + at(107, 26, name.slice(-2)), rows: () => rows.length, max: 45, next: 'down',
      get: (r, c) => (c === 0 ? small(app, rows[r].x) : rows[r].p === undefined ? '' : rows[r].p === null ? 'ERROR' : small(app, rows[r].p!)),
      full: (r, c) => (c === 0 ? fmtNum(rows[r].x, app.set) : rows[r].p == null ? '' : fmtNum(Number(rows[r].p!.toPrecision(10)), app.set)),
      value: (r, c) => (r < rows.length ? (c === 0 ? cx(num(rows[r].x)) : rows[r].p != null ? cx(num(rows[r].p!)) : undefined) : undefined),
      put: (r, c, v) => {
        if (c) return;
        if (r >= rows.length) rows.push({ x: 0 });
        rows[r].x = real(v).v;
        rows.forEach((q) => delete q.p);
      },
      del: (r) => rows.splice(r, 1), done: () => rows.length && ask(name, ps, f, '', last, rows), exit: back,
      optn: () => menu(app, '', [['Select Type', back], ['Editor', () => menu(app, '', [['Insert Row', () => rows.splice((app.stack[0] as GridScreen).r, 0, { x: 0 })], ['Delete All', () => rows.splice(0)]]), true], ...common(app)], { pages: [2, 3] }),
    }));
  const one = (name: string, ps: P[], f: (...v: number[]) => number, res = 'p='): MenuItem => [name, () => ask(name, ps, f, res, null)];
  const many = (name: string, ps: P[], f: (...v: number[]) => number): MenuItem => [name, () =>
    menu(app, '', [['List', () => listScreen(name, ps.slice(1), f)], ['Variable', () => ask(name, ps, f, 'P=', null)]], { cancel: back }), true];
  rootMenu(app, '', [
    one('Normal PD', [x, σ, μ], normPd), one('Normal CD', [['Lower:', 0], ['Upper:', 0], ['σ&nbsp;&nbsp;&nbsp;&nbsp;:', 1], ['μ&nbsp;&nbsp;&nbsp;&nbsp;:', 0]], normCd, 'P='), one('Inverse Normal', [['Area&nbsp;:', 0.5], ['σ&nbsp;&nbsp;&nbsp;&nbsp;:', 1], ['μ&nbsp;&nbsp;&nbsp;&nbsp;:', 0]], invNorm, 'xInv='),
    many('Binomial PD', [x, N, p], binomPd), many('Binomial CD', [x, N, p], (k, n, q) => cumulative((i) => binomPd(i, n, q), Math.min(k, n))),
    many('Poisson PD', [x, λ], poisPd), many('Poisson CD', [x, λ], (k, l) => cumulative((i) => poisPd(i, l), k)),
  ]);
}

// ── Statistics ────────────────────────────────────────────────────────────
const REGS: [kind: Reg, text: string, es: string][] = [
  ['1var', '1-Variable', '1-VAR'], ['lin', 'y=a+bx', 'A+BX'], ['quad', 'y=a+bx+cx<sup>2</sup>', '_+CX<sup>2</sup>'], ['log', 'y=a+b·ln(x)', 'ln X'],
  ['exp', 'y=a·e^(bx)', 'e^X'], ['abexp', 'y=a·b^x', 'A·B^X'], ['pow', 'y=a·x^b', 'A·X^B'], ['inv', 'y=a+b/x', '1/X'],
];
function statTypes(app: App) {
  menu(app, '', REGS.map(([k, l, s]): MenuItem => [app.hi ? l : s, () => startStat(app, k)]), { cols: app.hi ? 1 : 2 });
}
function regMenuMs(app: App) {
  menu(app, '', (['lin', 'log', 'exp', 'pow', 'inv', 'quad'] as Reg[]).map((k, i): MenuItem => [['Lin', 'Log', 'Exp', 'Pwr', 'Inv', 'Quad'][i], () => startStat(app, k)]), { pages: [3, 3], turn: true });
}
export function startStat(app: App, kind: Reg) {
  const paired = kind !== '1var';
  if (paired !== (app.statKind !== '1var')) app.statRows = [];
  app.enter('stat');
  app.statKind = kind;
  const s = new CalcScreen(app, 'stat');
  if (app.hi) s.intro = `Statistics<br>${REGS.find((r) => r[0] === kind)![1]}`;
  app.root(s);
  if (app.model.id !== '100ms') statEditor(app);
}
export function statEditor(app: App) {
  const paired = app.statKind !== '1var', keys: (keyof StatRow)[] = ['x', ...(paired ? (['y'] as const) : []), ...(app.set.freq ? (['f'] as const) : [])];
  const rows = app.statRows, es = !app.hi, max = (es ? [80, 40, 26] : [160, 80, 53])[keys.length - 1];
  const editor = (g: GridScreen) => menu(app, '', [[es ? 'Ins' : 'Insert Row', () => rows.length < max && (rows.splice(g.r, 0, { x: 0, y: 0, f: 1 }), app.save())], [es ? 'Del-A' : 'Delete All', () => (rows.splice(0), (g.r = g.c = 0), app.save())]], { cols: es ? 2 : 1 });
  const grid: GridScreen = new GridScreen(app, {
    head: keys.map((k) => (es ? { x: 'X', y: 'Y', f: 'FREQ' } : { x: 'x', y: 'y', f: 'Freq' })[k]), kind: 'table', rows: () => rows.length, max, next: 'down',
    get: (r, c) => small(app, rows[r][keys[c]]), full: (r, c) => fmtNum(rows[r][keys[c]], app.set), value: (r, c) => (rows[r] ? cx(num(rows[r][keys[c]])) : undefined),
    put: (r, c, v) => {
      if (r >= rows.length) rows.push({ x: 0, y: 0, f: 1 });
      rows[r][keys[c]] = real(v).v;
      app.save();
    },
    del: (r) => (rows.splice(r, 1), app.save()), clear: () => app.pop(),
    optn: () =>
      es ? menu(app, '', [['Type', () => statTypes(app), true], ['Data', () => {}], ['Edit', () => editor(grid), true]], { cols: 2 })
        : menu(app, '', [
            ['Select Type', () => statTypes(app), true], ['Editor', () => editor(grid), true], [paired ? '2-Variable Calc' : '1-Variable Calc', () => (app.pop(), statResults(app, false))],
            ...(paired ? [['Regression Calc', () => (app.pop(), statResults(app, true))] as MenuItem] : []), ['Statistics Calc', () => app.pop()], ...common(app),
          ], { pages: paired ? [4, 1, 3] : [4, 3] }),
  });
  app.push(grid);
}
/** Fresh statistics of the data in the table. */
export function statEnv(app: App): Env['stat'] {
  let o: Record<string, number> | null = null;
  return (name, arg) => {
    if (!app.statRows.length) throw new CalcError('Math');
    o ??= statistics(app.statKind, app.statRows);
    if (name === '▸t') return (arg! - o['x̄']) / o['σx'];
    if (['x̂', 'ŷ', 'x̂1', 'x̂2'].includes(name)) return estimate(app.statKind, o, name as 'x̂', arg!);
    if (o[name] === undefined) throw new CalcError('Math');
    return o[name];
  };
}
const label = (n: string) => look.caps && !look.ms && /^m(in|ax)/.test(n) ? n.replace(/\((.)\)/, (_, x) => x.toUpperCase()) : look.caps ? tokenHtml('s:' + n) : /^(min|max)/.test(n) ? n : STAT_HTML[n] ?? n.replace('x', X).replace('y', Y);
function statResults(app: App, reg: boolean) {
  guard(app, () => {
    if (!app.statRows.length) throw new CalcError('Math');
    const o = statistics(app.statKind, app.statRows);
    const one = ['x̄', 'Σx', 'Σx²', 'σ²x', 'σx', 's²x', 'sx', 'n'];
    const names = reg ? ['a', 'b', 'c', 'r'] : app.statKind === '1var' ? [...one, 'min(x)', 'Q₁', 'Med', 'Q₃', 'max(x)']
      : [...one, 'ȳ', 'Σy', 'Σy²', 'σ²y', 'σy', 's²y', 'sy', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴', 'min(x)', 'max(x)', 'min(y)', 'max(y)'];
    app.push(new ListScreen(app, names.filter((k) => o[k] !== undefined && !(k === 'r' && app.statKind === 'quad')).map((k) => [label(k), Number.isFinite(o[k]) ? fmtNum(o[k], app.set) : 'ERROR'])));
  })();
}
const statItems = (app: App, l: string[]): MenuItem[] => l.map((n) => [label(n), () => app.type('s:' + n)]);
export function statOptions(app: App) {
  const paired = app.statKind !== '1var', hi = app.hi, quad = app.statKind === 'quad';
  const list = (l: string[]): (() => void) => () => menu(app, '', statItems(app, l), { cols: 2 });
  const distr = () => menu(app, '', typeItems(app, [['P(', 'P('], ['Q(', 'Q('], ['R(', 'R('], ['▸t', 's:▸t']]), { cols: 2 });
  const regr = list(quad ? ['a', 'b', 'c', 'x̂1', 'x̂2', 'ŷ'] : ['a', 'b', 'r', 'x̂', 'ŷ']);
  if (!hi) {
    const mm = list(paired ? ['min(x)', 'max(x)', 'min(y)', 'max(y)'] : ['min(x)', 'max(x)']);
    return menu(app, '', [
      ['Type', () => statTypes(app), true], ['Data', () => statEditor(app)],
      ['Sum', list(paired ? ['Σx²', 'Σx', 'Σy²', 'Σy', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴'] : ['Σx²', 'Σx']), true], ['Var', list(['n', 'x̄', 'σx', 'sx', ...(paired ? ['ȳ', 'σy', 'sy'] : [])]), true],
      paired ? ['Reg', regr, true] : ['Distr', distr, true], ['MinMax', mm, true],
    ], { cols: 2 });
  }
  const vars = ['x̄', 'σ²x', 'σx', 's²x', 'sx', 'n'];
  menu(app, '', [
    ['Select Type', () => statTypes(app), true], [paired ? '2-Variable Calc' : '1-Variable Calc', () => statResults(app, false)],
    ...(paired ? [['Regression Calc', () => statResults(app, true)] as MenuItem] : []), ['Data', () => statEditor(app)],
    ['Summation', list(['Σx', 'Σx²', ...(paired ? ['Σy', 'Σy²', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴'] : [])]), true],
    ['Variable', list(paired ? ['x̄', 'σ²x', 'σx', 's²x', 'sx', 'n', 'ȳ', 'σ²y', 'σy', 's²y', 'sy'] : vars), true],
    ['Min/Max', list(paired ? ['min(x)', 'max(x)', 'min(y)', 'max(y)'] : ['min(x)', 'Q₁', 'Med', 'Q₃', 'max(x)']), true],
    [paired ? 'Regression' : 'Norm Dist', paired ? regr : distr, true],
    ...common(app),
  ], { pages: paired ? [4, 4, 3] : [3, 4, 3] });
}
/** The 100MS types data on the calculation line and adds it with DT. */
export function statData(app: App, scr: CalcScreen) {
  const parts: Row[] = [[]];
  let freqAt = -1;
  for (const t of scr.ed.row) {
    if (t === ',' || t === ';') parts.push([]), t === ';' && (freqAt = parts.length - 1);
    else parts[parts.length - 1].push(t);
  }
  try {
    const v = parts.map((r) => real(evaluate(r, app.env()) as C).v);
    const f = freqAt > 0 ? v[freqAt] : 1, paired = app.statKind !== '1var';
    if (paired && v.length < 2) throw new CalcError('Syntax');
    app.statRows.push({ x: v[0], y: paired ? v[1] : 0, f });
    app.save();
    app.lastData = { x: v[0], y: paired ? v[1] : 0, f };
    scr.reset();
    scr.note = 'n=';
    scr.res = cx(num(app.statRows.reduce((s, r) => s + r.f, 0)));
  } catch (e) {
    scr.fail(e);
  }
}
/** SHIFT with a digit on the 100MS: statistics, or the engineering letters while they are on. */
export function msShift(app: App, n: number) {
  const paired = app.statKind !== '1var', quad = app.statKind === 'quad';
  if (app.mode === 'stat' && n < 4) {
    if (n === 1) return menu(app, '', statItems(app, ['Σx²', 'Σx', 'n', ...(paired ? ['Σy²', 'Σy', 'Σxy', ...(quad ? ['Σx³', 'Σx²y', 'Σx⁴'] : [])] : [])]), { pages: paired ? (quad ? [3, 3, 3] : [3, 3]) : [3], turn: paired });
    if (n === 2) return menu(app, '', statItems(app, ['x̄', 'σx', 'sx', ...(paired ? ['ȳ', 'σy', 'sy', 'a', 'b', ...(quad ? ['c', 'x̂1', 'x̂2', 'ŷ'] : ['r', 'x̂', 'ŷ'])] : [])]), { pages: paired ? [3, 3, 3, quad ? 3 : 2] : [3], turn: paired });
    if (!paired) return menu(app, '', typeItems(app, [['P(', 'P('], ['Q(', 'Q('], ['R(', 'R('], ['▸t', 's:▸t']]), { pages: [4] });
    return;
  }
  if (app.set.eng) app.type('u:' + 'fpnμmkMGT'[n - 1]);
}
/** ▲ and ▼ in SD and REG walk through the data that was typed in. */
export class MsData extends TextScreen {
  over = false;
  bare = false;
  private typed: Row = [];
  constructor(private a: App, private i = 0) {
    super(a, '');
  }
  private get list(): [number, keyof StatRow][] {
    const k: (keyof StatRow)[] = this.a.statKind === '1var' ? ['x', 'f'] : ['x', 'y', 'f'];
    return this.a.statRows.flatMap((_, r) => k.map((c): [number, keyof StatRow] => [r, c]));
  }
  get ind() {
    return `${this.i < this.list.length - 1 ? '▼' : ''}${this.i ? '▲' : ''}`;
  }
  html() {
    const [r, c] = this.list[this.i];
    return `<div class="ex">${this.typed.length ? rowHtml(this.typed) : `${c === 'f' ? 'Freq' : c}${r + 1}=`}</div><div class="an">${this.typed.length ? '0.' : fmtNum(this.a.statRows[r][c], this.a.set)}</div>`;
  }
  act(k: string): boolean {
    const [r, c] = this.list[this.i];
    if (k === 'ac') this.typed.length ? (this.typed = []) : this.a.pop();
    else if (k === 'del') this.typed.pop();
    else if (k === 'up' || k === 'down') (this.typed = []), (this.i = Math.max(0, Math.min(this.list.length - 1, this.i + (k === 'up' ? -1 : 1))));
    else if (k === 'm-') {
      this.a.statRows.splice(r, 1);
      this.a.save();
      if (this.list.length) this.i = Math.min(this.i, this.list.length - 1);
      else this.a.pop();
    } else if (k === 'eq' && this.typed.length) {
      guard(this.a, () => ((this.a.statRows[r][c] = real(evaluate(this.typed, this.a.env()) as C).v), this.a.save()))();
      this.typed = [];
    } else if (k.startsWith('i:')) this.typed.push(k.slice(2) === '(−)' ? '−' : k.slice(2));
    return true;
  }
}

// ── Spreadsheet ───────────────────────────────────────────────────────────
/** What a cell takes of the 1700 bytes there are. */
const bytes = (app: App, row: Row) => (row[0] === '=' ? row.length + (isCW(app) ? 15 : 10) : isCW(app) ? 14 : 10);
const used = (app: App) => Object.values(app.sheet).reduce((n, row) => n + bytes(app, row), 0);
export class SheetScreen extends GridScreen {
  /** with Auto Calc off a cell keeps the value it had */
  private kepts: Record<string, R | null> = {};
  constructor(app: App) {
    const name = (r: number, c: number) => 'ABCDE'[c] + (r + 1);
    const cell = (n: string, seen: Set<string> = new Set()): R => {
      const row = app.sheet[n];
      if (!row) return ZERO;
      if (seen.has(n)) throw new CalcError('Circular');
      const env: Env = { ...app.env(), sheet: true, cell: (k) => (app.set.auto === false && k in this.kepts && app.sheet[k] ? this.kepts[k] ?? synt() : cell(k, new Set([...seen, n]))) };
      return real(evaluate(row[0] === '=' ? row.slice(1) : row, env) as C);
    };
    const value = (n: string): R => {
      if (app.set.auto !== false) return cell(n);
      if (!(n in this.kepts)) this.kepts[n] = guardCell(() => cell(n)) ?? null;
      return this.kepts[n] ?? synt();
    };
    const show = (n: string, whole = false): string => {
      if (!app.sheet[n]) return '';
      try {
        const v = value(n), full = fmtR(v, { ...app.set, io: 'line' }, 'dec');
        return app.hi && !whole ? tight(full, v.v) : full;
      } catch (e) {
        if (e instanceof CalcError) return 'ERROR';
        throw e;
      }
    };
    super(app, {
      head: ['A', 'B', 'C', 'D', 'E'], rows: () => 45, next: 'down', kind: 'sheet',
      get: (r, c) => show(name(r, c)),
      full: (r, c) => (app.sheet[name(r, c)] ? (app.sheet[name(r, c)][0] === '=' && app.set.show !== 'value' ? rowHtml(app.sheet[name(r, c)]) : show(name(r, c), true)) : ''),
      putRow: (r, c, row) => {
        const n = name(r, c), old = app.sheet[n], was = this.kepts[n];
        app.sheet[n] = row;
        delete this.kepts[n];
        try {
          if (row[0] === '=') parse(row.slice(1), { sheet: true });
          else {
            // a plain entry keeps its value, as on the machine
            const v = cell(n), q = asRat(v);
            app.sheet[n] = [...(v.v < 0 ? ['−'] : []), ...(q && q.d === 1n && Math.abs(v.v) < 1e10 ? String(Math.abs(v.v)) : toPlain(Math.abs(v.v)))];
          }
          if (used(app) > 1700) throw new CalcError('Memory');
          value(n);
        } catch (e) {
          if (old) app.sheet[n] = old;
          else delete app.sheet[n];
          if (was !== undefined) this.kepts[n] = was;
          throw e;
        }
        app.save();
        return true;
      },
      del: (r, c) => (delete app.sheet[name(r, c)], delete this.kepts[name(r, c)], app.save()),
      clear: () => {},
      done: () => isCW(app) && this.edit(),
      ...(isCW(app) ? { exit: () => modeMenu(app) } : {}),
      value: (r, c) => (app.sheet[name(r, c)] ? guardCell(() => cx(value(name(r, c)))) : undefined),
    });
    this.o.optn = () => {
      const at = name(this.r, this.c), free = () => 1700 - used(app), cw = isCW(app);
      const move = (cut: boolean) => () => app.sheet[at] && (this.hold = { from: at, cut });
      const list: MenuItem[] = [
        ['Fill Formula', () => this.fill(true)], ['Fill Value', () => this.fill(false)], ['Edit Cell', () => this.edit()], [cw ? 'Available Memory' : 'Free Space', () => app.push(new TextScreen(app, `${free()} Bytes Free`))],
        ['Cut &amp; Paste', move(true)], ['Copy &amp; Paste', move(false)], ['Delete All', () => ((app.sheet = {}), (this.kepts = {}), app.save())], ['Recalculate', () => ((this.kepts = {}), app.draw())],
      ];
      if (cw)
        return cwApps.menu(app, [
          ...(list as cwApps.Item[]),
          ['Auto Calc', cwApps.choose(app, [['On', true], ['Off', false]], () => app.set.auto !== false, (v) => app.setup({ auto: v })), true],
          ['Show Cell', cwApps.choose(app, [['Formula', 'formula'], ['Value', 'value']], () => app.set.show ?? 'formula', (v) => app.setup({ show: v as Setup['show'] })), true],
        ]);
      menu(app, '', [...list, ...(['Min(', 'Max(', 'Mean(', 'Sum('] as const).map((f): MenuItem => [f, () => this.act('i:' + f)]), ...common(app)]);
    };
  }
  /** the cell waiting to be pasted, or the formula waiting for a grabbed cell */
  private hold: { from: string; cut: boolean } | null = null;
  private grab: { r: number; c: number } | null = null;
  private edit() {
    const row = this.app.sheet['ABCDE'[this.c] + (this.r + 1)];
    if (row) this.ed = new Editor(false, row);
  }
  html() {
    const say = this.hold ? 'Paste:' : this.grab ? 'Set:' : '';
    return say ? drawGrid(this, `${say}[${isCW(this.app) ? 'OK' : '='}]`, true) : super.html();
  }
  act(a: string): boolean | void {
    const move = /^(up|down|left|right|pgup|pgdn|tap:.*)$/.test(a), at = 'ABCDE'[this.c] + (this.r + 1), stop = a === 'ac' || a === 'back';
    if (this.grab) {
      const ed = this.kept!;
      if (move) return super.act(a);
      if (a !== 'eq' && !stop) return true;
      if (a === 'eq') ed.insert(...at);
      ({ r: this.r, c: this.c } = this.grab);
      (this.grab = null), (this.ed = ed), (this.kept = null);
      return true;
    }
    if (this.hold) {
      if (move) return super.act(a);
      if (a === 'eq') {
        const { from, cut } = this.hold, row = this.app.sheet[from], dc = this.c - 'ABCDE'.indexOf(from[0]), dr = this.r + 1 - +from.slice(1), old = this.app.sheet[at];
        this.app.sheet[at] = cut || row[0] !== '=' ? row : shiftRefs(row, dc, dr);
        if (cut && from !== at) delete this.app.sheet[from], delete this.kepts[from];
        if (cut) this.hold = null;
        if (used(this.app) > 1700) {
          old ? (this.app.sheet[at] = old) : delete this.app.sheet[at];
          this.err = new CalcError('Memory');
        } else delete this.kepts[at];
        this.app.save();
      } else if (stop) this.hold = null;
      return true;
    }
    const grab = () => ((this.grab = { r: this.r, c: this.c }), (this.kept = this.ed), (this.ed = null));
    if (a === 'grab') return this.ed && grab(), true;
    if (a === 'optn' && this.ed && !isCW(this.app)) {
      const tok = (t: string): MenuItem => [t, () => this.ed && this.ed.insert(t)];
      return menu(this.app, '', [tok('$'), ['Grab', grab], ...['Min(', 'Max(', 'Mean(', 'Sum('].map(tok), ...common(this.app)], { pages: [2, 4, 3] }), true;
    }
    if (a === 'calc') a = 'i:=';
    // one cell takes 49 characters while it is typed
    if (this.ed && a.startsWith('i:') && this.ed.row.length >= 49) return true;
    return super.act(a);
  }
  private kept: Editor | null = null;
  private fill(formula: boolean) {
    const app = this.app, at = 'ABCDE'[this.c] + (this.r + 1);
    const go = (row: Row, range: Row) => {
      const m = /^([A-E])(\d+):([A-E])(\d+)$/.exec(range.join('')), src = row[0] === '=' ? row.slice(1) : row;
      if (!src.length) throw new CalcError('Syntax');
      if (!m || +m[2] < 1 || +m[4] > 45 || +m[2] > +m[4] || m[1] > m[3]) throw new CalcError('Range');
      if (formula) parse(src, { sheet: true });
      const c0 = m[1].charCodeAt(0), r0 = +m[2], was = { ...app.sheet }, r = this.r, c = this.c;
      try {
        for (let j = c0; j <= m[3].charCodeAt(0); j++)
          for (let i = r0; i <= +m[4]; i++) {
            const n = String.fromCharCode(j) + i, moved = shiftRefs(src, j - c0, i - r0);
            delete this.kepts[n];
            if (formula) app.sheet[n] = ['=', ...moved];
            else this.o.putRow!(i - 1, j - 65, moved);
          }
        if (used(app) > 1700) throw new CalcError('Memory');
      } catch (e) {
        app.sheet = was;
        throw e;
      }
      (this.r = r), (this.c = c);
      app.save();
    };
    if (isCW(app)) {
      let row: Row = [], range: Row = [...at, ':', ...at];
      return void app.push(new cwApps.FormScreen(app, formula ? 'Fill Formula' : 'Fill Value', [
        { name: formula ? 'Form' : 'Value', text: formula ? 'Form&nbsp;&nbsp;=' : 'Value&nbsp;:', row: { get: () => row, put: (r) => (row = r) } },
        { name: 'Range', text: 'Range&nbsp;:', row: { get: () => range, put: (r) => (range = r) } },
        { name: 'Confirm', run: () => (go(row, range), app.pop()) },
      ], () => app.pop()));
    }
    app.push(new AskScreen(app, {
      head: formula ? 'Fill Formula' : 'Fill Value',
      fields: [{ label: formula ? 'Form&nbsp;&nbsp;=' : 'Value&nbsp;:', expr: true, row: [] }, { label: 'Range&nbsp;:', expr: true, row: [...at, ':', ...at] }],
      raw: true,
      done: ([row, range]) => {
        app.pop();
        try {
          go(row as Row, range as Row);
        } catch (e) {
          if (!(e instanceof CalcError)) throw e;
          app.push(new TextScreen(app, errHtml(app, e.kind)));
        }
      },
    }));
  }
}
const synt = (): never => {
  throw new CalcError('Syntax');
};
const guardCell = <T>(f: () => T): T | undefined => {
  try {
    return f();
  } catch (e) {
    if (e instanceof CalcError) return undefined;
    throw e;
  }
};
const toPlain = (v: number) => {
  const [m, e] = String(Number(v.toPrecision(15))).split('e');
  return e ? [...m, '×₁₀', ...(e[0] === '-' ? ['−'] : []), ...e.replace(/[+-]/, '')] : m;
};
function shiftRefs(row: Row, dc: number, dr: number): Row {
  const out: Row = [];
  for (let i = 0; i < row.length; i++) {
    const t = row[i];
    if (typeof t !== 'string') {
      out.push({ k: t.k, s: t.s.map((s) => shiftRefs(s, dc, dr)) });
      continue;
    }
    if (!/^[A-E]$/.test(t)) {
      out.push(t);
      continue;
    }
    out.push(row[i - 1] === '$' ? t : 'ABCDE'[t.charCodeAt(0) - 65 + dc] ?? '?');
    const lock = row[i + 1] === '$';
    if (lock) out.push('$'), i++;
    let d = '';
    while (/^\d$/.test(String(row[i + 1]))) d += row[++i];
    // a cell that would lie outside the sheet
    const to = lock ? +d : +d + dr;
    out.push(...(d ? (to < 1 || to > 45 ? '?' : String(to)) : ''));
  }
  return out;
}

export type { M };
export { fmtM };
