// The bodies and slide covers, drawn from measurements of the real machines.
// One unit is a hundredth of the body's width, in the drawing and in the CSS.
import type { ModelId } from './models';
import { blankInside, es1Inside, es2Inside, ms1Inside, ms2Inside } from './inside';

export type Box = [cx: number, cy: number, w: number, h: number];
export interface Skin {
  h: number;
  lcd: [x: number, y: number, w: number, h: number];
  solar?: [x: number, y: number, w: number, h: number];
  at: Record<string, Box>;
  sci: { y: number[]; x: number[]; w: number; h: number };
  num: { y: number[]; x: number[]; w: number; h: number };
  svg: string;
  cover: string;
  /** the cover seen from inside, with its print on the machines that have one */
  inside: string;
  /** nothing is printed there */
  blank?: boolean;
}

// ── lettering ──
const STROKES: Record<string, [number, string]> = {
  C: [9, 'M9 0H2.500Q0 0 0 2.500V7.500Q0 10 2.500 10H9'], L: [8, 'M0 0V7.500Q0 10 2.500 10H8'], A: [9, 'M0 10V2.500Q0 0 2.500 0H6.500Q9 0 9 2.500V10M0 6H9'], Λ: [10, 'M0 10 5 0l5 10'],
  S: [9, 'M9 0H2.200Q0 0 0 2.500T2.200 5H6.800Q9 5 9 7.500T6.800 10H0'], W: [12, 'M0 0 3 10 6 0l3 10L12 0'], I: [0, 'M0 0V10'], Z: [9, 'M0 0H9L0 10H9'], V: [10, 'M0 0 5 10 10 0'],
  P: [9, 'M0 0H6.800Q9 0 9 2T6.800 5.500H0V10'], M: [12, 'M0 10V0L6 8.500 12 0V10'], N: [9, 'M0 10V0H6.500Q9 0 9 2.500V10'], T: [8, 'M0 0H8M4 0V10'], U: [9, 'M0 0V7.500Q0 10 2.500 10H6.500Q9 10 9 7.500V0'],
  R: [9, 'M0 10V0H6.800Q9 0 9 2.500T6.800 5.500H1M5.500 5.500 9 10'], '-': [5, 'M0 5H5'], '.': [1, 'M0 9.300h1v.9h-1z'],
};
/** Scales a letter's own coordinates, so its stroke keeps one thickness. */
const stretch = (d: string, sx: number, sy: number) => d.replace(/([MLHVQTZlhv])([^A-Za-z]*)/g, (_, c: string, n: string) => {
  let i = 0;
  return c + (n.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map((v) => (+v * (/[Hh]/.test(c) || (!/[Vv]/.test(c) && i++ % 2 === 0) ? sx : sy)).toFixed(2)).join(' ');
});
function even(t: string, x: number, y: number, w: number, h: number, c: string, sw: number, gap: number) {
  const k = w / ([...t].reduce((n, l) => n + STROKES[l][0] + gap, 0) - gap);
  let at = x;
  return `<g fill="none" stroke="${c}" stroke-width="${sw}">${[...t].map((l) => {
    const g = `<path d="${stretch(STROKES[l][1], k, h / 10)}" transform="translate(${at.toFixed(2)} ${y})"/>`;
    at += (STROKES[l][0] + gap) * k;
    return g;
  }).join('')}</g>`;
}
/** Words set in the squared lettering of the series names. */
function word(t: string, x: number, y: number, w: number, h: number, o: { c?: string; sw?: number; gap?: number; skew?: number } = {}) {
  const gap = o.gap ?? 4.5;
  let at = 0;
  const d = [...t].map((c) => {
    const [cw, p] = STROKES[c];
    const g = `<path d="${p}" transform="translate(${at.toFixed(1)})"/>`;
    at += cw + (c === '.' ? gap * 0.8 : gap);
    return g;
  });
  return `<g transform="translate(${x} ${y})${o.skew ? ` skewX(${-o.skew})` : ''} scale(${(w / (at - gap)).toFixed(4)} ${h / 10})" fill="none" stroke="${o.c ?? 'var(--plate)'}" stroke-width="${o.sw ?? 1.6}" stroke-linejoin="round">${d.join('')}</g>`;
}
const CASIO = '<path d="M15.300 3.900C15.300 1.700 13.500 1.400 11 1.400H5.500C2.600 1.400 1.500 2.300 1.500 5s1.100 3.600 4 3.600H11c2.500 0 4.300-.3 4.300-2.500"/><path d="M19 10 25.400 1.400h3.200L35 10M22.500 7.200h9"/><path d="M51 3.600C51 1.700 49.500 1.400 47 1.400h-5.200c-2.700 0-4 .5-4 1.900S39 4.900 41.800 5H47c3 .1 4.300.5 4.300 1.900S50 8.600 47 8.600h-5.400c-2.500 0-4.100-.3-4.100-2.200"/><path d="M56 0v10"/><path d="M64.800 1.400H71c2.900 0 4 .9 4 3.600s-1.100 3.600-4 3.600h-6.200c-2.900 0-4-.9-4-3.600s1.100-3.600 4-3.600z"/>';
const logo = (x: number, y: number, w: number, c = 'var(--plate)', sw = 2.8) => `<g transform="translate(${x} ${y}) scale(${(w / 76.5).toFixed(4)} ${((w / 76.5) * 1.35).toFixed(4)})" fill="none" stroke="${c}" stroke-width="${sw}">${CASIO}</g>`;
const dotted = new Map<number, string>();
/** The CASIO sign the display shows for a moment when it is switched off, in the dots of a display that is `cols` dots wide. */
export function goodbye(cols: number) {
  let d = dotted.get(cols);
  if (d !== undefined) return d;
  const rows = Math.round(cols / 3.05), w = Math.round(cols * 0.555), h = w / 4.9, x0 = Math.round(cols * 0.215), y0 = Math.round((rows - h) / 2);
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, k = 4;
  (c.width = cols * k), (c.height = rows * k);
  const p = new Path2D();
  for (const m of CASIO.matchAll(/ d="([^"]+)"/g)) p.addPath(new Path2D(m[1]), new DOMMatrix([(w * k) / 76.5, 0, 0, (h * k) / 10, x0 * k, y0 * k]));
  g.lineWidth = (w / 25) * k;
  // the feet of the A end flat on the line
  g.save(), g.beginPath(), g.rect(0, y0 * k, c.width, Math.round(h) * k), g.clip(), g.stroke(p), g.restore();
  // the small ® at its foot
  if (cols > 100) ['.###.', '#...#', '#.#.#', '#...#', '.###.'].forEach((r, y) => [...r].forEach((v, x) => v === '#' && g.fillRect((x0 + w + x) * k, (Math.round(y0 + h) - 5 + y) * k, k, k)));
  const px = g.getImageData(0, 0, c.width, c.height).data;
  const lit = (x: number, y: number) => { let n = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) n += px[((y * k + j) * c.width + x * k + i) * 4 + 3]; return n > 255 * k * k * 0.5; };
  let path = '';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (lit(x, y)) { const s = x; while (x < cols && lit(x, y)) x++; path += `M${s} ${y}h${x - s}v1h${s - x}z`; }
  dotted.set(cols, (d = `<svg class="bye" viewBox="0 0 ${cols} ${rows}" aria-hidden="true"><path d="${path}" shape-rendering="crispEdges"/></svg>`));
  return d;
}
const txt = (t: string, x: number, y: number, s: number, o = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="var(--plate)" ${o}>${t}</text>`;
const wide = (w: number) => `textLength="${w}" lengthAdjust="spacingAndGlyphs"`;
const MATH = `font-family="CalcMath,'Times New Roman',serif" font-style="italic" font-weight="600"`;

// ── materials ──
const stops = (...s: [number, string, number?][]) => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
const lin = (id: string, v: [number, number, number, number], ...s: [number, string, number?][]) => `<linearGradient id="${id}" x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}">${stops(...s)}</linearGradient>`;
/** Plastic grain as one small ready-made picture. A live SVG filter looks the
    same but is worked out again on every repaint, which slow phones feel. */
