// The four calculators: their keys, legends and colours. What a key does is an
// action string handled in app.ts: i: types a token, t: opens a template,
// everything else is a command.
import { RADICAL } from './icons';

export type ModelId = '991ex' | '991cw' | '991es' | '100ms';
export interface Key {
  id: string;
  cap: string;
  act: string;
  /** shift, alpha and mode-only (blue) legends */
  s?: string;
  a?: string;
  b?: string;
  sAct?: string;
  aAct?: string;
  /** legend printed under the key (100MS) */
  u?: string;
  /** what it becomes in Base-N: a digit A-F or a base */
  base?: string;
  /** hyperbolic partner while hyp is armed (100MS) */
  aria: string;
  tone?: 'del' | 'shift';
}
export interface Edition { id: string; bn: string; en: string; swatch: [body: string, key: string, accent: string] }
export interface Model {
  id: ModelId;
  name: string;
  series: string;
  editions: Edition[];
  top: Key[];
  sci: (Key | null)[][];
  num: Key[][];
}

const K = (id: string, cap: string, act: string, aria: string, x: Partial<Key> = {}): Key => ({ id, cap, act, aria, ...x });
// little pictures of the templates
const B = '<i class="q"></i>', BF = '<i class="q f"></i>';
const F = (a = BF, b = B) => `<span class="kf"><span>${a}</span><span>${b}</span></span>`;
const R = (n = '', x = BF) => `<span class="kr">${n && `<sup>${n}</sup>`}${RADICAL}<span>${x}</span></span>`;
const V = (s: string) => `<i class="v">${s}</i>`;
const LIM = (g: string) => `<span class="kl"><span class="g">${g}</span><span class="ll">${B}${B}</span></span>${BF}`;
const DDX = `<span class="kf t"><span>d</span><span>d${V('x')}</span></span>${BF}`;
const INV = (f: string) => `${f}<sup>−1</sup>`;
const SD = 'S⇔D', ABC = 'a<small>b/c</small>⇔<small>d/c</small>';

const nav = (): Key[] => [K('up', '', 'up', 'Up'), K('left', '', 'left', 'Left'), K('right', '', 'right', 'Right'), K('down', '', 'down', 'Down')];
const shift = K('shift', '', 'shift', 'Shift', { s: 'SHIFT', tone: 'shift' });
const alpha = K('alpha', '', 'alpha', 'Alpha', { a: 'ALPHA' });
const on = K('on', '', 'on', 'On', { b: 'ON' });

const integral = K('int', `<span class="gi">∫</span><span class="ll s">${B}${B}</span>${BF}`, 't:int', 'Integral', { s: DDX, sAct: 't:diff', a: ':', aAct: 'i::' });
const calc = K('calc', 'CALC', 'calc', 'CALC', { s: 'SOLVE', sAct: 'solve', a: '=', aAct: 'i:=' });
const fracK = K('frac', F(), 't:frac', 'Fraction', { s: BF + F(), sAct: 't:mixed' });
const sqrtK = K('sqrt', R(), 't:sqrt', 'Square root', { s: R('3'), sAct: 't:cbrt' });
const sqK = K('sq', `${V('x')}<sup>2</sup>`, 'i:²', 'Square', { s: `${V('x')}<sup>3</sup>`, sAct: 'i:³', b: 'DEC', base: 'b10' });
const powK = K('pow', `${V('x')}<sup>${BF}</sup>`, 't:pow', 'Power', { s: R(B), sAct: 't:root', b: 'HEX', base: 'b16' });
const lnK = K('ln', 'ln', 'i:ln(', 'Natural log', { s: `${V('e')}<sup>${BF}</sup>`, sAct: 't:powe', b: 'OCT', base: 'b8' });
const trigs = (br: string): Key[] =>
  (['sin', 'cos', 'tan'] as const).map((f, i) => K(f, f, `i:${f}${br}`, f, { s: INV(f), sAct: `i:${f}⁻¹${br}`, a: 'DEF'[i], aAct: `i:${'DEF'[i]}`, base: 'DEF'[i] }));
