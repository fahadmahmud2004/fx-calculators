// What is printed on the inside of the slide cover, measured from photos of real ones: the fx-991ES PLUS has its key table,
// constants and conversions there, the first fx-100MS its worked examples, the second only three lines. The ClassWiz covers are blank.
import { CONSTS, CONVS } from './data';

const SANS = `font-family="Helvetica Neue,Helvetica,Arial,Liberation Sans,sans-serif"`, SERIF = `font-family="Century Schoolbook,New Century Schoolbook,C059,Georgia,Noto Serif,serif"`;
const MATH = `font-family="Times New Roman,Tinos,Noto Serif,serif" font-weight="600"`;
const n2 = (v: number) => +v.toFixed(2);
const box = (x: number, y: number, w: number, h: number, r: number, o: string) => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${r}" ${o}/>`;
/** Text centred on the line y, squeezed or stretched to the width w when one is given. */
const text = (s: string, x: number, y: number, size: number, o = '', w = 0) => `<text x="${n2(x)}" y="${n2(y + size * 0.355)}" font-size="${size}"${w ? ` textLength="${n2(w)}" lengthAdjust="spacingAndGlyphs"` : ''} ${o}>${s}</text>`;
const line = (x1: number, y1: number, x2: number, y2: number, w = 0.28) => `<path d="M${n2(x1)} ${n2(y1)}L${n2(x2)} ${n2(y2)}" stroke="#fff" stroke-width="${w}" opacity=".9"/>`;

/** Widths of the letters that stand in a row of keys, in hundredths of the size. */
const wide = (s: string) => [...s].reduce((n, c) => n + (/[MWm]/.test(c) ? 83 : /[A-HJ-LN-VX-Z]/.test(c) ? 68 : /[ilIt(),.:]/.test(c) ? 32 : 56), 0) / 100;
/** the keys with maths on them, in letter heights */
const KEYW: Record<string, number> = { 'x²': 1.75, 'd/dx': 2.6, '∫dx': 2.150, 'ab/c': 2.6, '(−)': 1.85 };
type Part = string | [key: string];
/** A row of keys as CASIO prints them: ['SHIFT'] is a key, 'CLR' in between is plain text. */
function keys(parts: Part[], x: number, y: number, k: { h: number; one: number; size: number; gap: number; right?: boolean; plain?: [size: number, squeeze: number] }): string {
  const { h, one, size, gap } = k, [ps, squeeze] = k.plain ?? [size, 0.94];
  const width = (p: Part) => (typeof p === 'string' ? wide(p) * ps * squeeze : KEYW[p[0]] ? KEYW[p[0]] * size : /^(frac|down|=|\+|−|×|\.|,|\)|.)$/.test(p[0]) ? one : wide(p[0]) * size * 0.86 + 1.1);
  if (k.right) x -= parts.reduce((s, p) => s + width(p) + gap, -gap);
  return parts.map((p) => {
    const w = width(p), at = x, mid = at + w / 2;
    x += w + gap;
    if (typeof p === 'string') return p === 'mixed' ? '' : text(p, at, y, ps, '', w);
    const t = p[0], frame = box(at, y - h / 2, w, h, h * 0.2, 'fill="none" stroke="#fff" stroke-width=".24"');
    if (t === 'frac') return frame + fraction(mid, y, h * 0.66);
    if (t === 'down') return `${frame}<path d="M${n2(mid - 0.75)} ${n2(y - 0.6)}h1.500l-.750 1.350z"/>`;
    if (t === ',') return `${frame}<circle cx="${n2(mid)}" cy="${n2(y)}" r=".34"/>`;
    if (/^(x²|d\/dx|∫dx|ab\/c)$/.test(t)) return frame + text(t === 'x²' ? 'x²' : t, mid, y, size * 1.05, `${MATH} font-style="italic" text-anchor="middle"`);
    return frame + text(t, mid, y, size, 'text-anchor="middle"', t.length > 2 ? w - 1.1 : 0);
  }).join('');
}
/** The fraction key: a solid bar of a numerator over an open denominator. */
const fraction = (x: number, y: number, h: number) => `${box(x - h * 0.3, y - h * 0.5, h * 0.6, h * 0.3, 0.05, '')}<path d="M${n2(x - h * 0.45)} ${n2(y)}h${n2(h * 0.9)}" stroke="#fff" stroke-width=".2"/>${box(x - h * 0.28, y + h * 0.2, h * 0.56, h * 0.3, 0.05, 'fill="none" stroke="#fff" stroke-width=".2"')}`;
const S = ['SHIFT'] as [string], M = ['MODE'] as [string];