function noise(size: number, blur: number, a: number) {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = size;
  const n = size * size, d = g.createImageData(size, size);
  let v = Float32Array.from({ length: n }, () => Math.random() - 0.5);
  for (let k = 0; k < blur; k++) v = v.map((_, i) => {
    const y = Math.floor(i / size), x = i % size, l = (x + size - 1) % size, r = (x + 1) % size, u = ((y + size - 1) % size) * size, w = ((y + 1) % size) * size;
    return (v[i] * 2 + v[y * size + l] + v[y * size + r] + v[u + x] + v[w + x]) / 6;
  });
  const top = v.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;
  for (let i = 0; i < n; i++) {
    const x = v[i] / top;
    d.data.fill(x > 0 ? 255 : 0, i * 4, i * 4 + 3);
    d.data[i * 4 + 3] = Math.abs(x) * 255 * a;
  }
  g.putImageData(d, 0, 0);
  return c.toDataURL();
}
/** The fine bumps a mould leaves on satin plastic, lit from the top left: every bump has a pale side and a dark one,
    which is what makes the surface read as matt instead of polished. */
function relief(size: number, blur: number, a: number) {
  const n = size * size, lit = new Float32Array(n), wrap = (i: number) => (i + size) % size;
  let v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.random() - 0.5;
  for (let k = 0; k < blur; k++) {
    const w = new Float32Array(n);
    for (let y = 0, i = 0; y < size; y++) {
      const u = wrap(y - 1) * size, m = y * size, d = wrap(y + 1) * size;
      for (let x = 0; x < size; x++, i++) {
        const l = wrap(x - 1), r = wrap(x + 1);
        w[i] = (v[i] * 4 + 2 * (v[m + l] + v[m + r] + v[u + x] + v[d + x]) + v[u + l] + v[u + r] + v[d + l] + v[d + r]) / 16;
      }
    }
    v = w;
  }
  for (let y = 0, i = 0; y < size; y++) {
    const u = wrap(y - 1) * size, d = wrap(y + 1) * size;
    for (let x = 0; x < size; x++, i++) lit[i] = v[d + wrap(x + 1)] - v[u + wrap(x - 1)];
  }
  const mean = Math.sqrt(lit.reduce((m, x) => m + x * x, 0) / lit.length) || 1;
  return { size, px: (i: number) => { const x = lit[i] / mean / 2.5; return [x > 0 ? 255 : 0, Math.min(1, Math.abs(x)) * 255 * a]; } };
}
const picture = (t: { size: number; px: (i: number) => number[] }) => {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, d = g.createImageData(t.size, t.size);
  c.width = c.height = t.size;
  for (let i = 0; i < t.size * t.size; i++) {
    const [tone, alpha] = t.px(i);
    d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = tone;
    d.data[i * 4 + 3] = alpha;
  }
  g.putImageData(d, 0, 0);
  return c;
};
const grain = (size: number, blur: number, a: number) => (typeof document === 'undefined' ? '' : picture(relief(size, blur, a)).toDataURL());
/** The woven cloth on the case of the CW: threads over and under, no two quite the same shade. */
const cloth = () => {
  if (typeof document === 'undefined') return '';
  const n = 60, t = 4, size = n * t, up = Array.from({ length: n * n }, () => Math.random()), warp = Array.from({ length: n }, () => Math.random()), weft = Array.from({ length: n }, () => Math.random());
  return picture({ size, px: (i) => {
    const x = i % size, y = Math.floor(i / size), cx = Math.floor(x / t), cy = Math.floor(y / t), over = (cx + cy) % 2 === 0;
    const across = over ? x % t : y % t, along = over ? y % t : x % t;
    // each thread is round: lit on one side, dark where it dives under the next
    const v = (over ? warp[cx] : weft[cy]) * 0.5 + up[cy * n + cx] * 0.5 - 0.42 + (across === 1 ? 0.3 : across === 3 ? -0.55 : 0) + (along === 0 ? -0.3 : 0);
    return [v > 0 ? 255 : 0, Math.min(1, Math.abs(v)) * (v > 0 ? 80 : 150)];
  } }).toDataURL();
};
/** What use leaves behind, as one still picture laid over keys and body: dark specks and
    hair scratches show on the pale keys, pale ones on the dark keys and on the print. */