const FBC = (x: string, y: string) => `<span class="kf b"><span>${x}</span><span>${y}</span></span>`;
const dmsK = (x: Partial<Key>) => K('dms', '<i class="dm">°<b>,,,</b></i>', 'dms', 'Degrees minutes seconds', { a: 'B', aAct: 'i:B', base: 'B', ...x });
const mem = K('mem', 'M+', 'm+', 'M plus', { s: 'M−', sAct: 'm-', a: 'M', aAct: 'i:M' });
const engK = (s = '←', x: Partial<Key> = {}) => K('eng', 'ENG', 'eng', 'Engineering', { s, sAct: 'engl', b: V('i'), ...x });
const sdK = (y: string) => K('sd', SD, 'sd', 'Fraction to decimal', { s: ABC, sAct: 'mixed', a: y, aAct: 'i:Y' });
const del = K('del', 'DEL', 'del', 'Delete', { s: 'INS', sAct: 'ins', tone: 'del' });
const ac = K('ac', 'AC', 'ac', 'All clear', { s: 'OFF', sAct: 'off', tone: 'del' });
const mulK = K('mul', '×', 'i:×', 'Multiply', { s: 'nPr', sAct: 'i:nPr' }), divK = K('div', '÷', 'i:÷', 'Divide', { s: 'nCr', sAct: 'i:nCr' });
const plus = K('plus', '+', 'i:+', 'Plus', { s: 'Pol', sAct: 'i:Pol(' }), minus = K('minus', '−', 'i:−', 'Minus', { s: 'Rec', sAct: 'i:Rec(' });
const D = (n: number, x: Partial<Key> = {}) => K('n' + n, String(n), `i:${n}`, String(n), x);
const zero = D(0, { s: 'Rnd', sAct: 'i:Rnd(' });
const dotK = K('dot', '•', 'i:.', 'Point', { s: 'Ran#', sAct: 'i:Ran#', a: 'RanInt', aAct: 'i:RanInt#(' });
const expK = K('exp', `×10<sup>${V('x')}</sup>`, 'i:×₁₀', 'Times ten to the power', { s: V('π'), sAct: 'i:π', a: V('e'), aAct: 'i:e' });
const eq = K('eq', '=', 'eq', 'Equals', { s: '≈', sAct: 'approx' });

const EX: Model = {
  id: '991ex', name: 'fx-991EX', series: 'CLASSWIZ',
  editions: [
    { id: 'black', bn: 'কালো', en: 'Black', swatch: ['#26282c', '#f4f5f7', '#2a5fae'] },
    { id: 'blue', bn: 'নীল', en: 'Blue', swatch: ['#a9b7c5', '#8b9aab', '#d9c6b2'] },
    { id: 'pink', bn: 'গোলাপি', en: 'Pink', swatch: ['#dcc2ca', '#bd9ca8', '#e8d9d1'] },
  ],
  top: [shift, alpha, ...nav(), K('menu', '', 'menu', 'Menu', { b: 'MENU', s: 'SETUP', sAct: 'setup' }), on],
  sci: [
    [K('optn', 'OPTN', 'optn', 'Options', { s: 'QR', sAct: 'qr' }), calc, null, null, integral, K('x', V('x'), 'i:X', 'x', { s: LIM('Σ'), sAct: 't:sum' })],
    [fracK, sqrtK, sqK, powK, K('log', `log<sub>${BF}</sub><i class="tq"></i>`, 't:logb', 'Log with base', { s: `10<sup>${BF}</sup>`, sAct: 't:pow10', b: 'BIN', base: 'b2' }), lnK],
    [K('neg', '(−)', 'i:(−)', 'Negative', { s: 'log', sAct: 'i:log(', a: 'A', aAct: 'i:A', base: 'A' }), dmsK({ s: 'FACT', sAct: 'fact' }), K('inv', `${V('x')}<sup>−1</sup>`, 'i:⁻¹', 'Reciprocal', { s: `${V('x')}!`, sAct: 'i:!', a: 'C', aAct: 'i:C', base: 'C' }), ...trigs('(')],
    [K('sto', 'STO', 'sto', 'Store', { s: 'RECALL', sAct: 'recall' }), engK('<u class="bk">∠</u>←'), K('lp', '(', 'i:(', 'Open bracket', { s: 'Abs', sAct: 't:abs' }), K('rp', ')', 'i:)', 'Close bracket', { s: ',', sAct: 'i:,', a: V('x'), aAct: 'i:X' }), { ...sdK(V('y')), s: `a${FBC('b', 'c')}⇔${FBC('d', 'c')}` }, mem],
  ],
  num: [
    [D(7, { s: 'CONST', sAct: 'const' }), D(8, { s: 'CONV', sAct: 'conv' }), D(9, { s: 'RESET', sAct: 'reset' }), { ...del, a: 'UNDO', aAct: 'undo' }, ac],
    [D(4), D(5), D(6), mulK, divK],
    [D(1), D(2), D(3), plus, minus],
    [zero, dotK, expK, K('ans', 'Ans', 'i:Ans', 'Answer', { s: '%', sAct: 'i:%' }), eq],
  ],
};

