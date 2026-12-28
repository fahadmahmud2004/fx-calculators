// npm test: worked examples for the maths engine, no browser needed.
import { build } from 'esbuild';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { outputFiles } = await build({
  stdin: { contents: "export * from './src/eval'; export * from './src/num'; export * from './src/format'; export * from './src/tools';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, format: 'esm', target: 'node20',
});
const m = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

const env = (o = {}) => ({ angle: 'deg', vars: {}, mats: {}, ...o });
const T = (k, ...s) => ({ k, s });
const row = (...items) => items.flatMap((x) => (typeof x === 'string' ? x.split(' ').filter(Boolean) : [x]));
const calc = (r, o) => m.evaluate(r, env(o));
const value = (r, o) => calc(r, o).re.v;
const ratio = (r) => {
  const q = m.asRat(calc(r).re);
  return q && `${q.n}/${q.d}`;
};
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} is not ${b}`);

test('precedence', () => {
  assert.equal(value(row('1 + 2 × 3')), 7);
  assert.equal(value(row('(−) 2 ²')), -4);
  near(value(row('1 ÷ 2 π')), 1 / (2 * Math.PI));
  assert.equal(value(row('6 ÷ 2 ( 1 + 2 )')), 1);
});

test('fractions stay exact', () => {
  assert.equal(ratio(row(T('frac', ['1'], ['3']), '+', T('frac', ['1'], ['6']))), '1/2');
  assert.equal(value(row('0 . 1 + 0 . 2 − 0 . 3')), 0);
});

test('surds and π stay exact', () => {
  assert.deepEqual(calc(row('sin( 6 0 )')).re.x, [{ n: 1n, d: 2n, s: 3, p: 0 }]);
  assert.deepEqual(calc(row(T('sqrt', ['1', '2']))).re.x, [{ n: 2n, d: 1n, s: 3, p: 0 }]);
  assert.deepEqual(calc(row('sin⁻¹( 1 )'), { angle: 'rad' }).re.x, [{ n: 1n, d: 2n, s: 1, p: 1 }]);
});

test('angle units', () => {
  assert.equal(value(row('cos( 6 0 )')), 0.5);
  near(value(row('sin(', T('frac', ['π'], ['6']), ')'), { angle: 'rad' }), 0.5);
  assert.equal(value(row('tan( 5 0 )'), { angle: 'gra' }), 1);
});

test('calculus', () => {
  near(value(row(T('int', ['X', '²'], ['0'], ['3']))), 9);
  near(value(row(T('diff', ['X', '³'], ['2']))), 12, 1e-6);
  assert.equal(value(row(T('sum', ['X'], ['1'], ['1', '0', '0']))), 5050);
});

test('counting', () => {
  assert.equal(value(row('1 0 nCr 3')), 120);
  assert.equal(value(row('1 0 nPr 3')), 720);
  assert.equal(value(row('6 !')), 720);
});

test('complex numbers', () => {
  const z = calc(row('( 1 + i ) ( 1 − i )'), { complex: true });
  assert.deepEqual([z.re.v, z.im.v], [2, 0]);
});

test('matrices', () => {
  const a = m.mat(2, 2, [1, 2, 3, 4].map((n) => m.rat(n)));
  assert.equal(m.det(a).v, -2);
  assert.deepEqual(m.inverse(a).a.map((x) => x.v), [-2, 1, 1.5, -0.5]);
});

test('equations', () => {
  const roots = m.solvePoly([1, -6, 11, -6].map((n) => m.rat(n))).map((z) => z.re.v);
  assert.deepEqual([...roots].sort(), [1, 2, 3]);
  assert.deepEqual(m.solveLinear([[1, 1, 3], [1, -1, 1]].map((r) => r.map((n) => m.rat(n)))).map((x) => x.v), [2, 1]);
});

test('errors', () => {
  for (const [r, kind] of [[row('1 ÷ 0'), 'Math'], [row('2 + ×'), 'Syntax']])
    assert.throws(() => calc(r), (e) => e.kind === kind);
});

test('prime factors and bases', () => {
  assert.equal(m.factorise(360), '2<sup>3</sup>×3<sup>2</sup>×5');
  assert.equal(m.fmtBase(255, 16, 32, false).replace(/^0+/, ''), 'FF');
});

test('worked examples from the guides', () => {
  assert.ok(Number.isInteger(value(row('1 0 0 0 Ran#'))));
  assert.equal(value(row('5 ˣ√( 3 2 )')), 2);
  const fix3 = { round: (v) => m.rounded(v, { ...m.DEFAULT_SETUP, fmt: { t: 'fix', n: 3 } }) };
  near(value(row('Rnd( 1 0 ÷ 3 ) × 3'), fix3), 9.999);
  const line = { ...m.DEFAULT_SETUP, io: 'line' };
  assert.match(m.fmtR(calc(row('1 ⌟ 1 ⌟ 1 2 3 4 5 6')).re, line), /123457.*123456/);
  assert.match(m.fmtR(calc(row('1 ⌟ 1 ⌟ 1 2 3 4 5 6 7')).re, line), /1\.00000081/);
});