const wear = (dust: boolean) => {
  if (typeof document === 'undefined') return '';
  const n = 480, c = document.createElement('canvas'), g = c.getContext('2d')!;
  let s = dust ? 77 : 20;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  c.width = c.height = n;
  const dots = (count: number, rgb: string, a: number, size: number) => {
    for (let i = 0; i < count; i++) {
      g.fillStyle = `rgba(${rgb},${(a * (0.35 + r() * 0.65)).toFixed(2)})`;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 0.5 + r() ** 3 * size, 0.5 + r() ** 3 * size, r() * 3, 0, 7);
      g.fill();
    }
  };
  const hairs = (count: number, rgb: string, a: number, long: number, w: number) => {
    for (let i = 0; i < count; i++) {
      const x = r() * n, y = r() * n, t = r() * 6.3, l = long * (0.3 + r() * 0.7), b = (r() - 0.5) * l * 0.4;
      g.strokeStyle = `rgba(${rgb},${(a * (0.4 + r() * 0.6)).toFixed(2)})`;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (Math.cos(t) * l) / 2 - Math.sin(t) * b, y + (Math.sin(t) * l) / 2 + Math.cos(t) * b, x + Math.cos(t) * l, y + Math.sin(t) * l);
      g.stroke();
    }
  };
  if (dust) {
    dots(70, '225,220,205', 0.24, 1.3);
    hairs(12, '235,235,230', 0.09, 40, 0.7);
  } else {
    for (let i = 0; i < 9; i++) {
      const x = 60 + r() * 360, y = 60 + r() * 360, q = 25 + r() * 35, f = g.createRadialGradient(x, y, 0, x, y, q);
      f.addColorStop(0, 'rgba(120,104,70,.06)');
      f.addColorStop(1, 'rgba(120,104,70,0)');
      g.fillStyle = f;
      g.fillRect(x - q, y - q, q * 2, q * 2);
    }
    dots(60, '58,48,34', 0.34, 1.4);
    hairs(12, '60,55,48', 0.14, 34, 0.7);
    hairs(3, '52,48,110', 0.22, 18, 1); // a pen that slipped
    dots(80, '240,238,230', 0.24, 1.2);
    hairs(16, '245,245,240', 0.11, 36, 0.7);
    g.drawImage(picture(relief(n, 0, 0.05)), 0, 0);
  }
  return c.toDataURL();
};
// one rule, not a variable: a variable this long would be copied into the style of every key
let worn = '';
export const wearCss = () => (worn ||= `.dev :is(.sk, .nk) .cap::after { background-image: url(${wear(false)}); }`);
/** The engraving on the EX body: rhombs fitted together like stacked cubes, each ruled in its own direction. */
const weave = (() => {
  const a = 1.5, w = a * Math.sqrt(3), n = 6, f = (v: number) => v.toFixed(2);
  let light = '', dark = '';
  const rule = (x: number, y: number, ux: number, uy: number, vx: number, vy: number) => {
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, d = `M${f(x + ux * k)} ${f(y + uy * k)}l${f(vx)} ${f(vy)}`;
      if (i % 2) light += d;
      else dark += d;
    }
  };
  for (const [cx, cy] of [[w / 2, a], [0, a * 2.5], [w, a * 2.5], [w / 2, -a * 2 + a * 0], [w / 2, a * 4]]) {
    rule(cx, cy, w / 2, -a / 2, 0, a); // right side, ruled upright
    rule(cx, cy, 0, a, -w / 2, -a / 2); // left side, ruled down to the left
    rule(cx, cy, -w / 2, -a / 2, w / 2, -a / 2); // top, ruled up to the right
  }
  return `<pattern id="weave" patternUnits="userSpaceOnUse" width="${f(w)}" height="${a * 3}"><path d="${dark}" stroke="#000" stroke-width=".17" opacity=".55"/><path d="${light}" stroke="#fff" stroke-width=".13" opacity=".15"/></pattern>`;
})();
const COMMON = `
  <pattern id="grain" patternUnits="userSpaceOnUse" width="19" height="19"><image href="${grain(256, 1, 0.24)}" width="19" height="19"/></pattern>
  <pattern id="hide" patternUnits="userSpaceOnUse" width="26" height="26"><image href="${noise(150, 1, 0.3)}" width="26" height="26"/></pattern>
  <pattern id="cloth" patternUnits="userSpaceOnUse" width="30" height="30"><image href="${cloth()}" width="30" height="30"/></pattern>
  ${weave}
  <pattern id="dust" patternUnits="userSpaceOnUse" width="48" height="48"><image href="${wear(true)}" width="48" height="48"/></pattern>
  ${lin('round', [0, 0, 1, 0], [0, '#000', 0.5], [0.025, '#fff', 0.2], [0.07, '#fff', 0.02], [0.93, '#fff', 0], [0.975, '#fff', 0.12], [1, '#000', 0.55])}
  ${lin('fall', [0, 0, 0, 1], [0, '#fff', 0.16], [0.05, '#fff', 0.03], [0.5, '#fff', 0], [0.93, '#000', 0.05], [1, '#000', 0.4])}
  ${lin('pillx', [0, 0, 1, 0], [0, '#000', 0.3], [0.012, '#fff', 0.13], [0.03, '#fff', 0.1], [0.075, '#fff', 0], [0.93, '#fff', 0], [0.972, '#fff', 0.07], [0.988, '#fff', 0.09], [1, '#000', 0.35])}
  ${lin('pilly', [0, 0, 0, 1], [0, '#000', 0.2], [0.006, '#fff', 0.15], [0.022, '#fff', 0.15], [0.065, '#fff', 0.02], [0.3, '#fff', 0], [0.955, '#fff', 0], [0.982, '#fff', 0.11], [0.99, '#fff', 0.07], [1, '#000', 0.4])}
  ${lin('sheen', [0, 0, 1, 1], [0, '#fff', 0.2], [0.34, '#fff', 0.045], [0.345, '#fff', 0], [1, '#fff', 0.03])}
  ${lin('cell', [0, 0, 1, 1], [0, 'var(--sol1, #6d6353)'], [0.45, 'var(--sol2, #5b5245)'], [1, 'var(--sol3, #494136)'])}
  <radialGradient id="foot" cx=".38" cy=".3" r=".75">${stops([0, '#fff', 0.5], [0.45, '#fff', 0.06], [0.75, '#000', 0.28], [1, '#000', 0])}</radialGradient>`;
const defs = (s: string) => `<defs>${COMMON}${s}</defs>`;
const solid = (d: string, fill: string, grain = 'grain', a = 0.5) => `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#${grain})" opacity="${a}"/>`;
const rr = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;
/** Four cells behind one frosted window, parted by fine light lines, sunk in a deep black well. */
const solarSvg = ([x, y, w, h]: number[], rim = '#fff') => `<path d="${rr(x - 1, y - 1.1, w + 2, h + 2, 2.4)}" fill="#030404"/><path d="${rr(x - 0.75, y - 0.3, w + 1.5, h + 1.25, 2.1)}" fill="none" stroke="${rim}" stroke-width=".3" opacity=".42"/>
    <path d="${rr(x, y, w, h, 1.6)}" fill="url(#cell)"/><path d="${rr(x, y, w, h, 1.6)}" fill="url(#hide)" opacity=".32"/>${[1, 2, 3].map((i) => `<path d="M${x + (w * i) / 4} ${y}v${h}" stroke="var(--soll,#e3dcc6)" stroke-width=".2" opacity=".62"/>`).join('')}
    <path d="M${x + 0.4} ${y + h}V${y + 1.6}q0-1.2 1.2-1.2H${x + w - 0.6}" fill="none" stroke="#000" stroke-width="1" opacity=".3"/><path d="${rr(x, y, w, h, 1.6)}" fill="none" stroke="#000" stroke-width=".35" opacity=".75"/>`;
const svg = (h: number, inner: string, cls = 'case') => `<svg class="${cls}" viewBox="0 0 100 ${h}" aria-hidden="true">${inner}</svg>`;

// ── slide covers ──
const foot = (x: number, y: number, r = 2) => `<circle cx="${x + 0.25}" cy="${y + 0.5}" r="${r * 1.15}" fill="#000" opacity=".22"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#foot)"/>`;
const embossed = (x: number, y: number, w: number) => `<g opacity=".55">${logo(x, y + 0.22, w, '#fff', 2.6)}</g>${logo(x, y - 0.12, w, 'rgba(0,0,0,.75)', 2.6)}${logo(x, y + 0.03, w, 'var(--cv)', 2.2)}`;
function cover(h: number, d: string, feet: [number, number][], o: { logo?: [number, number, number]; hide?: boolean; ridge?: string } = {}) {
  return svg(h, `<path d="${d}" fill="var(--cv)"/><path d="${d}" fill="url(#${o.hide ? 'cloth' : 'grain'})" opacity="${o.hide ? 0.85 : 0.6}"/>
    <path d="${d}" fill="url(#cvx)"/><path d="${d}" fill="url(#cvy)"/>${o.ridge ?? ''}
    <path d="${d}" fill="none" stroke="#000" stroke-width=".5" opacity=".4"/><path d="${d}" fill="none" stroke="#fff" stroke-width=".35" opacity=".3" transform="translate(.55 .6) scale(.989 .994)"/>
    ${feet.map(([x, y]) => foot(x, y)).join('')}${o.logo ? embossed(...o.logo) : ''}`, 'cvs').replace('<path', `<defs>${lin('cvx', [0, 0, 1, 0], [0, '#000', 0.45], [0.05, '#000', 0.12], [0.11, '#fff', 0.2], [0.2, '#fff', 0.05], [0.8, '#000', 0], [0.9, '#fff', 0.08], [0.95, '#000', 0.14], [1, '#000', 0.5])}${lin('cvy', [0, 0, 0, 1], [0, '#fff', 0.26], [0.02, '#fff', 0.1], [0.3, '#fff', 0.05], [0.75, '#000', 0.06], [0.975, '#000', 0.16], [1, '#000', 0.45])}</defs><path`);
}
/** The tongue at the top of the CW's case: grained, with a row of small dents like a seam. */
const TONGUE = 'M26.800 8.600C28.300 6.800 29.500 5.200 29.800 3.400L30.200 .7Q30.300 0 31 0H69Q69.700 0 69.800 .7L70.200 3.400C70.500 5.200 71.700 6.800 73.200 8.600Z';
const seam = (y: number) => Array.from({ length: 13 }, (_, i) => 33.2 + i * 2.8).map((x) => `<ellipse cx="${x}" cy="${y}" rx=".62" ry=".5" fill="#000" opacity=".75"/><path d="M${x - 0.55} ${y + 0.35}q.55 .5 1.100 0" fill="none" stroke="#fff" stroke-width=".26" opacity=".6"/>`).join('');
export const tongue = () => `<svg class="tng" viewBox="0 0 100 8" aria-hidden="true"><path d="${TONGUE}" fill="var(--cv)"/><path d="${TONGUE}" fill="url(#cloth)" opacity=".85"/><path d="M26.800 8.600C28.300 6.800 29.500 5.200 29.800 3.400L30.200 .7 31.600 .7 31.300 4C31 6 30.400 7.400 29.600 8.600ZM73.200 8.600C71.700 6.800 70.500 5.200 70.200 3.400L69.800 .7 68.400 .7 68.700 4C69 6 69.600 7.400 70.400 8.600Z" fill="#000" opacity=".4"/><path d="M30.600 .35H69.400" stroke="#fff" stroke-width=".4" opacity=".3"/>${seam(4.7)}<path d="M29 7.400H71L73.200 8.600H26.800Z" fill="#000" opacity=".35"/></svg>`;
/** Cases that grip the middle of both ends and leave the corners free. */
const gripped = (H: number) => `M8 6.500H24C29 6.500 29.500 4.500 30.500 2Q31.300 -.6 34 -.6H66Q68.700 -.6 69.500 2C70.500 4.500 71 6.500 76 6.500H92Q100.500 6.500 100.500 15V${H - 15}Q100.500 ${H - 6.5} 92 ${H - 6.5}H76C71 ${H - 6.5} 70.500 ${H - 4.5} 69.500 ${H - 2}Q68.700 ${H + 0.6} 66 ${H + 0.6}H34Q31.300 ${H + 0.6} 30.500 ${H - 2}C29.500 ${H - 4.5} 29 ${H - 6.5} 24 ${H - 6.5}H8Q-.5 ${H - 6.5} -.5 ${H - 15}V15Q-.5 6.500 8 6.500Z`;