// ── the shell, seen from inside ──
const lin = (id: string, v: string, ...s: [number, string, number][]) => `<linearGradient id="${id}" ${v}>${s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
function shell(h: number, d: string, detail: string, label: string, print: string) {
  return `<svg class="cvs" viewBox="0 0 100 ${h}"><defs>${lin('inx', 'x2="1" y2="0"', [0, '#000', 0.2], [0.012, '#fff', 0.3], [0.03, '#000', 0.34], [0.085, '#000', 0.3], [0.105, '#fff', 0.1], [0.14, '#fff', 0.02], [0.86, '#000', 0.02], [0.895, '#000', 0.12], [0.915, '#fff', 0.14], [0.97, '#000', 0.12], [0.988, '#fff', 0.26], [1, '#000', 0.25])}${lin('iny', 'x2="0" y2="1"', [0, '#fff', 0.1], [0.1, '#fff', 0.03], [0.6, '#000', 0], [0.93, '#000', 0.1], [0.965, '#fff', 0.12], [1, '#000', 0.4])}</defs>
    <path d="${d}" fill="var(--cv)"/><path d="${d}" fill="url(#grain)" opacity=".3"/><path d="${d}" fill="url(#inx)"/><path d="${d}" fill="url(#iny)"/>${detail}
    <path d="${d}" fill="none" stroke="#000" stroke-width=".5" opacity=".5"/><path d="${d}" fill="none" stroke="#fff" stroke-width=".4" opacity=".28" transform="translate(.8 .9) scale(.984 .991)"/>
    ${label}<g fill="#f4f5f7" ${SANS} font-weight="600">${print}</g></svg>`;
}
/** A line pressed into the plastic: dark on one side, light on the other. */
const dent = (d: string, w = 0.4) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" opacity=".16" transform="translate(0 .45)"/><path d="${d}" fill="none" stroke="#000" stroke-width="${w}" opacity=".5"/>`;
const round = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;

/** The maker's mark, Freaking Waves' FW, sunk into the plastic below the print: a shadow under its upper edge, light on its lower one. */
const FW = 'M0 0H196V47H50V118H163L180 171 203 134H241L272 184V0H324V249H242L218 197 193 249H149L118 167H50V249H0z';
function sunk(y: number, w = 9.5) {
  const k = w / 324, at = (dy: number) => `translate(${n2(50 - w / 2)} ${n2(y - 124.5 * k + dy)}) scale(${k.toFixed(5)})`, px = (v: number) => n2(v / k);
  const edge = (dy: number, c: string, wide: number, o: number) => `<path d="${FW}" transform="${at(dy)}" fill="none" stroke="${c}" stroke-width="${px(wide)}" opacity="${o}"/>`;
  // the floor keeps the colour of the cover: only the light on the edges tells that it is cut in
  return `<clipPath id="fwc"><path d="${FW}" transform="${at(0)}"/></clipPath>${edge(0.14, '#fff', 0.16, 0.26)}<path d="${FW}" transform="${at(0)}" fill="var(--cv)"/><path d="${FW}" transform="${at(0)}" fill="#000" opacity=".07"/><g clip-path="url(#fwc)">${edge(0.1, '#000', 0.5, 0.1)}${edge(0.06, '#000', 0.24, 0.26)}</g>`;
}

/** The ClassWiz covers: the bare shell. No photo of one was found, so there is nothing here but its shape and our mark. */
export const blankInside = (h: number, d: string) => shell(h, d, sunk(h - 21), '', '');