const ICON = {
  power: '<svg viewBox="0 0 24 24"><path d="M12 3v8M7 6.3a7.5 7.5 0 1 0 10 0"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7M6 9.5V20h4v-5h4v5h4V9.5"/></svg>',
  set: '<svg viewBox="0 0 24 24"><path d="M3 8h18M3 16h18"/><circle cx="9" cy="8" r="2.4" class="fill"/><circle cx="15" cy="16" r="2.4" class="fill"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M9 4 4 9l5 5M4 9h10a5.5 5.5 0 0 1 0 11H9"/></svg>',
  shift: '<svg viewBox="0 0 24 24"><path d="M12 3.5 4.5 12H9v8h6v-8h4.500z"/></svg>',
  vars: `<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="1.500"/><path d="M5 9h5M5 15h5M8 7l2 2-2 2M7 13l-2 2 2 2M14 9.500l5 5M19 9.500l-5 5"/></svg>`,
  book: '<svg viewBox="0 0 24 24"><path d="M12 6.500C9.500 4.700 6 4.500 3 5.200V18c3-.7 6.500-.5 9 1.300 2.500-1.800 6-2 9-1.300V5.200c-3-.7-6.500-.5-9 1.300zM12 6.500V19"/></svg>',
  del: '<svg viewBox="0 0 24 24"><path d="M8 5h13v14H8l-6-7zM11.500 9l6 6M17.500 9l-6 6"/></svg>',
};
const CW: Model = {
  id: '991cw', name: 'fx-991CW', series: 'CLASSWIZ',
  editions: [
    { id: 'black', bn: 'কালো', en: 'Black', swatch: ['#242528', '#45474e', '#cbb374'] },
    { id: 'pink', bn: 'গোলাপি', en: 'Pink', swatch: ['#e6ccd3', '#cfa9b5', '#fff4f1'] },
  ],
  top: [
    K('on', '<i class="tick"></i>', 'on', 'On', { b: 'ON' }), K('home', ICON.home, 'menu', 'Home', { b: 'HOME' }), K('settings', ICON.set, 'setup', 'Settings', { b: 'SETTINGS' }), K('back', ICON.back, 'back', 'Back'),
    ...nav(), K('ok', 'OK', 'eq', 'OK'), K('pgup', '', 'pgup', 'Page up'), K('pgdn', '', 'pgdn', 'Page down'),
    K('shift', ICON.shift, 'shift', 'Shift', { s: 'SHIFT', tone: 'shift' }), K('var', ICON.vars, 'recall', 'Variables', { b: 'VARIABLE' }), K('func', `${V('f')}(${V('x')})`, 'func', 'Functions', { b: 'FUNCTION' }),
    K('catalog', ICON.book, 'catalog', 'Catalog', { b: 'CATALOG' }), K('tools', '<i class="ooo"><i></i><i></i><i></i></i>', 'optn', 'Tools', { b: 'TOOLS' }),
  ],
  sci: [
    [K('x', V('x'), 'i:X', 'x', { s: 'QR', sAct: 'qr' }), fracK, { ...sqrtK, s: R(B), sAct: 't:root' }, K('pow', `${BF}<sup>${B}</sup>`, 't:pow', 'Power', { s: `${BF}<sup>−1</sup>`, sAct: 'i:⁻¹' }), K('sq', `${BF}<sup>2</sup>`, 'i:²', 'Square', { s: 'log', sAct: 'i:log(' }), K('log', `log<sub>${BF}</sub><i class="tq"></i>`, 't:logb', 'Log with base', { s: 'ln', sAct: 'i:ln(' })],
    [K('ans', 'Ans', 'i:Ans', 'Answer'), ...trigs('(').map((k) => ({ ...k, a: undefined, aAct: undefined, base: undefined })), K('lp', '(', 'i:(', 'Open bracket', { s: '=', sAct: 'i:=' }), K('rp', ')', 'i:)', 'Close bracket', { s: ',', sAct: 'i:,' })],
  ],
  num: [
    [D(7, { s: V('π'), sAct: 'i:π' }), D(8, { s: V('e'), sAct: 'i:e' }), D(9, { s: V('i'), sAct: 'i:i' }), { ...del, cap: ICON.del, tone: undefined }, { ...ac, tone: undefined }],
    [D(4, { s: 'A', sAct: 'i:A' }), D(5, { s: 'B', sAct: 'i:B' }), D(6, { s: 'C', sAct: 'i:C' }), K('mul', '×', 'i:×', 'Multiply'), K('div', '÷', 'i:÷', 'Divide')],
    [D(1, { s: 'D', sAct: 'i:D' }), D(2, { s: 'E', sAct: 'i:E' }), D(3, { s: 'F', sAct: 'i:F' }), K('plus', '+', 'i:+', 'Plus', { s: '° ′ ″', sAct: 'dms' }), K('minus', '−', 'i:−', 'Minus', { s: '(−)', sAct: 'i:(−)' })],
    [D(0, { s: V('x'), sAct: 'i:X' }), K('dot', '•', 'i:.', 'Point', { s: V('y'), sAct: 'i:Y' }), K('exp', `×10<sup>${BF}</sup>`, 'i:×₁₀', 'Times ten to the power', { s: V('z'), sAct: 'i:Z' }), K('format', '<span class="fm"><svg viewBox="0 0 40 40"><path d="M9 12.500A13.500 13.500 0 0 1 31 12M31.500 6.500V12.500H25.500M31 27.500A13.500 13.500 0 0 1 9 28M8.500 33.500V27.500H14.500"/></svg>FORMAT</span>', 'format', 'Format'), K('eq', 'EXE', 'eq', 'Execute', { s: '≈', sAct: 'approx' })],
  ],
};

