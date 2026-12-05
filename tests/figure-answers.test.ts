import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGURE_EXERCISES, checkFigureAnswer } from '../src/renderer/figure-preview.js';

test('figure answers accept MathLive fractions and equivalent tangent forms', () => {
  for (const [index, raw] of [[0, '2'], [1, String.raw`\frac{3}{16}`], [1, '0.1875'], [2, '2(x-1)+1'], [2, String.raw`\frac{4x-2}{2}`]] as const) {
    const result = checkFigureAnswer(raw, FIGURE_EXERCISES[index]);
    assert.equal(result.valid, true, raw);
    assert.equal(result.correct, true, raw);
    assert.ok(!('form' in result) || result.form !== false, raw);
  }
});

test('figure checks reject wrong answers, leave unfinished input ungraded, and do not erase domain holes', () => {
  for (const [index, raw] of [[0, '-1'], [1, '3/8'], [2, '2x+1']] as const) {
    assert.equal(checkFigureAnswer(raw, FIGURE_EXERCISES[index]).correct, false);
  }
  assert.equal(checkFigureAnswer('', FIGURE_EXERCISES[0]).valid, false);
  assert.equal(checkFigureAnswer(String.raw`\frac{3}{}`, FIGURE_EXERCISES[1]).valid, false);
  for (const raw of ['(2x^2-x)/x', '(2x^2-x)x^-1']) {
    const result = checkFigureAnswer(raw, FIGURE_EXERCISES[2]);
    assert.equal('form' in result && result.form, false);
  }
});