/** The covers of the two ClassWiz models, plain on the inside. */
const exLid = 'M12 .8Q50-1.600 88 .8Q97.500 2 97.800 12V46C97.800 52 100.600 52 100.600 59V202Q100.300 213 90 215Q50 219.800 10 215Q-.3 213-.6 202V59C-.6 52 2.200 52 2.200 46V12Q2.500 2 12 .8Z';
const cwLid = gripped(210).replace('Q31.300 -.6 34 -.6H66Q68.700 -.6 69.500 2', 'L30.900 -6.700Q31 -7.400 31.700 -7.400H68.300Q69 -7.400 69.100 -6.700L69.500 2');

// ── fx-100MS, first edition ──
const ms1Body = 'M3 1.900Q50-1.600 97 1.900Q100 2.200 100 5.500C100 40 99.800 50 98.800 68C98 88 99.200 110 99 128L97.400 192.500Q97.300 197 93 197.800Q50 203.200 7 197.800Q2.700 197 2.600 192.500L1 128C.8 110 2 88 1.200 68C.2 50 0 40 0 5.500Q0 2.200 3 1.900Z';
const ms1Panel = 'M3.500 2.300Q50-1 96.500 2.300C97 26 96.500 40 93.400 60Q92.600 65.200 89 65.800L66 68.900Q62.500 69.300 59.500 67.200Q50 61.600 40.500 67.200Q37.500 69.300 34 68.900L11 65.800Q7.400 65.200 6.600 60C3.500 40 3 26 3.500 2.300Z';
/** Its cover, from a photo: a flat face between two sloped sides, no feet, and a thumb hollow under a sharp edge with CASIO inside. */
const ms1Lid = 'M4.500 1.300Q50-2.200 95.500 1.300Q100.700 1.900 100.700 7C100.600 40 99.500 60 99.400 100C99.300 130 99 160 98.200 192Q97.900 198 92.500 198.700Q50 204 7.500 198.700Q2.100 198 1.800 192C1 160 .7 130 .6 100C.5 60-.6 40-.7 7Q-.7 1.900 4.500 1.300Z';
const slope = (d: string, x: string, dark: number) => `<path d="${d}" fill="url(#lid${x})"/><path d="${d}" fill="#000" opacity="${dark}"/>`;
const hollow = 'M21.700 30.200H78.300C76.600 32.500 77 37.500 73.500 41.500C70.500 45 61 46.400 50 46.400C39 46.400 29.500 45 26.500 41.500C23 37.500 23.400 32.500 21.700 30.200Z';
const ms1Cover = svg(201, `<defs>${lin('lidf', [0, 0, 0, 1], [0, '#000', 0.1], [0.3, '#000', 0], [0.55, '#fff', 0.06], [0.8, '#fff', 0.15], [1, '#fff', 0.07])}${lin('lidl', [0, 0, 0, 1], [0, '#fff', 0.05], [0.2, '#fff', 0.24], [0.42, '#fff', 0.12], [0.7, '#fff', 0], [1, '#fff', 0])}${lin('lidr', [0, 0, 0, 1], [0, '#fff', 0.05], [1, '#fff', 0.02])}${lin('lidh', [0, 0, 0, 1], [0, '#000', 0.62], [0.35, '#000', 0.4], [1, '#000', 0.04])}</defs>
    <path d="${ms1Lid}" fill="var(--cv)"/><path d="${ms1Lid}" fill="url(#grain)" opacity=".22"/><path d="${ms1Lid}" fill="url(#lidf)"/>
    ${slope('M4.500 1.300L7 1.100C8 30 10.600 60 10.600 96C10.600 130 11.600 170 12 199.200L7.500 198.700Q2.100 198 1.800 192C1 160 .7 130 .6 100C.5 60-.6 40-.7 7Q-.7 1.900 4.500 1.300Z', 'l', 0.2)}
    ${slope('M95.500 1.300L93 1.100C92 30 89.400 60 89.400 96C89.400 130 88.400 170 88 199.200L92.500 198.700Q97.900 198 98.200 192C99 160 99.300 130 99.400 100C99.500 60 100.600 40 100.700 7Q100.700 1.900 95.500 1.300Z', 'r', 0.34)}
    <path d="M7 1.100C8 30 10.600 60 10.600 96C10.600 130 11.600 170 12 199.200M93 1.100C92 30 89.400 60 89.400 96C89.400 130 88.400 170 88 199.200" fill="none" stroke="#fff" stroke-width=".9" opacity=".05"/>
    <path d="${hollow}" fill="url(#lidh)"/><path d="M78.300 30.200C76.600 32.500 77 37.500 73.500 41.500C70.500 45 61 46.400 50 46.400C39 46.400 29.500 45 26.500 41.500C23 37.500 23.400 32.500 21.700 30.200" fill="none" stroke="#fff" stroke-width=".3" opacity=".16"/>
    <path d="M21.400 29.700H78.600" stroke="#000" stroke-width=".5" opacity=".5"/><path d="M21.600 30.150H78.400" stroke="#fff" stroke-width=".42" stroke-linecap="round" opacity=".62"/>
    ${embossed(35.5, 35.400, 29)}
    <path d="M1.800 191Q2.100 198 7.500 198.700Q50 204 92.500 198.700Q97.900 198 98.200 191Q97 196.400 92 197Q50 202 8 197Q3 196.400 1.800 191Z" fill="#fff" opacity=".12"/>
    <path d="${ms1Lid}" fill="none" stroke="#000" stroke-width=".5" opacity=".5"/><path d="M1 6Q1.300 3 5 2.500Q50-.9 95 2.500Q98.700 3 99 6" fill="none" stroke="#fff" stroke-width=".35" opacity=".28"/>`, 'cvs');