// ── fx-991ES PLUS ──
interface Rows { set: number[]; sub: number; con: [title: number, head: number, first: number, step: number]; conv: [title: number, head: number, first: number, step: number] }
const SYMBOL: Record<string, string> = { lcp: 'λ<tspan class="b">c,p</tspan>', lcn: 'λ<tspan class="b">c,n</tspan>', phi0: 'ϕ<tspan class="b">0</tspan>', c1: 'C<tspan class="b">1</tspan>', c2: 'C<tspan class="b">2</tspan>', c0: 'C<tspan class="b">0</tspan>' };
const symbol = (id: string, html: string) => (SYMBOL[id] ?? html.replace('<sub>', '<tspan class="b">').replace('</sub>', '</tspan>')).replace(/μ/g, '<tspan font-style="italic">μ</tspan>');
function esPrint(r: Rows, dash: string) {
  const L = 16.8, K = 47.700, k = { h: 3, one: 3, size: 2.35, gap: 0.3, plain: [2.15, 0.73] as [number, number] }, at = [L, 33.9, 51, 68.300];
  const rows: [string, number, Part[]][] = [
    ['Initializing the Calculator', 29.2, [S, ['9'], '(CLR)', ['3'], '(All)', ['='], '(Yes)']],
    [`MthIO${dash}MathO`, 20, [S, M, '(SETUP)', ['1'], '(MthIO)', ['1'], '(MathO)']],
    [`MthIO${dash}LineO`, 19, [S, M, '(SETUP)', ['1'], '(MthIO)', ['2'], '(LineO)']],
    ['LineIO', 8.6, [S, M, '(SETUP)', ['2'], '(LineIO)']],
    ['Contrast Setting', 17.4, [S, M, '(SETUP)', ['down'], ['6'], '(◀CONT▶)']],
    ['Improper Fraction', 20, [['frac']]],
    ['Mixed Fraction', 16.6, [S, ['frac'], 'mixed']],
  ];
  const mixY = r.set[7], list = (o: Rows['con'], head: string, cell: (i: number, x: number, y: number) => string) =>
    at.map((x) => text('No.', x, o[1], 2.5, 'font-weight="500"', 4.200) + text(head, x + 5.3, o[1], 2.5, 'font-weight="500"')).join('') +
    [32.300, 49.400, 66.700].map((x) => line(x, o[1] - 1.5, x, o[2] + 9 * o[3] + 1.6)).join('') +
    Array.from({ length: 40 }, (_, i) => cell(i, at[Math.floor(i / 10)], o[2] + (i % 10) * o[3])).join('');
  const no = (i: number, x: number, y: number) => text(String(i + 1).padStart(2, '0'), x, y, 2.9, 'font-weight="500"', 3.300);
  const title = (s: string, w: number, y: number, x: number, p: Part[]) => text(s, L - 0.2, y, 3.2, '', w) + keys(p, x, y, { ...k, size: 2.5, h: 3.1 });
  return text('Restoring Mode Default Settings', L, r.set[0], 2.7, '', 29.4) + text(`(COMP,Deg,Norm1,MthIO${dash}MathO)`, L, r.sub, 2.1, '', 29.4) + keys([S, ['9'], '(CLR)', ['1'], '(Setup)', ['='], '(Yes)'], K, (r.set[0] + r.sub) / 2, k) +
    rows.map(([s, w, p], i) => text(s, L, r.set[i + 1], 2.8, '', w) + keys(p, K, r.set[i + 1], k)).join('') +
    text('(', K + 11, mixY, 4.2, 'font-weight="400"') + box(K + 12.700, mixY - 0.55, 1.500, 1.1, 0.05, '') + fraction(K + 16, mixY, 3) + text(')', K + 17.700, mixY, 4.2, 'font-weight="400"') +
    title('Scientific Constants', 27, r.con[0], 46, [S, ['7'], '(CONST)', ['0'], ['1'], '~', ['4'], ['0']]) +
    list(r.con, 'Symbol', (i, x, y) => no(i, x, y) + text(symbol(CONSTS[i].id, CONSTS[i].html), x + 6.700, y, 3.1, `${SERIF} font-weight="700"`)) +
    title('Unit Conversions', 24, r.conv[0], 44, [S, ['8'], '(CONV)', ['0'], ['1'], '~', ['4'], ['0']]) +
    list(r.conv, 'Unit', (i, x, y) => {
      const s = `${CONVS[i].from}→${CONVS[i].to}`.replace(/\bL\b/, '<tspan font-style="italic">ℓ</tspan>');
      return no(i, x, y) + text(s, x + 4.600, y, 2.5, `${SERIF} font-weight="700"`, Math.min(i < 30 ? 10 : 11.4, wide(s.replace(/<[^>]*>/g, '')) * 2.5 * 0.92 + 1));
    });
}
const ES1_ROWS: Rows = { set: [32.900, 39.700, 44.100, 48.300, 52.500, 56.500, 60.700, 65], sub: 35.500, con: [71.400, 75.700, 79.700, 3.84], conv: [119.800, 124.300, 128.400, 4.4] };
const ES2_ROWS: Rows = { set: [32.700, 41.400, 45.100, 49, 53, 57, 62.900, 69], sub: 36.200, con: [76.300, 80.900, 85, 3.9], conv: [128, 132.200, 136.300, 4.5] };
export const es1Inside = (d: string) => shell(207, d,
  `<path d="${round(10, 7.500, 80, 9, 3)}" fill="#000" opacity=".16"/>${dent('M10 8.500V14.500Q10 16.500 13 16.500H87Q90 16.500 90 14.500V8.500')}${[15.500, 81.200].map((x) => dent(round(x, 18.700, 3.300, 7, 0.4))).join('')}${sunk(186)}`,
  `<path d="${round(13, 28.500, 75, 144.500, 1.5)}" fill="#1d2046" opacity=".55"/><path d="${round(13, 28.500, 75, 144.500, 1.5)}" fill="none" stroke="#fff" stroke-width=".2" opacity=".14"/>`, esPrint(ES1_ROWS, ' − '));
