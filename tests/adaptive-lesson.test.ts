// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSON_ITEMS, gradeLesson, newLesson, validLesson, assistanceFor, submitLesson, revealLesson, openSelfCheck, finishSelfCheck, advanceLesson, startDelayed, REVIEW_DELAY, independentEvidence } from '../src/renderer/adaptive-lesson-model.js';

const current=s=>s.queue[s.index];
const answer=(s,raw=LESSON_ITEMS[current(s)].answer)=>{const r=submitLesson(s,raw,1000);assert.equal(r.valid,true,r.error);assert.ok(validLesson(r.state));return r.state;};
const next=s=>{const n=advanceLesson(s,1000);assert.ok(validLesson(n));return n;};
const check=(s,id,level)=>{assert.equal(current(s),id);assert.equal(s.visible,level);assert.equal(s.maxSupport,level);return s;};
const until=(s,id)=>{while(s.phase==='question'&&current(s)!==id)s=next(answer(s));assert.equal(current(s),id);return s;};

test('authored variants agree with independently computed answers and supported formats',()=>{
  const answers={'dist-guided':'-3x-4','dist-rule':'-5x+2','dist-independent':'-7x-6','dist-recall':'-a-b','quot-method':'quotient','quot-recall':'(xb-ay)/b^2','quot-guided':'-14/(x-4)^2','quot-rule':'-23/(x-5)^2','quot-independent':'-13/(x-2)^2','probe-dist':'-4x+9','probe-sign':'8','repair-dist':'-6x-8','probe-quot':'-21','repair-quot':'-17/(x-3)^2','quot-return':'-19/(x-3)^2','dist-repair-b':'-8x+3','dist-extra-1':'-4x-11','dist-extra-2':'-9x-2','dist-extra-3':'-5x+12','dist-extra-4':'-7x+13','dist-extra-5':'-11x-4','quot-extra-1':'-14/(x-2)^2','quot-extra-2':'-19/(x-3)^2','quot-extra-3':'-19/(x-2)^2','quot-extra-4':'-17/(x-6)^2','quot-extra-5':'-64/(x-7)^2','repair-sign':'7','sign-extra-1':'3','sign-extra-2':'11','dist-delay':'-9x+4','quot-delay':'-29/(x-4)^2'};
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
test('automatic fading starts at two supports per new skill, not a fixed sequence or learner choice',()=>{
  let s=check(newLesson(),'dist-guided',2);assert.ok(validLesson(s));
  s=answer(s);assert.equal(independentEvidence(s.observations.at(-1)),false);assert.equal(submitLesson(s,'-3x-4').valid,false);
  s=check(next(s),'dist-rule',1);s=check(next(answer(s)),'dist-independent',0);
  s=answer(s);assert.equal(independentEvidence(s.observations.at(-1)),true);
  s=check(next(s),'dist-recall',0);assert.equal(LESSON_ITEMS[current(s)].activity,'recall');
  s=check(next(answer(s)),'quot-method',0);s=check(next(answer(s)),'quot-recall',0);
  s=check(next(answer(s)),'quot-guided',2);s=check(next(answer(s)),'quot-rule',1);s=check(next(answer(s)),'quot-independent',0);
  assert.ok(validLesson(JSON.parse(JSON.stringify(s))));
});
test('repeated difficulties restore one and then two supports locally, followed by fading and fresh independent practice',()=>{
  let s=until(newLesson(),'dist-independent');check(s,'dist-independent',0);
  s=check(next(answer(s,'7x-6')),'probe-sign',0);
  s=check(next(answer(s)),'repair-dist',0);
  s=check(next(answer(s,'6x-8')),'dist-extra-1',1);
  s=check(next(answer(s,'4x-11')),'dist-extra-2',1);
  s=check(next(answer(s,'9x-2')),'dist-extra-3',2);
  assert.equal(assistanceFor('D.quot',s.observations),2);
  s=check(next(answer(s)),'dist-extra-4',1);
  s=check(next(answer(s)),'dist-extra-5',0);
  s=answer(s);assert.equal(independentEvidence(s.observations.at(-1)),true);
  s=next(s);assert.equal(current(s),'dist-recall');
});
test('reveal, manual assessment, invalid input and malformed state never give independent credit',()=>{
  let s=newLesson();assert.equal(submitLesson(s,'\\frac{1}{}').valid,false);assert.equal(s.observations.length,0);
  s=revealLesson(s,'',1000);assert.equal(s.observations.at(-1).grading,'reveal');assert.equal(independentEvidence(s.observations.at(-1)),false);
  s=next(s);s=openSelfCheck(s,'unsupported form');assert.equal(s.phase,'selfcheck');assert.equal(s.observations.length,1);
  s=finishSelfCheck(s,true,1000);assert.ok(validLesson(s));assert.equal(s.observations.at(-1).grading,'manual');assert.equal(independentEvidence(s.observations.at(-1)),false);
  assert.equal(assistanceFor('F.dist',s.observations),2);
  assert.equal(validLesson({...s,queue:[...s.queue,'unknown']}),false);
  assert.equal(validLesson({...s,maxSupport:9}),false);
});
test('wrong derivative routes to probes and fresh repair, not an asserted diagnosis',()=>{
  let s=until(newLesson(),'quot-independent');
  s=check(next(answer(s,'13/(x-2)^2')),'probe-dist',0);
  s=check(next(answer(s,'-4x-9')),'probe-sign',0);
  s=check(next(answer(s)),'repair-dist',1);
  s=check(next(answer(s)),'dist-extra-1',0);
  s=check(next(answer(s)),'quot-return',0);
  s=next(answer(s));assert.equal(s.phase,'waiting');assert.equal(s.dueAt,1000+REVIEW_DELAY);
  assert.throws(()=>startDelayed(s,s.dueAt-1));
  s=check(startDelayed(s,s.dueAt),'dist-delay',0);assert.ok(validLesson(s));
  s=check(next(answer(s)),'quot-delay',0);
  s=next(answer(s));assert.equal(s.phase,'done');
  assert.equal(s.observations.filter(o=>o.delayed&&independentEvidence(o)).length,2);
  assert.ok(validLesson(s));
});
test('correct distribution probe checks quotient numerator and targets that skill alone',()=>{
  let s=until(newLesson(),'quot-independent');
  s=next(answer(s,'13/(x-2)^2'));s=check(next(answer(s)),'probe-quot',0);
  s=check(next(answer(s,'21')),'repair-quot',1);
  assert.equal(assistanceFor('F.dist',s.observations),0);
  s=check(next(answer(s)),'quot-return',0);s=next(answer(s));assert.equal(s.phase,'waiting');
});
test('persistent difficulties are bounded, reserved reviews remain unseen, and old records remain readable',()=>{
  let s=newLesson();
  assert.ok(validLesson({...s,mode:'guided'}));
  for(let i=0;s.phase==='question';i++){
    assert.ok(i<31);
    const q=LESSON_ITEMS[current(s)];
    s=next(answer(s,q.options?'sum':'0'));
  }
  assert.equal(s.phase,'waiting');assert.equal(new Set(s.queue).size,s.queue.length);
  assert.ok(!s.queue.includes('dist-delay')&&!s.queue.includes('quot-delay'));
  assert.ok(s.observations.some(o=>o.itemId==='repair-sign'&&o.maxSupport===2));
  assert.equal(s.observations.filter(independentEvidence).length,0);
});