const MS1: Skin = {
  h: 201, lcd: [8.9, 32.6, 81.3, 24.6],
  at: { shift: [12.6, 76.2, 11, 6.8], alpha: [25.8, 77.5, 11, 6.8], menu: [73.2, 77.5, 11, 6.8], on: [86.6, 76.4, 11, 6.8], disc: [49.6, 81, 28, 23.8] },
  sci: { y: [91.7, 103.9, 116, 128.2], x: [13.9, 28.1, 42.2, 56.4, 70.7, 84.9], w: 11.2, h: 7 },
  num: { y: [143.9, 158.6, 173.3, 188], x: [15.2, 32.4, 49.3, 66.6, 83.6], w: 14, h: 9.6 },
  svg: svg(201, defs(`${lin('m1b', [0, 0, 0, 1], [0, '#4d5259'], [0.36, '#3e434a'], [1, '#33373d'])}${lin('m1p', [0, 0, 0, 1], [0, '#1b1c1f'], [0.05, '#08090a'], [0.8, '#050506'], [1, '#121315'])}`) + `
    ${solid(ms1Body, 'url(#m1b)', 'grain', 0.6)}<path d="${ms1Body}" fill="url(#dust)"/>
    <path d="M0 5C0 40 .2 50 1.200 68C2 88 .8 110 1 128L2.600 192.500Q2.700 197 7 197.800L9 198C7.500 170 7.200 120 7.200 88C7.200 60 3.300 40 3.300 2Q0 2.200 0 5Z" fill="#000" opacity=".2"/><path d="M100 5C100 40 99.800 50 98.800 68C98 88 99.200 110 99 128L97.400 192.500Q97.300 197 93 197.800L91 198C92.500 170 92.800 120 92.800 88C92.800 60 96.700 40 96.700 2Q100 2.200 100 5Z" fill="#000" opacity=".3"/>
    <path d="M7.200 72C7.200 120 7.500 170 9 197.500" fill="none" stroke="#fff" stroke-width=".3" opacity=".16"/><path d="${ms1Body}" fill="url(#round)" opacity=".7"/><path d="M4 196Q50 204 96 196L93 197.800Q50 203.200 7 197.800Z" fill="#000" opacity=".4"/>
    <path d="${ms1Panel}" fill="#000" transform="translate(0 .7)" opacity=".55"/><path d="${ms1Panel}" fill="url(#m1p)"/><path d="${ms1Panel}" fill="none" stroke="#c9d2da" stroke-width=".35" opacity=".5"/><path d="${ms1Panel}" fill="url(#sheen)" opacity=".55"/>
    <path d="${rr(8.5, 32.2, 82.1, 25.4, 0.6)}" fill="#7c8a86"/>
    ${logo(8.7, 9.5, 20.6, '#c4c8cc')}<g font-family="CalcClassic,sans-serif" font-weight="600">${txt('SCIENTIFIC CALCULATOR', 38.4, 13.1, 2.7, wide(31.5) + ' style="fill:#dfe2e4"')}</g>${txt('fx-100MS', 72, 13.6, 5.4, `${MATH} ${wide(18.3)} style="fill:#e9ebec"`)}
    ${word('S-V.P.Λ.M.', 33.6, 23.7, 32.4, 3.3, { c: '#4b98a6', sw: 2.6 })}`),
  cover: ms1Cover, inside: ms1Inside(ms1Lid),
};

/** The replay key of the first fx-100MS: one flat oval with raised letters and arrows, and a slope cut into each lower side. */
const mould = (d: (o: string) => string) => d('transform="translate(1 1.6)" fill="none" stroke="#fff" stroke-width="2.4"') + d('fill="#d9dae2" stroke="#83858f" stroke-width="1.5"');
export const REPLAY = `<svg viewBox="0 0 280 238" aria-hidden="true"><defs>${lin('rpl', [0, 0, 1, 0], [0, '#b3b5bf'], [1, '#cfd0d8'])}${lin('rpr', [0, 0, 1, 0], [0, '#c9cad3'], [1, '#aeb0ba'])}</defs>
  <path d="M9 161Q52 170 72 223A140 119 0 0 1 9 161Z" fill="url(#rpl)"/><path d="M271 161Q228 170 208 223A140 119 0 0 0 271 161Z" fill="url(#rpr)"/><path d="M9 161Q52 170 72 223M271 161Q228 170 208 223" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>
  ${mould((o) => `<path d="M142 17 150.500 34H133.500ZM140 221 131.500 205H148.500ZM18 107 34 99V115ZM262 107 246 99V115Z" stroke-linejoin="round" ${o}/>`)}
  <g font-family="CalcClassic,sans-serif" font-weight="700" stroke-linejoin="round">${mould((o) => `<text x="99" y="84" font-size="29" textLength="82" lengthAdjust="spacingAndGlyphs" ${o}>COPY</text>`).replace('#d9dae2', '#dccfb4')}${mould((o) => `<text x="78" y="134" font-size="35" textLength="124" lengthAdjust="spacingAndGlyphs" ${o}>REPLAY</text>`).replace('#d9dae2', '#c3c5ce')}</g></svg>`;

