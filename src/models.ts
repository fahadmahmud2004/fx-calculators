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
const SD = 'S⇔D', FBC = (x: string, y: string) => `<span class="kf b"><span>${x}</span><span>${y}</span></span>`, ABC = `a${FBC('b', 'c')}⇔${FBC('d', 'c')}`;

const nav = (): Key[] => [K('up', '', 'up', 'Up'), K('left', '', 'left', 'Left'), K('right', '', 'right', 'Right'), K('down', '', 'down', 'Down')];
const shift = K('shift', '', 'shift', 'Shift', { s: 'SHIFT', tone: 'shift' });
const alpha = K('alpha', '', 'alpha', 'Alpha', { a: 'ALPHA' });
const on = K('on', '', 'on', 'On', { b: 'ON' });

const integral = K('int', `<span class="gi">∫</span><span class="ll s">${B}${B}</span>${BF}`, 't:int', 'Integral', { s: DDX, sAct: 't:diff', a: ':', aAct: 'i::' });
const calc = K('calc', 'CALC', 'calc', 'CALC', { s: 'SOLVE', sAct: 'solve', a: '=', aAct: 'i:=' });
const fracK = K('frac', F(), 't:frac', 'Fraction', { s: BF + F(B).replace('kf', 'kf h'), sAct: 't:mixed' });
const sqrtK = K('sqrt', R(), 't:sqrt', 'Square root', { s: R('3'), sAct: 't:cbrt' });
const sqK = K('sq', `${V('x')}<sup>2</sup>`, 'i:²', 'Square', { s: `${V('x')}<sup>3</sup>`, sAct: 'i:³', b: 'DEC', base: 'b10' });
const powK = K('pow', `${V('x')}<sup>${BF}</sup>`, 't:pow', 'Power', { s: R(B), sAct: 't:root', b: 'HEX', base: 'b16' });
const lnK = K('ln', 'ln', 'i:ln(', 'Natural log', { s: `${V('e')}<sup>${BF}</sup>`, sAct: 't:powe', b: 'OCT', base: 'b8' });
const trigs = (br: string): Key[] =>
  (['sin', 'cos', 'tan'] as const).map((f, i) => K(f, f, `i:${f}${br}`, f, { s: INV(f), sAct: `i:${f}⁻¹${br}`, a: 'DEF'[i], aAct: `i:${'DEF'[i]}`, base: 'DEF'[i] }));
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
    [K('sto', 'STO', 'sto', 'Store', { s: 'RECALL', sAct: 'recall' }), engK('<u class="bk">∠</u>←'), K('lp', '(', 'i:(', 'Open bracket', { s: 'Abs', sAct: 't:abs' }), K('rp', ')', 'i:)', 'Close bracket', { s: ',', sAct: 'i:,', a: V('x'), aAct: 'i:X' }), { ...sdK(V('y')) }, mem],
  ],
  num: [
    [D(7, { s: 'CONST', sAct: 'const' }), D(8, { s: 'CONV', sAct: 'conv' }), D(9, { s: 'RESET', sAct: 'reset' }), { ...del, a: 'UNDO', aAct: 'undo' }, ac],
    [D(4), D(5), D(6), mulK, divK],
    [D(1), D(2), D(3), plus, minus],
    [zero, dotK, expK, K('ans', 'Ans', 'i:Ans', 'Answer', { s: '%', sAct: 'i:%' }), eq],
  ],
};

