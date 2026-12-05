import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { models } from '../authoring/figures/models.mjs';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('src/renderer/assets/figures/manifest.json', root), 'utf8'));
const readAsset = (name: string) => readFileSync(new URL(`src/renderer/assets/figures/${name}`, root), 'utf8');
const attrs = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(match => [match[1], match[2]]));
const close = (actual: number, expected: number, tolerance = 0.001) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be ${expected}`);

test('parabola roots, vertex and displayed continuous segment are mathematically consistent', () => {
  const m = models.parabola;
  for (const root of m.roots) close(m.evaluate(root), 0, 0);
  assert.equal(m.evaluate(m.vertex[0]), m.vertex[1]);
  assert.equal(2 * m.vertex[0] - 4, 0);
  for (let x = m.plottedDomain[0]; x <= m.plottedDomain[1]; x += 0.01) {
    assert.ok(m.evaluate(x) >= m.vertex[1]);
    assert.ok(m.evaluate(x) >= m.viewport.y[0] && m.evaluate(x) <= m.viewport.y[1]);
  }
});

test('sequence starts at zero, halves, stays positive and uses separate integer-index points', () => {
  const m = models.sequence;
  assert.equal(m.domain.minimum, 0);
  assert.equal(m.evaluate(0), 3);
  assert.equal(m.evaluate(4), 3 / 16);
  assert.deepEqual(m.indices, [0, 1, 2, 3, 4, 5, 6]);
  for (const n of m.indices) {
    assert.equal(m.evaluate(n + 1), m.ratio * m.evaluate(n));
    assert.ok(m.evaluate(n) > 0);
    assert.ok(m.evaluate(n + 1) < m.evaluate(n));
  }
  assert.ok(m.ratio > 0 && m.ratio < 1);
  for (const state of ['question', 'correction']) {
    for (const theme of ['light', 'dark']) {
      const svg = readAsset(`sequence-${state}-${theme}.svg`);
      const points = [...svg.matchAll(/<circle\b[^>]*data-role="sequence-point"[^>]*>/g)].map(match => attrs(match[0]));
      assert.equal(points.length, m.indices.length);
      for (const [i, point] of points.entries()) {
        assert.equal(Number(point['data-index']), i);
        assert.equal(Number(point['data-math-x']), i);
        assert.equal(Number(point['data-math-y']), m.evaluate(i));
        const [x0, x1] = m.viewport.x, [y0, y1] = m.viewport.y;
        close(Number(point.cx), 48 + (i - x0) * (392 - 48) / (x1 - x0));
        close(Number(point.cy), 24 + (y1 - m.evaluate(i)) * (212 - 24) / (y1 - y0));
      }
      assert.doesNotMatch(svg, /data-role="function-curve"|<polyline\b|<polygon\b/);
    }
  }
});

test('tangent meets the curve, has the derivative slope, and the correction triangle has matching rise/run', () => {
  const m = models.tangent;
  assert.equal(m.evaluate(m.point[0]), m.point[1]);
  assert.equal(m.tangent(m.point[0]), m.point[1]);
  assert.equal(m.derivative(m.point[0]), m.slope);
  assert.equal(m.tangent(2) - m.tangent(1), 2);
  for (let x = -2; x <= 3; x += 0.125) close(m.evaluate(x) - m.tangent(x), (x - 1) ** 2, 1e-10);
  for (const theme of ['light', 'dark']) {
    const svg = readAsset(`tangent-correction-${theme}.svg`);
    const run = attrs(svg.match(/<line\b[^>]*data-role="slope-run"[^>]*>/)![0]);
    const rise = attrs(svg.match(/<line\b[^>]*data-role="slope-rise"[^>]*>/)![0]);
    assert.equal(run.y1, run.y2);
    assert.equal(rise.x1, rise.x2);
    const xUnit = 344 / (m.viewport.x[1] - m.viewport.x[0]);
    const yUnit = 188 / (m.viewport.y[1] - m.viewport.y[0]);
    close((Number(run.x2) - Number(run.x1)) / xUnit, 1);
    close((Number(rise.y1) - Number(rise.y2)) / yUnit, 2);
  }
});

test('all SVG variants match their recorded bytes, stay offline and isolate identifiers', () => {
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.figures.length, 12);
  assert.deepEqual(manifest.engine.sha256, JSON.parse(readFileSync(new URL('authoring/figures/engine-source.json', root), 'utf8')).sha256);
  const allIds = new Set<string>();
  const variants = new Set<string>();
  for (const figure of manifest.figures) {
    const svg = readAsset(figure.filename);
    assert.equal(createHash('sha256').update(svg).digest('hex'), figure.sha256, figure.filename);
    assert.equal(Buffer.byteLength(svg), figure.bytes);
    assert.match(svg, /^<svg\b[^>]*viewBox="0 0 420 240"/);
    assert.match(svg, /<title>[^<]+<\/title>/);
    assert.match(svg, /<desc>[^<]+<\/desc>/);
    assert.match(svg, /data-tex="/);
    assert.match(svg, /data-mml-node="/);
    assert.doesNotMatch(svg, /<(?:script|foreignObject|image|iframe|style|text)\b|\son\w+=|(?:href|src)=["'](?!#)|url\(["']?(?!#)|NaN|Infinity|file:\/\/|\/home\/|\/workspace\//i);
    const localIds = new Set<string>();
    for (const [, id] of svg.matchAll(/\bid="([^"]+)"/g)) {
      assert.ok(!allIds.has(id), `Repeated identifier: ${id}`);
      allIds.add(id);
      localIds.add(id);
    }
    for (const [, id] of svg.matchAll(/url\(#([^\)]+)\)/g)) assert.ok(localIds.has(id), `Missing local reference: ${id}`);
    const key = `${figure.id}/${figure.state}/${figure.theme}`;
    assert.ok(!variants.has(key));
    variants.add(key);
  }
});

test('question variants omit explicit solution annotations, correction variants add them', () => {
  for (const theme of ['light', 'dark']) {
    assert.doesNotMatch(readAsset(`parabola-question-${theme}.svg`), /data-role="(?:root|vertex)"|data-tex="\(2,-1\)"|data-tex="x=1/);
    assert.match(readAsset(`parabola-correction-${theme}.svg`), /data-role="vertex"/);
    assert.doesNotMatch(readAsset(`sequence-question-${theme}.svg`), /data-tex="u_4=/);
    assert.match(readAsset(`sequence-correction-${theme}.svg`), /data-tex="u_4=/);
    assert.doesNotMatch(readAsset(`tangent-question-${theme}.svg`), /data-role="slope-(?:run|rise)"|data-tex="y=2x-1"/);
    assert.match(readAsset(`tangent-correction-${theme}.svg`), /data-tex="y=2x-1"/);
  }
});