// ── fx-991ES PLUS, first edition ──
const es1Rail = 'M14 .7Q50-.7 86 .7Q96 1.200 97.400 11C99 40 100 90 100 125C100 150 99.400 168 98.400 178Q96 193 84 199.500Q50 211.500 16 199.500Q4 193 1.600 178C.6 168 0 150 0 125C0 90 1 40 2.600 11Q4 1.200 14 .7Z';
/** Its cover, from a photo: narrow above, a shoulder at the waist, and two long creases that follow it down. */
const es1Lid = 'M15 1.200Q50-1.600 85 1.200Q94 2 94.800 11C96 40 96.600 60 96.800 76C97 85 100.600 90 100.600 104C100.800 130 100.200 160 98.600 178Q96 193 84 199.500Q50 211.500 16 199.500Q4 193 1.400 178C-.2 160-.8 130-.6 104C-.6 90 3 85 3.200 76C3.400 60 4 40 5.200 11Q6 2 15 1.200Z';
const creases = ['#fff" opacity=".1" transform="translate(.4 0)', '#000" opacity=".26'].map((c) => `<path d="M16.500 19C16 46 17.500 66 21.500 88C25.500 110 27.500 132 26.500 180M83.500 19C84 46 82.500 66 78.500 88C74.500 110 72.500 132 73.500 180" fill="none" stroke-width=".4" stroke-linecap="round" stroke="${c}"/>`).join('');
const es1Top = 'M14 2.400Q50 1 86 2.400Q94.600 2.800 95.600 11.500C96.800 34 96.800 55 95.600 72Q94.600 82.600 86 84.800L71 86.300Q66.500 86.800 63.500 91Q50 106 36.500 91Q33.500 86.800 29 86.300L14 84.800Q5.400 82.600 4.400 72C3.200 55 3.200 34 4.400 11.500Q5.400 2.800 14 2.400Z';
const es1Face = 'M4.300 60C4.600 84 6.600 104 7.300 128C8 150 7.800 168 8.400 178Q10 192.500 21 197Q50 206.500 79 197Q90 192.500 91.600 178C92.200 168 92 150 92.700 128C93.400 104 95.400 84 95.700 60Z';
const ES1: Skin = {
  h: 207, lcd: [11, 30.6, 77.6, 31.2], solar: [45.6, 8, 41, 15.2],
  at: { shift: [13.7, 78.2, 12, 9.8], alpha: [27.6, 80, 11.8, 9.6], menu: [70.4, 80.3, 11.8, 9.6], on: [84.5, 78.6, 12, 9.8], disc: [49.3, 85, 25.6, 25] },
  sci: { y: [94.7, 106.9, 118.6, 130.3], x: [14, 27.9, 41.8, 55.8, 69.6, 83.4], w: 12.1, h: 7.6 },
  num: { y: [144.2, 158.6, 173, 187.4], x: [15, 31.6, 48.3, 65, 81.8], w: 14.5, h: 9.9 },
  svg: svg(207, defs(`${lin('e1r', [0, 0, 1, 0], [0, '#15161f'], [0.025, '#41435a'], [0.07, '#2a2c3d'], [0.93, '#27293a'], [0.975, '#3c3e54'], [1, '#111219'])}${lin('e1t', [0, 0, 0, 1], [0, '#ebe9e3'], [0.05, '#c4c1b9'], [0.5, '#b7b4ab'], [1, '#c9c6be'])}${lin('e1f', [0, 0, 0, 1], [0, '#b0ada4'], [0.55, '#b5b2a9'], [0.88, '#8f8d86'], [1, '#45443f'])}${lin('e1w', [0, 0, 0, 1], [0, '#76746e'], [0.12, '#a9a7a0'], [0.72, '#d9d7d1'], [0.84, '#fffefb'], [1, '#d8d6cf'])}`) + `
    ${solid(es1Rail, 'url(#e1r)')}<path d="${es1Rail}" fill="url(#fall)"/>
    ${solid(es1Face, 'url(#e1f)', 'grain', 0.75)}<path d="${es1Face}" fill="url(#dust)"/><path d="${es1Face}" fill="url(#round)" opacity=".5"/><path d="${es1Face}" fill="none" stroke="#0e0f18" stroke-width=".4" opacity=".7"/>
    <path d="${es1Top}" fill="#000" opacity=".28" transform="translate(0 .8)"/>${solid(es1Top, 'url(#e1t)', 'grain', 0.65)}<path d="${es1Top}" fill="none" stroke="#fff" stroke-width=".5"/><path d="${es1Top}" fill="none" stroke="#6b6963" stroke-width=".25" transform="translate(0 .55)" opacity=".8"/>
    <path d="M9.500 28.600H90.500Q92.300 28.600 91.700 31C90 42 89.800 52 91.700 62Q92.300 66 88 66.600Q50 71 12 66.600Q7.700 66 8.300 62C10.200 52 10 42 8.300 31Q7.700 28.600 9.500 28.600Z" fill="url(#e1w)"/><path d="M8.300 31Q7.700 28.600 9.500 28.600H90.500Q92.300 28.600 91.700 31" fill="none" stroke="#4d4b46" stroke-width=".5" opacity=".75"/>
    <path d="${rr(10.3, 29.9, 79, 32.7, 1)}" fill="#1f211e"/>
    <path d="${rr(44.2, 6.6, 43.8, 18, 2.6)}" fill="none" stroke="#fff" stroke-width=".55" opacity=".9"/>${solarSvg([45.6, 8, 41, 15.2])}
    ${logo(13.6, 7.8, 21.5)}${txt('fx-991ES PLUS', 11, 21.7, 4.7, `${MATH} ${wide(25.6)}`)}${word('NATURAL-V.P.A.M.', 8.4, 24.2, 32, 2.7, { c: '#2f5f96', sw: 1.9, skew: 12 })}<g font-family="CalcClassic,sans-serif" font-weight="600">${txt('TWO WAY POWER', 64.400, 27.600, 2.200, wide(21.5))}</g>`),
  cover: cover(207, es1Lid, [[17, 12.4], [83, 12.4], [14.5, 185], [85.5, 185]], { logo: [35.5, 36.5, 29], ridge: creases }), inside: es1Inside(es1Lid),
};