const hyp = K('hyp', 'hyp', 'hyp', 'Hyperbolic', { a: 'C', aAct: 'i:C', base: 'C' });
const esAns = K('ans', 'Ans', 'i:Ans', 'Answer', { s: 'DRG▸', sAct: 'drg' });
const ES: Model = {
  id: '991es', name: 'fx-991ES PLUS', series: 'NATURAL-V.P.A.M.',
  editions: [
    { id: 'black', bn: '2nd Edition, কালো', en: '2nd Edition, Black', swatch: ['#26272b', '#6b6f77', '#7fb542'] },
    { id: 'blue', bn: '2nd Edition, নীল', en: '2nd Edition, Blue', swatch: ['#a9b7c5', '#8b9aab', '#d9c6b2'] },
    { id: 'pink', bn: '2nd Edition, গোলাপি', en: '2nd Edition, Pink', swatch: ['#dcc2ca', '#bd9ca8', '#e8d9d1'] },
    { id: 'classic', bn: '1st Edition, সিলভার', en: '1st Edition, Silver', swatch: ['#eceaf2', '#8d86b8', '#f0a45c'] },
  ],
  top: [shift, alpha, ...nav(), K('menu', '', 'menu', 'Mode', { b: 'MODE', s: 'SETUP', sAct: 'setup' }), on],
  sci: [
    [calc, integral, null, null, K('inv', `${V('x')}<sup>−1</sup>`, 'i:⁻¹', 'Reciprocal', { s: `${V('x')}!`, sAct: 'i:!' }), K('logb', `log<sub>${BF}</sub><i class="tq"></i>`, 't:logb', 'Log with base', { s: LIM('Σ'), sAct: 't:sum' })],
    [fracK, sqrtK, sqK, powK, K('log', 'log', 'i:log(', 'Log', { s: `10<sup>${BF}</sup>`, sAct: 't:pow10', b: 'BIN', base: 'b2' }), lnK],
    [K('neg', '(−)', 'i:(−)', 'Negative', { s: '∠', sAct: 'i:∠', a: 'A', aAct: 'i:A', base: 'A' }), dmsK({ s: '←', sAct: 'dms' }), { ...hyp, s: 'Abs', sAct: 't:abs' }, ...trigs('(')],
    [K('sto', 'RCL', 'rcl', 'Recall', { s: 'STO', sAct: 'sto' }), engK(), K('lp', '(', 'i:(', 'Open bracket', { s: '%', sAct: 'i:%' }), K('rp', ')', 'i:)', 'Close bracket', { s: ',', sAct: 'i:,', a: 'X', aAct: 'i:X' }), sdK('Y'), mem],
  ],
  num: [
    [D(7, { s: 'CONST', sAct: 'const' }), D(8, { s: 'CONV', sAct: 'conv' }), D(9, { s: 'CLR', sAct: 'reset' }), del, ac],
    [D(4, { s: 'MATRIX', sAct: 'mode:mat' }), D(5, { s: 'VECTOR', sAct: 'mode:vct' }), D(6), mulK, divK],
    [D(1, { s: 'STAT', sAct: 'mode:stat' }), D(2, { s: 'CMPLX', sAct: 'mode:cmplx' }), D(3, { s: 'BASE', sAct: 'mode:base' }), plus, minus],
    [zero, dotK, expK, esAns, eq],
  ],
};