// Pictures on the fx-991CW keys, measured on its guide and on a photo. The box is the whole key top, 40 wide.
const pic = (inner: string, x = '') => `<svg class="ki${x}" viewBox="0 0 40 40">${inner}</svg>`;
// pressed into the plastic of the black and the gold keys: a dark line with light on its lower edge
const cut = (d: string, w = 1.7) => pic(`<g stroke-width="${w}"><path class="lit" d="${d}" transform="translate(0 .7)"/><path d="${d}"/></g>`);
const bar = (y: number, x: number) => `M9.800 ${y}H30.200M${x - 0.8} ${y - 1.1}h1.600M${x - 0.8} ${y + 1.1}h1.600`;
const ICON = {
  home: cut('M10.800 17.300 20 10.200 29.200 17.300V27.500H10.800z', 2),
  set: cut(bar(12.8, 23) + bar(20, 17) + bar(27.2, 23), 2.3),
  back: cut('M17.500 10.200 10.500 15 17.500 19.800zM17.500 15H24.500A6.400 6.400 0 0 1 24.500 27.800H11.500', 2),
  shift: cut('M20 8 11.800 18.200H15.800V30.500H24.200V18.200H28.200z', 1.1),
  up: cut('M14.500 24.500 20 14.500 25.500 24.500', 2), down: cut('M14.500 15.500 20 25.500 25.500 15.500', 2),
  left: cut('M24.500 14.500 14.500 20 24.500 25.500', 2), right: cut('M15.500 14.500 25.500 20 15.500 25.500', 2),
  pgup: cut('M12.500 20 20 13 27.500 20M12.500 27.500 20 20.500 27.500 27.500', 2), pgdn: cut('M12.500 12.500 20 19.500 27.500 12.500M12.500 20 20 27 27.500 20', 2),
  vars: pic('<g stroke-width="1.7"><path d="M5.200 16H13.500M10.500 13 13.700 16 10.500 19M13.700 25H5.400M8.400 22 5.200 25 8.400 28"/><path d="M17.800 14.500V11.800H33.800V28.400H17.800V25.700" stroke-linejoin="miter" stroke-linecap="butt"/></g><text class="m" x="25.700" y="24.800" font-size="16">x</text>'),
  func: pic('<text x="11.600" y="26.500" font-size="21">f</text><text x="17.700" y="25.700" font-size="13">(</text><text class="m" x="25" y="25.300" font-size="14.500">x</text><text x="32.200" y="25.700" font-size="13">)</text>'),
  book: pic('<path stroke-width="2" d="M20 17.300 8.300 13.300V25.200L20 29.200 31.700 25.200V13.300zV29.200"/>'),
  dots: pic('<g stroke-width="1.700"><circle cx="10.400" cy="20" r="3.300"/><circle cx="20" cy="20" r="3.300"/><circle cx="29.600" cy="20" r="3.300"/></g>'),
  del: pic('<path class="fill" stroke-width=".8" d="M7 20 14.200 11.700H32V28.300H14.200z"/><path class="hole" stroke-width="1.900" stroke-linecap="butt" d="M18.300 15.800 26.700 24.200M26.700 15.800 18.300 24.200"/>'),
  format: pic('<text x="20" y="24" font-size="11.300" textLength="33" lengthAdjust="spacingAndGlyphs">FORMAT</text><g stroke-width="1.500" stroke-linecap="butt"><path d="M10.500 12.700Q19 5.800 28.200 10.300M29.500 27.700Q21 34.600 11.800 30.100"/><path class="fill" stroke-width=".3" d="M31.300 12.400 26.600 12.700 28.900 7.900zM8.700 28 13.400 27.700 11.100 32.500z"/></g>'),
};
const cwNav = (['up', 'left', 'right', 'down'] as const).map((id, i) => ({ ...nav()[i], cap: ICON[id], sAct: { left: 'prev', right: 'next' }[id as string] }));
const CW: Model = {
  id: '991cw', name: 'fx-991CW', series: 'CLASSWIZ',
  editions: [
    { id: 'black', bn: 'কালো', en: 'Black', swatch: ['#242528', '#45474e', '#cbb374'] },
    { id: 'pink', bn: 'গোলাপি', en: 'Pink', swatch: ['#e6ccd3', '#cfa9b5', '#fff4f1'] },
  ],
  top: [
    K('on', '<i class="tick"></i>', 'on', 'On', { b: 'ON' }), K('home', ICON.home, 'menu', 'Home', { b: 'HOME' }), K('settings', ICON.set, 'setup', 'Settings', { b: 'SETTINGS' }), K('back', ICON.back, 'back', 'Back'),
    ...cwNav, K('ok', 'OK', 'eq', 'OK'), K('pgup', ICON.pgup, 'pgup', 'Page up'), K('pgdn', ICON.pgdn, 'pgdn', 'Page down'),
    K('shift', ICON.shift, 'shift', 'Shift', { s: 'SHIFT', tone: 'shift' }), K('var', ICON.vars, 'recall', 'Variables', { b: 'VARIABLE' }), K('func', ICON.func, 'func', 'Functions', { b: 'FUNCTION' }),
    K('catalog', ICON.book, 'catalog', 'Catalog', { b: 'CATALOG' }), K('tools', ICON.dots, 'optn', 'Tools', { b: 'TOOLS' }),
  ],
  sci: [
    [K('x', V('x'), 'i:X', 'x', { s: 'QR', sAct: 'qr' }), fracK, { ...sqrtK, s: R(B), sAct: 't:root' }, K('pow', `${BF}<sup>${B}</sup>`, 't:pow', 'Power', { s: `${BF}<sup>−1</sup>`, sAct: 'i:⁻¹' }), K('sq', `${BF}<sup>2</sup>`, 'i:²', 'Square', { s: 'log', sAct: 'i:log(' }), K('log', `log<sub>${BF}</sub><i class="tq"></i>`, 't:logb', 'Log with base', { s: 'ln', sAct: 'i:ln(' })],
    [K('ans', 'Ans', 'i:Ans', 'Answer'), ...trigs('(').map((k) => ({ ...k, a: undefined, aAct: undefined, base: undefined })), K('lp', '(', 'i:(', 'Open bracket', { s: '=', sAct: 'i:=' }), K('rp', ')', 'i:)', 'Close bracket', { s: ',', sAct: 'i:,' })],
  ],
  num: [
    [D(7, { s: V('π'), sAct: 'i:π' }), D(8, { s: V('e'), sAct: 'i:e' }), D(9, { s: V('i'), sAct: 'i:i' }), { ...del, cap: ICON.del, tone: undefined }, { ...ac, tone: undefined }],
    [D(4, { s: 'A', sAct: 'i:A' }), D(5, { s: 'B', sAct: 'i:B' }), D(6, { s: 'C', sAct: 'i:C' }), K('mul', '×', 'i:×', 'Multiply'), K('div', '÷', 'i:÷', 'Divide')],
    [D(1, { s: 'D', sAct: 'i:D' }), D(2, { s: 'E', sAct: 'i:E' }), D(3, { s: 'F', sAct: 'i:F' }), K('plus', '+', 'i:+', 'Plus', { s: '° ′ ″', sAct: 'dms' }), K('minus', '−', 'i:−', 'Minus', { s: '(−)', sAct: 'i:(−)' })],
    [D(0, { s: V('x'), sAct: 'i:X' }), K('dot', '•', 'i:.', 'Point', { s: V('y'), sAct: 'i:Y' }), K('exp', `×10<sup>${BF}</sup>`, 'i:×₁₀', 'Times ten to the power', { s: V('z'), sAct: 'i:Z' }), K('format', ICON.format, 'format', 'Format'), K('eq', 'EXE', 'eq', 'Execute', { s: '≈', sAct: 'approx' })],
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
    [calc, K('int', '<span class="gi">∫</span>dx', 'i:∫(', 'Integral', { s: 'd/dx', sAct: 'i:d/dx(', a: ':', aAct: 'i::' }), null, null, K('inv', `${V('x')}<sup>−1</sup>`, 'i:⁻¹', 'Reciprocal', { s: `${V('x')}!`, sAct: 'i:!', b: 'LOGIC', base: 'logic' }), K('cube', `${V('x')}<sup>3</sup>`, 'i:³', 'Cube', { s: '<sup>3</sup>√', sAct: 'i:∛ ' })],
    [K('frac', 'a<small>b/c</small>', 'i:⌟', 'Fraction', { s: 'd/c', sAct: 'mixed' }), K('sqrt', '√', 'i:√ ', 'Square root'), { ...sqK, s: undefined, sAct: undefined }, K('pow', '^', 'i:^', 'Power', { s: `<sup>${V('x')}</sup>√`, sAct: 'i:ˣ√', b: 'HEX', base: 'b16' }), K('log', 'log', 'i:log ', 'Log', { s: `10<sup>${V('x')}</sup>`, sAct: 'i:10^ ', b: 'BIN', base: 'b2' }), K('ln', 'ln', 'i:ln ', 'Natural log', { s: `${V('e')}<sup>${V('x')}</sup>`, sAct: 'i:e^ ', b: 'OCT', base: 'b8', a: V('e'), aAct: 'i:e' })],
    [K('neg', '(−)', 'i:(−)', 'Negative', { s: '∠', sAct: 'i:∠', a: 'A', aAct: 'i:A', base: 'A' }), dmsK({ s: '←', sAct: 'dms' }), hyp, ...trigs(' ')],
    [K('sto', 'RCL', 'rcl', 'Recall', { s: 'STO', sAct: 'sto' }), engK(), K('lp', '(', 'i:(', 'Open bracket', { u: 'arg', sAct: 'i:Arg ' }), K('rp', ')', 'i:)', 'Close bracket', { a: 'X', aAct: 'i:X', u: 'Abs', sAct: 'i:Abs ' }), K('comma', ',', 'i:,', 'Comma', { s: ';', sAct: 'i:;', a: 'Y', aAct: 'i:Y', u: 'Conjg' }), { ...mem, u: 'DT CL' }],
  ],
  num: [
    [D(7, { s: 'M', sAct: 'ms7' }), D(8, { s: 'G', sAct: 'ms8' }), D(9, { s: 'T', sAct: 'ms9' }), del, ac],
    [D(4, { s: V('μ'), sAct: 'ms4' }), D(5, { s: 'm', sAct: 'ms5' }), D(6, { s: 'k', sAct: 'ms6' }), mulK, divK],
    [D(1, { s: 'S-SUM', b: 'f', sAct: 'ms1' }), D(2, { s: 'S-VAR', b: 'p', sAct: 'ms2' }), D(3, { s: 'DISTR', b: 'n', sAct: 'ms3' }), { ...plus, s: 'Pol(', b: '▸r∠θ' }, { ...minus, s: 'Rec(', b: '▸a+bi' }],
    [{ ...zero, sAct: 'i:Rnd' }, { ...dotK, a: undefined, aAct: undefined }, { ...expK, a: undefined, aAct: undefined }, esAns, { ...eq, s: '%', sAct: 'pct', b: 'Re⇔Im' }],
  ],
};
export const MODELS: Record<ModelId, Model> = { '991ex': EX, '991cw': CW, '991es': ES, '100ms': MS };
export const MODEL_IDS: ModelId[] = ['991ex', '991cw', '991es', '100ms'];