// ── second editions: fx-991ES PLUS and fx-100MS ──
/** Their cover, from photos: it wraps the whole top, steps out at a shoulder, and ends below in a leg at each corner. */
const s2Lid = 'M12-.4H88Q97.800-.4 97.800 9.500V50C97.800 54.500 100.700 55 100.700 60V201Q100.700 211.900 92 211.900Q88.500 211.900 86.500 210Q84.500 208.200 80 208.200H20Q15.500 208.200 13.500 210Q11.500 211.900 8 211.900Q-.7 211.900-.7 201V60C-.7 55 2.200 54.500 2.200 50V9.500Q2.200-.4 12-.4Z';
const s2Cover = cover(211, s2Lid, [[17, 12.5], [83, 12.5], [17, 194.5], [83, 194.5]], { logo: [37, 44, 26] });
const slab = (H: number, i: number, r: number) => `M${i + r} ${i * 1.1}Q50 ${i * 1.1 - 0.8} ${100 - i - r} ${i * 1.1}Q${100 - i} ${i * 1.1} ${100 - i} ${r + i}V${H - i - r}Q${100 - i} ${H - i} ${100 - i - r} ${H - i}Q50 ${H - i + 0.8} ${i + r} ${H - i}Q${i} ${H - i} ${i} ${H - i - r}V${r + i}Q${i} ${i * 1.1} ${i + r} ${i * 1.1}Z`;
/** The hollow under the arrow keys: a flat oval with a lattice of small domes that catch the light. */
const DOMES: [number, number, number][] = [[6.2, -5.7, 1], [9.4, -4.2, 0.8], [3.1, -0.5, 0.95], [6.2, 5, 0.9], [9.2, 6.4, 0.65], [6.2, 8, 0.6], [3.3, 3, 0.6], [3.4, -3.6, 0.5]];
const lace = (cx: number, cy: number) => {
  const oval = (rx: number, ry: number, o: string) => `<rect x="${cx - rx}" y="${cy - ry}" width="${2 * rx}" height="${2 * ry}" rx="${ry * 0.92}" ${o}/>`;
  const at = DOMES.flatMap(([x, y, r]) => [[cx - x, cy + y, r], [cx + x, cy + y, r]]);
  return `${oval(12, 9.6, 'fill="#000" opacity="var(--lace,.8)"')}<g fill="none" stroke="#fff">${oval(12, 9.6, 'stroke-width=".3" opacity=".42"')}${oval(11.3, 8.9, 'stroke-width=".22" opacity=".2"')}</g>
    <g fill="none" stroke="#fff" stroke-width=".2" opacity=".2">${at.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 0.85}"/>`).join('')}</g>
    <g fill="#fff" opacity="var(--dome,.86)">${at.map(([x, y, r]) => `<path d="M${x - r} ${y + r * 0.45}a${r} ${r} 0 0 1 ${2 * r} 0z"/><path d="M${x - r} ${y + r * 0.45 + 0.34}h${2 * r}v.16h${-2 * r}z" opacity=".55"/>`).join('')}</g>`;
};
const pill = (x: number, w: number, y = 77.2) => `<path d="${rr(x, y, w, 9.6, 4.8)}" fill="#000" opacity="var(--cap,.34)"/><path d="${rr(x, y, w, 9.6, 4.8)}" fill="none" stroke="#fff" stroke-width=".25" opacity=".16" transform="translate(0 .3)"/>`;
const second = (body: string, H: number, top: string, frame: string) => svg(H, defs(lin('s2', [0, 0, 0, 1], [0, body], [1, body])) + `
    <path d="${slab(H, 0, 10)}" fill="var(--edge)"/><path d="${slab(H, 0, 10)}" fill="url(#round)"/>${solid(slab(H, 1.1, 9.2), body)}<path d="${slab(H, 1.1, 9.2)}" fill="url(#dust)"/><path d="${slab(H, 1.1, 9.2)}" fill="url(#pillx)"/><path d="${slab(H, 1.1, 9.2)}" fill="url(#pilly)"/>
    <path d="${slab(H, 1.1, 9.2)}" fill="none" stroke="#000" stroke-width=".35" opacity=".5"/>${frame}${pill(9.4, 22.8)}${pill(67.4, 22.8)}${lace(50, 88.5)}${top}`);
const S2AT: Record<string, Box> = { shift: [14.2, 82, 7.8, 7.8], alpha: [27.4, 82, 7.8, 7.8], menu: [72.6, 82, 7.8, 7.8], on: [85.8, 82, 7.8, 7.8], up: [50, 82.95, 7.1, 10.9], down: [50, 95.95, 7.1, 10.9], left: [40.2, 89.35, 10.2, 7.9], right: [59.8, 89.35, 10.2, 7.9] };
const bezel = (x: number, y: number, w: number, h: number) => `<path d="${rr(x - 2.4, y - 2.4, w + 4.8, h + 4.6, 1.9)}" fill="#000" opacity=".5"/><path d="${rr(x - 2.4, y - 2.4, w + 4.8, h + 4.6, 1.9)}" fill="none" stroke="#fff" stroke-width=".35" opacity=".2" transform="translate(0 .35)"/><path d="${rr(x - 1, y - 1, w + 2, h + 2, 1)}" fill="#050506"/>`;
const ES2: Skin = {
  h: 211, lcd: [9.9, 33, 80.8, 31.8], solar: [44, 6.6, 43.4, 17.6], at: S2AT,
  sci: { y: [99.2, 111.4, 123.5, 135.7], x: [14.5, 28.8, 43, 57.2, 71.3, 85.5], w: 11.6, h: 7.6 },
  num: { y: [151.3, 166.2, 181, 195.7], x: [16.2, 33.2, 50.1, 67.2, 84.2], w: 14.6, h: 10.5 },
  svg: second('var(--body)', 211, `${logo(12, 9.6, 23)}<g font-family="CalcSecond,sans-serif">${txt('fx-991ES PLUS', 10.200, 20.600, 3.800, wide(26) + ' font-weight="700" stroke="var(--plate)" stroke-width=".12"')}${txt('2nd edition', 74.600, 28.800, 2.600, wide(15.4))}</g>${word('NATURAL-V.P.A.M.', 8.900, 22.700, 30.500, 2.300, { sw: 1.7, skew: 12 })}`, bezel(9.9, 33, 80.8, 31.8) + solarSvg([44, 6.6, 43.4, 17.6])),
  cover: s2Cover, inside: es2Inside(s2Lid),
};
const MS2: Skin = {
  h: 211, lcd: [10.2, 36.7, 80, 24], at: S2AT,
  sci: { y: [98.9, 111, 123, 135.1], x: [14.8, 29, 43.2, 57.4, 71.6, 85.8], w: 11.8, h: 7.5 },
  num: { y: [150.8, 165.6, 180.4, 195], x: [16.4, 33.3, 50.3, 67.2, 84.2], w: 14.6, h: 10.3 },
  svg: second('var(--body)', 211, `${logo(10, 9.6, 24)}<g font-family="CalcSecond,sans-serif">${txt('fx-100MS', 72.200, 13.400, 4, wide(17.8) + ' stroke="var(--plate)" stroke-width=".14"')}${txt('2nd edition', 74.900, 31.900, 2.700, wide(15.8))}</g>${word('S-V.P.Λ.M.', 34.800, 24.800, 31, 3, { sw: 2.3 })}`, bezel(10.2, 36.7, 80, 24)),
  cover: s2Cover, inside: ms2Inside(s2Lid),
};

// ── fx-991EX ──
const exShell = 'M14 1.800Q50-1 86 1.800Q98 2.800 99.200 14C100.200 60 100.200 150 99.800 203Q99.400 212.500 90 214.600Q50 219.500 10 214.600Q.6 212.500 .2 203C-.2 150-.2 60 .8 14Q2 2.800 14 1.800Z';
const exFace = 'M14.500 3.400Q50 .9 85.500 3.400Q96.800 4.300 97.900 14.500C99 60 99 150 98.500 194Q98 203.600 89 205.500Q50 209.600 11 205.500Q2 203.600 1.500 194C1 150 1 60 2.100 14.500Q3.200 4.300 14.500 3.400Z';
// a rectangle sunk into the body: four sloping sides that meet at the corners of the glass
const exWell = rr(5.5, 29.5, 89, 41.2, 1.9);
const exSides = `<path d="M7.400 29.500H92.600L94.300 30.200 90.600 33.600H9.400L5.700 30.200Z" fill="#000" opacity=".62"/><path d="M5.700 30.200 9.400 33.600V65L5.900 70.100Q5.500 69.600 5.500 68.800V31.400Q5.500 30.700 5.700 30.200Z" fill="url(#exw)"/><path d="M94.300 30.200 90.600 33.600V65L94.100 70.100Q94.500 69.600 94.500 68.800V31.400Q94.500 30.700 94.300 30.200Z" fill="url(#exw)"/><path d="M9.400 65H90.600L94.100 70.100Q93.500 70.700 92.600 70.700H7.400Q6.500 70.700 5.900 70.100Z" fill="url(#exb)"/><path d="M9 65.600 6 70M91 65.600 94 70" stroke="#e4ebf6" stroke-width=".3" opacity=".34"/><path d="M6 70.100Q6.600 70.600 7.400 70.600H92.600Q93.400 70.600 94 70.100" fill="none" stroke="#e4ebf6" stroke-width=".28" opacity=".3"/>`;
const exHub = 'M50 79.700Q53.400 79.700 56 81.200L66 86.900Q67.900 88.200 67.900 92.300T66 97.700L56 103.400Q53.400 104.900 50 104.900T44 103.400L34 97.700Q32.100 96.400 32.100 92.300T34 86.900L44 81.200Q46.600 79.700 50 79.700Z';
const EX: Skin = {
  h: 217, lcd: [9.4, 33.6, 81.2, 31.2], solar: [44.4, 8, 44.6, 18.6],
  at: { shift: [12.4, 86.2, 8.4, 8.4], alpha: [25.8, 86.2, 8.4, 8.4], menu: [74.2, 86.2, 8.4, 8.4], on: [87.6, 86.2, 8.4, 8.4], ring: [50, 92.3, 33, 22.4] },
  sci: { y: [102.9, 115.2, 127.4, 139.7], x: [12.8, 27.7, 42.6, 57.5, 72.4, 87.2], w: 12.4, h: 7.6 },
  num: { y: [154.6, 169.4, 184.3, 199.1].map((y) => y - 0.8), x: [14.2, 32, 50, 68, 85.8], w: 15.2, h: 10.4 },
  svg: svg(217, defs(lin('exs', [0, 0, 0, 1], [0, '#000', 0], [0.3, '#000', 0.03], [0.62, '#000', 0.1], [0.86, '#000', 0.2], [1, '#000', 0.38]) + lin('exe', [0, 0, 1, 0], [0, 'var(--edge2)'], [0.05, 'var(--edge)'], [0.95, 'var(--edge)'], [1, 'var(--edge2)']) + lin('exw', [0, 0, 0, 1], [0, '#000', 0.5], [0.45, '#000', 0.2], [1, '#aab4c8', 0.12]) + lin('exb', [0, 0, 0, 1], [0, '#aab4c8', 0.3], [0.35, '#aab4c8', 0.2], [1, '#aab4c8', 0.08]) + lin('exh', [0, 0, 0, 1], [0, '#dfe8ea', 0.13], [0.06, '#dfe8ea', 0.05], [0.4, '#dfe8ea', 0.015], [0.93, '#000', 0], [1, '#000', 0.45])) + `
    <path d="${exShell}" fill="url(#exe)"/><path d="M1 196Q3 209 14 210.500Q50 215 86 210.500Q97 209 99 196L99.800 203Q99.400 212.500 90 214.600Q50 219.500 10 214.600Q.6 212.500 .2 203Z" fill="url(#exs)"/><path d="${exShell}" fill="url(#grain)" opacity=".3"/>
    <path d="${exFace}" fill="#000" opacity=".4" transform="translate(0 .6)"/><path d="${exFace}" fill="var(--body)"/><path d="${exFace}" fill="url(#weave)" opacity="var(--tri,1)"/><path d="${exFace}" fill="url(#dust)"/><path d="${exFace}" fill="url(#exh)"/><path d="${exFace}" fill="none" stroke="#fff" stroke-width=".35" opacity=".28"/>
    <path d="${exWell}" fill="var(--well)"/><g opacity="var(--rim,1)">${exSides}</g><path d="${rr(8.6, 32.8, 82.8, 32.9, 1.3)}" fill="#050506" opacity="var(--rim,1)"/><path d="M9 65.700H91" stroke="#e9eef2" stroke-width=".3" opacity=".5"/>
    ${solarSvg([44.4, 8, 44.6, 18.6])}
    <path d="${exHub}" fill="#fff" opacity=".13" transform="translate(0 .45)"/><path d="${exHub}" fill="var(--hubc,#070808)"/><path d="${exHub}" fill="none" stroke="#fff" stroke-width=".25" opacity=".12"/><g opacity="var(--hubl,0)" fill="none"><path d="${exHub}" stroke="#000" stroke-width=".5"/><path d="${exHub}" stroke="#fff" stroke-width=".45" transform="translate(0 .6)"/></g>
    ${logo(11.5, 9.6, 22.8, 'var(--plate)', 3.3)}<g font-family="CalcEx,sans-serif" font-weight="700">${txt('fx-991EX', 14.400, 21.700, 4, wide(17.2) + ' stroke="var(--plate)" stroke-width=".16"')}</g>${even('CLASSWIZ', 10.300, 23.700, 26, 3.4, 'var(--series)', 0.78, 8.5)}
    <path d="M9 7H36V29H9Z" fill="url(#weave)" opacity="calc(var(--tri,1)*.9)"/>`),
  cover: cover(217, exLid, [[13, 20], [87, 20], [11, 196], [89, 196]], { logo: [38, 40, 24] }), inside: blankInside(217, exLid), blank: true,
};

// ── fx-991CW ──
const cwPanel = rr(7.8, 29, 84.4, 41.6, 1.6);
const cwCross = 'M57.400 76.400q6 0 6 6v5.200q0 1.500 1.500 1.500h7q6 0 6 6t-6 6h-7q-1.500 0-1.500 1.500v5.300q0 6-6 6t-6-6v-5.300q0-1.500-1.500-1.500h-7q-6 0-6-6t6-6h7q1.500 0 1.500-1.500v-5.200q0-6 6-6z';
const CW: Skin = {
  h: 210, lcd: [10, 31.4, 80, 31], solar: [45.2, 6.2, 44, 18.6],
  at: {
    on: [13.1, 81.3, 8.2, 8.2], home: [27.9, 81.7, 9.8, 9.8], settings: [13.1, 95.3, 9.8, 9.8], back: [27.9, 95.3, 9.8, 9.8],
    up: [57.4, 82.3, 9.8, 9.8], ok: [57.4, 95.1, 9.8, 9.8], down: [57.4, 107.9, 9.8, 9.8], left: [42.9, 95.1, 9.8, 9.8], right: [71.9, 95.1, 9.8, 9.8], pgup: [86.9, 82.9, 9.8, 11.4], pgdn: [86.9, 94.3, 9.8, 11.4],
    shift: [13.1, 110.7, 9.8, 9.8], var: [27.9, 110.7, 9.8, 9.8], func: [42.9, 110.7, 9.8, 9.8], catalog: [72.1, 110.7, 9.8, 9.8], tools: [86.9, 110.7, 9.8, 9.8],
  },
  sci: { y: [123.6, 136.7], x: [13.1, 27.9, 42.6, 57.4, 72.1, 86.9], w: 9.7, h: 9.7 },
  num: { y: [151.1, 166.1, 181.1, 196.2], x: [13.9, 32, 50, 68, 86.1], w: 12.6, h: 12.6 },
  svg: svg(210, defs('') + `
    <path d="M35 -.5h3M62-.5h3M35 210.400h3M62 210.400h3" stroke="var(--edge2)" stroke-width="1.200"/><path d="${slab(210, 0, 11.5)}" fill="var(--edge)"/><path d="${slab(210, 0, 11.5)}" fill="url(#cloth)" opacity=".55"/><path d="${slab(210, 0, 11.5)}" fill="url(#round)" opacity=".75"/>
    <path d="${slab(210, 1.7, 10.7)}" fill="#000" opacity="var(--gap,.8)"/><path d="${slab(210, 1.75, 10.6)}" fill="none" stroke="#fff" stroke-width=".22" opacity="var(--gapl,.3)"/>
    ${solid(slab(210, 2.5, 10), 'var(--body)', 'grain', 0.6)}<path d="${slab(210, 2.5, 10)}" fill="url(#dust)"/><path d="${slab(210, 2.5, 10)}" fill="url(#pillx)" opacity="var(--pill,1)"/><path d="${slab(210, 2.5, 10)}" fill="url(#pilly)" opacity="var(--pill,1)"/>
    <path d="${cwPanel}" fill="var(--well)"/><path d="${cwPanel}" fill="url(#grain)" opacity=".5"/><path d="${cwPanel}" fill="none" stroke="#fff" stroke-width=".4" opacity="var(--lipl,.16)" transform="translate(.12 .42)"/><path d="${cwPanel}" fill="none" stroke="#000" stroke-width=".5" opacity="var(--lipd,.75)"/><path d="M8.300 ${69}V31.200Q8.300 29.600 9.800 29.600H90.500" fill="none" stroke="#000" stroke-width=".7" opacity="calc(var(--lipd,.75)*.4)"/>
    <path d="${rr(9.3, 30.6, 81.4, 32.4, 1.7)}" fill="#050505" opacity="var(--lipd,.75)"/>
    <path d="${cwCross}" fill="#000" opacity="var(--cross,.5)"/><path d="${cwCross}" fill="none" stroke="#fff" stroke-width=".3" opacity="var(--lipl,.16)" transform="translate(0 .4)"/><path d="${cwCross}" fill="none" stroke="#000" stroke-width=".4" opacity="var(--crossl,.8)"/>
    ${solarSvg([45.2, 6.2, 44, 18.6])}${logo(10.6, 12.2, 21)}<g font-family="CalcCw,sans-serif" font-weight="500">${txt('fx-991CW', 11.200, 22.300, 3.500, wide(17))}</g>${word('CLASSWIZ', 63.400, 65.300, 25, 2.700, { sw: 1.25, gap: 6.5 })}`),
  cover: cover(210, cwLid, [[12, 21], [88, 21], [12, 189], [88, 189]], { hide: true, ridge: seam(-2.7) }), inside: blankInside(210, cwLid), blank: true,
};

export const skin = (m: ModelId, classic: boolean): Skin => (m === '991ex' ? EX : m === '991cw' ? CW : m === '991es' ? (classic ? ES1 : ES2) : classic ? MS1 : MS2);
