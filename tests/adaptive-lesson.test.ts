// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSON_ITEMS, gradeLesson, newLesson, validLesson, setLessonSupport, submitLesson, revealLesson, openSelfCheck, finishSelfCheck, advanceLesson, startDelayed, REVIEW_DELAY, independentEvidence } from '../src/renderer/adaptive-lesson-model.js';

const current=s=>s.queue[s.index];
const answer=(s,raw=LESSON_ITEMS[current(s)].answer)=>{const r=submitLesson(s,raw,1000);assert.equal(r.valid,true,r.error);assert.ok(validLesson(r.state));return r.state;};
const next=s=>{const n=advanceLesson(s,1000);assert.ok(validLesson(n));return n;};
test('authored variants agree with independently computed answers and supported formats',()=>{
  const answers={'dist-guided':'-3x-4','dist-rule':'-5x+2','dist-independent':'-7x-6','dist-recall':'-a-b','quot-method':'quotient','quot-recall':'(xb-ay)/b^2','quot-guided':'-14/(x-4)^2','quot-independent':'-13/(x-2)^2','probe-dist':'-4x+9','probe-sign':'8','repair-dist':'-6x-8','probe-quot':'-21','repair-quot':'-17/(x-3)^2','quot-return':'-19/(x-3)^2','dist-delay':'-9x+4','quot-delay':'-29/(x-4)^2'};
  assert.deepEqual(Object.keys(LESSON_ITEMS).sort(),Object.keys(answers).sort());
  for(const [id,a] of Object.entries(answers))assert.deepEqual(gradeLesson(id,a),{valid:true,correct:true},id);
  assert.deepEqual(gradeLesson('quot-independent','-13/(x^2-4x+4)'),{valid:true,correct:true});
  assert.deepEqual(gradeLesson('quot-independent','-13(x-2)/(x-2)^3'),{valid:true,correct:true});
  assert.deepEqual(gradeLesson('quot-independent','13/(x-2)^2'),{valid:true,correct:false});
  assert.equal(gradeLesson('quot-independent','-13(x-1)/((x-2)^2*(x-1))').valid,false);
  assert.equal(gradeLesson('quot-independent','-13/(x-2)^2+0/(x-1)').valid,false);
  assert.equal(gradeLesson('dist-independent','(-7x-6)*x/x').valid,false);
  assert.equal(gradeLesson('dist-independent','-(7x+6)').valid,false);
  assert.equal(gradeLesson('dist-independent','').valid,false);
  assert.equal(gradeLesson('dist-independent','\\frac{2}{}').valid,false);
  assert.equal(gradeLesson('dist-independent','\\sin(x)').valid,false);
});
test('support fades, remains sticky after hiding, and observations distinguish activities',()=>{
  let s=newLesson('guided');assert.ok(validLesson(s));assert.equal(s.maxSupport,2);
  s=setLessonSupport(s,0,'-3x-4');assert.equal(s.visible,0);assert.equal(s.maxSupport,2);
  s=answer(s);assert.equal(independentEvidence(s.observations.at(-1)),false);assert.equal(submitLesson(s,'-3x-4').valid,false);
  s=next(s);assert.equal(current(s),'dist-rule');assert.equal(s.visible,1);
  s=next(answer(s));assert.equal(current(s),'dist-independent');assert.equal(s.maxSupport,0);
  s=answer(s);assert.equal(independentEvidence(s.observations.at(-1)),true);
  s=next(s);assert.equal(LESSON_ITEMS[current(s)].activity,'recall');
  s=next(answer(s));assert.equal(LESSON_ITEMS[current(s)].activity,'method');
  s=next(answer(s));assert.equal(LESSON_ITEMS[current(s)].activity,'recall');
  assert.ok(validLesson(JSON.parse(JSON.stringify(s))));
});
test('reveal, manual assessment, invalid input and malformed state never give independent credit',()=>{
  let s=newLesson('independent');assert.equal(submitLesson(s,'\\frac{1}{}').valid,false);assert.equal(s.observations.length,0);
  s=revealLesson(s,'',1000);assert.equal(s.observations.at(-1).grading,'reveal');assert.equal(independentEvidence(s.observations.at(-1)),false);
  s=next(s);s=openSelfCheck(s,'unsupported form');assert.equal(s.phase,'selfcheck');assert.equal(s.observations.length,1);
  s=finishSelfCheck(s,true,1000);assert.ok(validLesson(s));assert.equal(s.observations.at(-1).grading,'manual');assert.equal(independentEvidence(s.observations.at(-1)),false);
  assert.equal(validLesson({...s,queue:[...s.queue,'unknown']}),false);
  assert.equal(validLesson({...s,maxSupport:9}),false);
});
test('wrong derivative routes to probes and fresh repair, not an asserted diagnosis',()=>{
  let s=newLesson('independent');
  while(current(s)!=='quot-independent')s=next(answer(s));
  s=next(answer(s,'13/(x-2)^2'));assert.equal(current(s),'probe-dist');
  s=next(answer(s,'-4x-9'));assert.equal(current(s),'probe-sign');
  s=next(answer(s,'-8'));assert.equal(current(s),'repair-dist');assert.equal(s.maxSupport,2);
  s=next(answer(s));assert.equal(current(s),'quot-return');assert.equal(s.maxSupport,0);
  s=next(answer(s,'19/(x-3)^2'));assert.equal(s.phase,'waiting');assert.equal(s.dueAt,1000+REVIEW_DELAY);
  assert.throws(()=>startDelayed(s,s.dueAt-1));
  s=startDelayed(s,s.dueAt);assert.equal(current(s),'dist-delay');assert.ok(validLesson(s));
  s=next(answer(s));assert.equal(current(s),'quot-delay');
  s=next(answer(s));assert.equal(s.phase,'done');
  assert.equal(s.observations.filter(o=>o.delayed&&independentEvidence(o)).length,2);
  assert.ok(validLesson(s));
});
test('correct distribution probe checks a different prerequisite and bounds repair',()=>{
  let s=newLesson('independent');while(current(s)!=='quot-independent')s=next(answer(s));
  s=next(answer(s,'13/(x-2)^2'));s=next(answer(s));assert.equal(current(s),'probe-quot');
  s=next(answer(s,'21'));assert.equal(current(s),'repair-quot');
  s=next(answer(s));assert.equal(current(s),'quot-return');s=next(answer(s));assert.equal(s.phase,'waiting');
});
