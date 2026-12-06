import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGURE_EXERCISES, checkFigureAnswer } from '../src/renderer/figure-preview.js';

test('figure answers accept MathLive fractions and equivalent tangent forms', () => {
  for (const [index, raw] of [[0, {'figure-answer':'2','figure-beta':'-1'}], [1, String.raw`\frac{3}{16}`], [1, '0.1875'], [2, '2(x-1)+1'], [2, String.raw`\frac{4x-2}{2}`]] as const) {
    const result = checkFigureAnswer(raw, FIGURE_EXERCISES[index]);
    assert.equal(result.valid, true, JSON.stringify(raw));
    assert.equal(result.correct, true, JSON.stringify(raw));
    assert.ok(!('form' in result) || result.form !== false, JSON.stringify(raw));
  }
});

test('figure checks reject wrong answers, leave unfinished input ungraded, and do not erase domain holes', () => {
  for (const [index, raw] of [[0, {'figure-answer':'2','figure-beta':'1'}], [1, '3/8'], [2, '2x+1']] as const) {
    assert.equal(checkFigureAnswer(raw, FIGURE_EXERCISES[index]).correct, false);
  }
  assert.equal(checkFigureAnswer('', FIGURE_EXERCISES[0]).valid, false);
  assert.equal(checkFigureAnswer(String.raw`\frac{3}{}`, FIGURE_EXERCISES[1]).valid, false);
  for (const raw of ['(2x^2-x)/x', '(2x^2-x)x^-1']) {
    const result = checkFigureAnswer(raw, FIGURE_EXERCISES[2]);
    assert.equal('form' in result && result.form, false);
  }
});

test('vertex requires both coordinates and preserves per-field outcomes',()=>{
 const q=FIGURE_EXERCISES[0];
 assert.equal(checkFigureAnswer({'figure-answer':'2','figure-beta':''},q).valid,false);
 assert.equal(checkFigureAnswer({'figure-answer':'2','figure-beta':String.raw`\frac{1}{}`},q).valid,false);
 assert.deepEqual(checkFigureAnswer({'figure-answer':'2','figure-beta':'1'},q),{valid:true,correct:false,fields:{'figure-answer':true,'figure-beta':false}});
 assert.equal(checkFigureAnswer({'figure-answer':'2','figure-beta':'-2/2'},q).correct,true);
});