const MS: Model = {
  id: '100ms', name: 'fx-100MS', series: 'S-V.P.A.M.',
  editions: [
    { id: 'black', bn: '2nd Edition, কালো', en: '2nd Edition, Black', swatch: ['#474443', '#5b5856', '#e58a9c'] },
    { id: 'classic', bn: '1st Edition, কালো', en: '1st Edition, Black', swatch: ['#15161b', '#9ea1ad', '#c4545f'] },
  ],
  top: [shift, alpha, ...nav().map((k) => (k.id === 'up' ? { ...k, sAct: 'copy' } : k)), K('menu', '', 'menu', 'Mode', { b: 'MODE', s: 'CLR', sAct: 'reset' }), on],
  sci: [
    [calc, K('int', '<span class="gi">∫</span>dx', 'i:∫(', 'Integral', { s: 'd/dx', sAct: 'i:d/dx(', a: ':', aAct: 'i::' }), null, null, K('inv', `${V('x')}<sup>−1</sup>`, 'i:⁻¹', 'Reciprocal', { s: `${V('x')}!`, sAct: 'i:!', b: 'LOGIC', base: 'logic' }), K('cube', `${V('x')}<sup>3</sup>`, 'i:³', 'Cube', { s: '∛', sAct: 'i:∛ ' })],
    [K('frac', 'a<small>b/c</small>', 'i:⌟', 'Fraction', { s: 'd/c', sAct: 'mixed' }), K('sqrt', '√', 'i:√ ', 'Square root'), { ...sqK, s: undefined, sAct: undefined }, K('pow', '^', 'i:^', 'Power', { s: `<sup>${V('x')}</sup>√`, sAct: 'i:ˣ√', b: 'HEX', base: 'b16' }), K('log', 'log', 'i:log ', 'Log', { s: `10<sup>${V('x')}</sup>`, sAct: 'i:10^ ', b: 'BIN', base: 'b2' }), K('ln', 'ln', 'i:ln ', 'Natural log', { s: `${V('e')}<sup>${V('x')}</sup>`, sAct: 'i:e^ ', b: 'OCT', base: 'b8' })],
    [K('neg', '(−)', 'i:(−)', 'Negative', { s: '∠', sAct: 'i:∠', a: 'A', aAct: 'i:A', base: 'A' }), dmsK({ s: '←', sAct: 'dms' }), hyp, ...trigs(' ')],
    [K('sto', 'RCL', 'rcl', 'Recall', { s: 'STO', sAct: 'sto' }), engK(), K('lp', '(', 'i:(', 'Open bracket', { u: 'arg', sAct: 'i:Arg ' }), K('rp', ')', 'i:)', 'Close bracket', { a: 'X', aAct: 'i:X', u: 'Abs', sAct: 'i:Abs ' }), K('comma', ',', 'i:,', 'Comma', { s: ';', sAct: 'i:;', a: 'Y', aAct: 'i:Y', u: 'Conjg' }), { ...mem, u: 'DT CL' }],
  ],
  num: [
    [D(7, { s: 'M', sAct: 'ms7' }), D(8, { s: 'G', sAct: 'ms8' }), D(9, { s: 'T', sAct: 'ms9' }), del, ac],
    [D(4, { s: 'μ', sAct: 'ms4' }), D(5, { s: 'm', sAct: 'ms5' }), D(6, { s: 'k', sAct: 'ms6' }), mulK, divK],
    [D(1, { s: 'S-SUM', b: 'f', sAct: 'ms1' }), D(2, { s: 'S-VAR', b: 'p', sAct: 'ms2' }), D(3, { s: 'DISTR', b: 'n', sAct: 'ms3' }), { ...plus, s: 'Pol(', b: '▸r∠θ' }, { ...minus, s: 'Rec(', b: '▸a+bi' }],
    [zero, { ...dotK, a: undefined, aAct: undefined }, { ...expK, a: undefined, aAct: undefined }, esAns, { ...eq, s: '%', sAct: 'pct', b: 'Re⇔Im' }],
  ],
};
export const MODELS: Record<ModelId, Model> = { '991ex': EX, '991cw': CW, '991es': ES, '100ms': MS };
export const MODEL_IDS: ModelId[] = ['991ex', '991cw', '991es', '100ms'];
