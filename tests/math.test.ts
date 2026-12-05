import assert from 'node:assert/strict';
import test from 'node:test';
import { BANK, CATEGORIES } from '../src/renderer/content.js';
import { checkAnswer, equivalent, grade, toLatex } from '../src/renderer/math.js';

function question(id: string) {
  const exercise = BANK.find(item => item.id === id);
  assert(exercise, `Missing exercise ${id}`);
  return exercise;
}

function accepted(answer: string, id: string): void {
  const result = checkAnswer(answer, question(id));
  assert.equal(result.valid, true, `${id}, ${answer} should parse`);
  assert.equal(result.correct, true, `${id}, ${answer} should be equivalent`);
  assert.notEqual('form' in result ? result.form : undefined, false, `${id}, ${answer} should satisfy the requested answer form`);
}

test('the authored bank keeps 107 unique exercises in 12 categories', () => {
  assert.equal(BANK.length, 107);
  assert.equal(CATEGORIES.length, 12);
  assert.equal(new Set(BANK.map(q => q.id)).size, BANK.length);
  assert(BANK.every(q => CATEGORIES.some(category => category.id === q.cat)));
});

test('every authored answer passes both plain-text and LaTeX checking', () => {
  for (const exercise of BANK) {
    accepted(exercise.answer, exercise.id);
    accepted(toLatex(exercise.answer), exercise.id);
  }
});

test('all 152 authored misconception answers remain incorrect', () => {
  let count = 0;
  for (const exercise of BANK) {
    for (const [incorrect] of exercise.wrong) {
      count++;
      assert.equal(checkAnswer(incorrect, exercise).correct, false, `${exercise.id}, ${incorrect}`);
      assert.equal(checkAnswer(toLatex(incorrect), exercise).correct, false, `${exercise.id}, LaTeX ${incorrect}`);
    }
  }
  assert.equal(count, 152);
});

test('MathLive compact fractions, signs, wrappers and decimal commas are accepted', () => {
  for (const answer of [String.raw`\frac12`, String.raw`\frac 1 2`, String.raw`\frac{1}{2}`,
    String.raw`\dfrac{2}{4}`, String.raw`\tfrac12`, String.raw`\left(\frac12\right)`, '0.5', '0,5']) {
    accepted(answer, 'sign-7');
  }
  accepted(String.raw`-\frac98`, 'fraction-11');
  accepted(String.raw`\frac{-9}{8}`, 'fraction-11');
  accepted(String.raw`\frac9{-8}`, 'fraction-11');
  accepted(String.raw`\frac14`, 'priority-10');
  accepted('−9', 'priority-2');
});

test('unfinished keyboard input returns an invalid-input result and feedback', () => {
  const partial = ['', ' ', '-', '1/', '1+', '2*', 'x-', 'x^', '(1+2', '|-2',
    String.raw`\frac{1}{}`, String.raw`\frac{}{2}`, String.raw`\frac{}{}`,
    String.raw`\frac1`, String.raw`\sqrt{}`, String.raw`\sqrt`,
    String.raw`\placeholder{}`, String.raw`\frac1{\placeholder{}}`,
    String.raw`x^{\placeholder{}}`, String.raw`\square`, '□', '2=2'];
  for (const input of partial) {
    const result = checkAnswer(input, question('sign-7'));
    assert.equal(result.valid, false, input);
    assert.equal(result.correct, false, input);
    assert.equal(typeof result.error, 'string', input);
    assert(result.error!.length > 0);
  }
});

test('the unary-minus and distribution traps preserve their different outcomes', () => {
  assert.equal(equivalent('-2²', '-4'), true);
  assert.equal(equivalent('(-2)²', '4'), true);
  assert.equal(equivalent('-2²', '(-2)²'), false);
  accepted('x-1', 'negative-1');
  accepted('-1+x', 'negative-1');
  assert.equal(checkAnswer('-1-x', question('negative-1')).correct, false);
  assert.equal(checkAnswer('x+1', question('negative-1')).correct, false);
  accepted('-x+y-z', 'negative-5');
  assert.equal(checkAnswer('-x-y+z', question('negative-5')).correct, false);
});

test('equivalent intermediate work remains available to finish before grading', () => {
  const numeric = checkAnswer(String.raw`\left(-2\right)^2`, question('priority-1'));
  assert.equal(numeric.valid, true);
  assert.equal(numeric.correct, true);
  assert('form' in numeric);
  assert.equal(numeric.form, false);
  const unexpanded = checkAnswer('(x+1)^2', question('square-1'));
  assert.equal(unexpanded.correct, true);
  assert('form' in unexpanded);
  assert.equal(unexpanded.form, false);
  accepted('(x+1)^2', 'group-1');
  accepted('x²+2x+1', 'square-1');
});

test('undefined answers retain real-domain and division-by-zero behavior', () => {
  for (const id of ['fraction-7', 'fraction-9', 'absolute-4']) {
    accepted('undefined', id);
    accepted(String.raw`\text{undefined}`, id);
    assert.equal(checkAnswer('0', question(id)).correct, false);
  }
  assert.equal(grade('1/0', question('fraction-7')).valid, false);
  assert.equal(grade('sqrt(-3)', question('absolute-4')).valid, false);
  accepted('0', 'fraction-8');
  assert.equal(checkAnswer('undefined', question('fraction-8')).correct, false);
});