/** The ribs and marks that both second-edition covers have inside. */
const ribs = dent('M11 191.500Q18 190.300 27 191.500M73 191.500Q82 190.300 89 191.500', 0.8) + dent('M1.500 60H4.500M1.500 63H4.500M95.500 60H98.500M95.500 63H98.500M1.500 136H4.500M1.500 139H4.500M95.500 136H98.500M95.500 139H98.500', 0.5);
export const es2Inside = (d: string) => shell(211, d, dent(round(10, 5, 80, 16, 7.500), 0.6) + ribs + sunk(192),
  `<path d="${round(13.500, 26, 74.500, 154, 1.2)}" fill="var(--label,rgba(120,124,132,.16))"/><path d="${round(13.500, 26, 74.500, 154, 1.2)}" fill="none" stroke="#fff" stroke-width=".18" opacity=".16"/>`, esPrint(ES2_ROWS, ' - '));

// ── fx-100MS, second edition ──
const ms2Print = () => {
  const k = { h: 2.7, one: 2.8, size: 2.2, gap: 0.3 }, X = 48;
  return text('Mode Initialization', 17, 31.100, 2.7, '', 22) + text('(COMP,Deg,Norm1)', 17, 33.700, 2, '', 18.6) + text('Initializing the Calculator', 17, 36.900, 2.6, '', 27.4) + text('Contrast Setting', 17, 41, 2.7, '', 20) +
    keys([S, M, '(CLR)', ['2'], '(Mode)', ['=']], X, 31.500, k) + keys([S, M, '(CLR)', ['3'], '(All)', ['=']], X, 36.900, k) + keys([M, M, M, M], X, 41, k) + keys([M, M, ['2'], '(◀CONT▶)'], X, 44.500, k);
};
export const ms2Inside = (d: string) => shell(211, d,
  `${dent(round(10, 5, 80, 17.500, 8), 0.6)}${ribs}${dent('M14 52.500H37.500V199M69 52.500V199', 0.25)}${dent('M54 88a4 4 0 1 1-8 0a4 4 0 1 1 8 0zM54 176a4 4 0 1 1-8 0a4 4 0 1 1 8 0z', 0.3)}${dent(round(46.500, 128, 7, 24, 3.500), 0.35)}<text transform="translate(48.900 134) rotate(90)" font-size="3" ${SANS} fill="#000" opacity=".5">&gt;PS&lt;</text>${sunk(192)}`,
  `<path d="${round(14, 28, 72, 19.500, 1.6)}" fill="#000" opacity=".3"/>`, ms2Print());

// ── fx-100MS, first edition ──
const ms1Print = () => {
  const k = { h: 3.5, one: 3.4, size: 2.7, gap: 0.45 }, X = 18.6, R = 55.6, A = ['ALPHA'] as [string], C = ['CLR'] as [string], neg = ['(−)'] as [string];
  const head = (s: string, y: number, w: number) => text(s, X, y, 3.5, '', w), row = (p: Part[], y: number, x = X) => keys(p, x, y, k), end = (p: Part[], y: number) => keys(p, R, y, { ...k, right: true });
  const math = (s: string, x: number, y: number) => text(s, x, y, 3.3, `${MATH} font-style="italic"`);
  const show = (y: number, h: number, top: string, answer: string, mark = '', x = 57) => `${box(x, y - h / 2, 82.300 - x, h, 0.3, 'fill="#eceee9"')}<g fill="#17181c" font-weight="500">${text(top, x + 1.2, h > 7 ? y - 2 : y - 1, 2.5)}${text(answer, 81.500, h > 6.5 ? y + h / 2 - 1.8 : h > 5.300 ? y + 1 : y, 2.8, 'text-anchor="end"')}${mark ? `<path d="${mark === 'v' ? `M79.500 ${n2(y - 3)}h1.600l-.8 1.500z` : `M79.500 ${n2(y - 2.4)}h1.600l-.8-1.400zM79.500 ${n2(y - 2)}h1.600l-.8 1.400z`}"/>` : ''}</g>`;
  const rule = (y: number) => line(X - 0.6, y, 82.600, y), dot = (y: number) => `<circle cx="${X + 0.6}" cy="${y}" r=".32"/>`;
  return head('Mode Initialization', 23.600, 28.6) + text('(COMP, Deg, NORM1)', 48.700, 23.600, 2.7, '', 27) + row([S, C, ['2'], ['=']], 28.500) + rule(31.700) +
    head('Integration Calculations', 34.700, 38.6) + dot(39.200) + math('∫', X + 1.700, 39.200) + text('3', X + 3.900, 37.900, 1.9, MATH) + text('−2', X + 3, 40.900, 1.9, MATH) + math('(−x²+x+6)dx', X + 5.900, 39.200) +
    row([['∫dx'], neg, A, ['X'], ['x²'], ['+'], A, ['X'], ['+']], 43.700) + row([['6'], [','], neg, ['2'], [','], ['3'], [')'], ['=']], 47.900) + show(48.300, 4.900, '', '20.83333333', '', 56) + rule(51.800) +
    head('Differential Calculations', 54.700, 39.8) + dot(59) + math('d', X + 3, 57.500) + line(X + 2, 59.100, X + 6.300, 59.100, 0.22) + math('dx', X + 2.200, 60.700) + math('(−x²+x+6)', X + 6.900, 59) + text('x=4', X + 20.800, 60, 2.200, `${MATH} font-style="italic"`) +
    row([S, ['d/dx'], neg, A, ['X'], ['x²'], ['+'], A, ['X'], ['+']], 64.200) + row([['6'], [','], ['4'], [')'], ['=']], 68.400) + show(68.800, 4.900, '', '-7.', '', 56) + rule(72) +
    head('Solve Calculations', 75, 30) + dot(79.700) + math('y−', X + 1.700, 79.700) + text('1', X + 7.300, 77.900, 2.500, `${MATH} text-anchor="middle"`) + line(X + 6.200, 79.300, X + 8.400, 79.300, 0.2) + text('2', X + 7.300, 80.800, 2.500, `${MATH} text-anchor="middle"`) + math('×9.8×x²=0,  y=10', X + 9, 79.700) +
    row([A, ['Y'], ['−'], ['1'], ['ab/c'], ['2'], ['×'], ['9'], ['.'], ['8'], ['×']], 84) + row([A, ['X'], ['x²'], S, ['SOLVE']], 88.400) + show(88.700, 5.4, 'Y?', '0.') + end([['1'], ['0'], ['=']], 94.300) + show(94.300, 5.4, 'X?', '0.') + end([['1'], ['=']], 99.900) + show(99.900, 5.4, 'X?', '1.') + end([S, ['SOLVE']], 107.400) + show(107.400, 9, 'X=', '1.428571429') + rule(112.900) +
    head('Standard Deviation', 115.900, 31) + text('SD(', 52, 115.900, 3.4) + keys([M, M, ['1']], 58.300, 115.900, k) + text(')', 78.500, 115.900, 3.4) + dot(120.300) + text('Data 25,47,13', X + 1.400, 120.300, 2.9) +
    keys([S, C, ['Scl'], ['=']], 24.500, 124.900, k) + show(124.700, 8.800, 'n=', '3.') + ['25', '47', '13'].map((s, i) => keys([s, ['DT']], 24.500 + i * 10.200, 129.500, k)).join('') + show(133.800, 8.800, 'X1=', '25.', 'v') + dot(134.800) + text('Data Edit :', X + 1.400, 134.800, 2.9) + end([['down']], 134.800) +
    show(142.900, 8.800, 'Freq1=', '1.', 'x') + end([['down']], 143.500) + show(152, 8.800, 'X2=', '47.', 'x') + end([['down']], 152.600) + show(161.100, 8.800, 'X2=', '34.', 'x') + end(['34', ['=']], 161.900) +
    dot(168.500) + text('Mean :', X + 1.400, 168.500, 2.9) + keys([['AC'], S, ['S-VAR'], ['1'], '(x̄)', ['=']], X, 173, { ...k, gap: 0.3 }) + show(170.200, 8.800, 'x̄', '24.') + `<text transform="translate(85.500 172) rotate(-90)" font-size="2.300" font-weight="500">HA311172-4</text>`;
};
export const ms1Inside = (d: string) => shell(201, d, dent('M2.500 11.500Q7 11.800 10 10.500V8M97.500 11.500Q93 11.800 90 10.500V8', 0.9) + sunk(187),
  `<path d="${round(16.500, 18.500, 70.500, 159.500, 1.5)}" fill="#0c1226" opacity=".38"/><path d="${round(16.500, 18.500, 70.500, 159.500, 1.5)}" fill="none" stroke="#fff" stroke-width=".2" opacity=".18"/>`, ms1Print());
