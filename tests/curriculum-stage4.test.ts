// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {STAGE4_SKILLS,STAGE4_ITEMS,STAGE4_RECALL_TOPICS} from '../src/renderer/curriculum-stage4.js';
import {COURSE_ITEMS,COURSE_SKILLS,RECALL_TOPICS} from '../src/renderer/course-items.js';
import {gradeRealSet,parseRealSet,equalRealSets} from '../src/renderer/real-set.js';
import * as C from '../src/renderer/course-model.js';
import {independentEvidence} from '../src/renderer/adaptive-lesson-model.js';

// Independent answer ledger, reviewed against the concrete authored questions.
// The eight columns are diagnostic, five practice variants and two delayed variants.
const expected={
 'S.index':['7','7','6','12','10','8','14','11'],
 'S.arith':['-4','29','-9','22','-3','-4','33','22'],
 'S.geom':['3','324','4','-24','2/5','9','1','2048'],
 'S.asum':['50','140','44','126','54','0','108','125'],
 'S.gsum':['160','242','62','42','-25','11','121','255'],
 'S.diff':['up','up','down','up','constant','down','up','down'],
 'S.bound':['3','2','4','5','1','6','3','2'],
 'Q.delta':['9','48','0','-63','-11','144','25','-7'],
 'Q.roots':['{4,5}','{1/2,3}','{-5}','empty','{-2,3}','{-3/2}','{-3,6}','empty'],
 'Q.sign':['(-inf,3)U(5,inf)','(2,5)','R\\{-3}','empty','R\\{6}','empty','(-inf,-3)U(2,inf)','(-inf,-3)U(-2,inf)'],
 'Q.ineq':['[4,7]','[2,5]','{7}','{4}','empty','R','(-inf,-3]U[5,inf)','(-inf,-4)U(1,inf)'],
 'R.sqrt':['[4,inf)','[7/5,inf)','(-inf,6]','(-9/2,inf)','(-inf,5/2)','[-2,inf)','(5/6,inf)','(-inf,21/5]'],
 'R.den':['R\\{-3,5}','R\\{2,7}','R\\{-4,-1}','R\\{6}','R\\{3,8}','R\\{-7,2}','R\\{1,9}','R\\{-5,-2}'],
 'R.log':['(9/2,inf)','(-inf,5)','(-inf,2)U(7,inf)','(2,8)','R\\{4}','R','(-inf,1)U(3,inf)','empty'],
 'R.domain':['R','R','R\\{6}','[-3,5)U(5,inf)','(2,8)U(8,inf)','(-1,10]','R\\{-9}','[4,7)U(7,inf)'],
 'R.equations':['{14}','{3}','{5}','empty','(ln(8)-2)/3','(e^3+5)/2','{8}','{2}'],
 'R.logineq':['[4,inf)','(-inf,3)','(-3/4,-1/2)','[4,9/2)','(9/5,inf)','(-7/3,-2]','(-inf,7/2]','(5/6,1)'],
 'R.affine':['-3','7/2','7','up','3','6','down','-5/3'],
};
const suffix=['d1','p1','p2','p3','p4','p5','l1','l2'];
test('stage 4: independent answer ledger covers all 144 non-recall fixtures',()=>{
 assert.deepEqual(STAGE4_SKILLS.map(k=>k.id),Object.keys(expected));
 let objective=0,manual=0;
 for(const [skill,answers] of Object.entries(expected)){
  assert.equal(answers.length,suffix.length);
  for(let i=0;i<suffix.length;i++){
   const id='s4-'+skill.toLowerCase().replace('.','-')+'-'+suffix[i],q=COURSE_ITEMS[id];
   assert.ok(q,id);
   const answer=answers[i],g=C.gradeCourseItem(q,answer);
   if(q.inputType==='manual-expression'){assert.deepEqual(g,{valid:true,manual:true});manual++;}
   else {assert.deepEqual(g,{valid:true,correct:true},id);objective++;}
   assert.equal(q.delayed===true,i>=6,id);
   assert.equal(q.placement===true,i===0,id);
  }
 }
 assert.equal(objective,142);assert.equal(manual,2);
});
test('stage 4: rational set equality checks all points, endpoints, unions and holes exactly',()=>{
 const equivalent=[
 ['{2,1,1}','{1,2}'],['[2,2]','{2}'],['R','(-inf,inf)'],['ℝ','R'],
 ['R\\{-2,3}','(-inf,-2)U(-2,3)U(3,inf)'],
 ['(-inf,0)U{0}U(0,inf)','R'],['[1,2]U(2,3)','[1,3)'],
 [']-inf;1/2]','(-inf,0.5]'],['[2/6,3/2)','[1/3,1.5)'],
 ['(0,0)','empty'],['∅','{}'],
 ];
 for(const [a,b] of equivalent)assert.deepEqual(gradeRealSet(a,b),{valid:true,correct:true},a);
 for(const [a,b] of [
 ['[0,1]','(0,1]'],['(-inf,2]','(-inf,2)'],['[1,2)U(2,3]','[1,3]'],
 ['R\\{1}','R'],['[1/3,2]','[0.3333,2]'],['{2}','{2,3}'],['empty','R'],
 ])assert.deepEqual(gradeRealSet(a,b),{valid:true,correct:false},a);
 for(const raw of ['', '[1,', '[inf,3]', '[-inf,2]', '(5,2)', '{1/0}', '{sqrt(2)}','[1,2]U','1,2','x>4','(,2)'])assert.equal(gradeRealSet(raw,'R').valid,false,raw);
});
test('stage 4: automatic set grading keeps the original excluded denominator points and strict log boundaries',()=>{
 const cancel=COURSE_ITEMS['s4-r-den-p4'];
 assert.equal(C.gradeCourseItem(cancel,'R\\{8}').correct,false);
 assert.equal(C.gradeCourseItem(cancel,'(-inf,3)U(3,8)U(8,inf)').correct,true);
 assert.equal(C.gradeCourseItem(COURSE_ITEMS['s4-r-log-p2'],'(-inf,2]U[7,inf)').correct,false);
 assert.equal(C.gradeCourseItem(COURSE_ITEMS['s4-r-sqrt-p3'],'[-9/2,inf)').correct,false);
 assert.equal(C.gradeCourseItem(COURSE_ITEMS['s4-q-ineq-p2'],'{7}').correct,true);
 assert.equal(C.gradeCourseItem(COURSE_ITEMS['s4-q-roots-p3'],'empty').correct,true);
 assert.equal(C.gradeCourseItem(COURSE_ITEMS['s4-s-arith-p1'],'29+x-x').valid,false);
});
test('stage 4: recall objectives have distinct IDs, two variants and valid author-supplied responses',()=>{
 assert.equal(STAGE4_ITEMS.length,210);
 assert.equal(STAGE4_RECALL_TOPICS.length,33);
 assert.equal(Object.keys(COURSE_ITEMS).length,710);assert.equal(COURSE_SKILLS.length,62);
 assert.equal(RECALL_TOPICS.length,87);
 assert.equal(new Set(STAGE4_ITEMS.map(q=>q.id)).size,STAGE4_ITEMS.length);
 assert.equal(new Set(STAGE4_RECALL_TOPICS.map(q=>q.id)).size,33);
 for(const t of STAGE4_RECALL_TOPICS){
  const pool=STAGE4_ITEMS.filter(q=>q.topic===t.id);
  assert.equal(pool.length,2,t.id);
  for(const q of pool){
   assert.equal(q.activity,'recall');assert.equal(q.skill,t.skill);assert.equal(q.rule,undefined);
   assert.deepEqual(C.gradeCourseItem(q,q.answer),{valid:true,correct:true},q.id);
  }
 }
 const all=new Set();
 for(const k of COURSE_SKILLS){for(const p of k.prerequisites)assert.ok(all.has(p),p+' before '+k.id);all.add(k.id);}
});
test('stage 4: automatic help fades on new exact set questions and queues a genuinely fresh delayed item',()=>{
 let c=C.selectCourse(C.newCourse(),'sciences-po');
 c=C.beginCourse(c,'skill','Q.roots',null,1000);
 assert.deepEqual(c.session.queue.slice(0,3),['s4-q-roots-p1','s4-q-roots-p2','s4-q-roots-p3']);
 for(let i=0;i<3;i++){
  const q=COURSE_ITEMS[c.session.queue[c.session.index]];
  assert.equal(c.session.maxSupport,2-i);
  const r=C.submitCourse(c.session,q.answer,1000+i);
  assert.equal(r.correct,true);assert.equal(independentEvidence(r.state.observations.at(-1)),i===2);
  c=C.saveCourseSession(c,C.advanceCourse(r.state,C.archivedObservations(c)));
 }
 const obs=C.courseObservations(c);
 assert.equal(C.skillEvidence('Q.roots',obs).independent,true);
 assert.ok(!C.planQueue(obs,'review',null,601001).includes('s4-q-roots-l1'));
 assert.ok(C.planQueue(obs,'review',null,601002).includes('s4-q-roots-l1'));
 assert.ok(C.validCourse(JSON.parse(JSON.stringify(c))));
});
test('stage 4: transcendental exact expressions require manual assessment without manufacturing an automatic grade',()=>{
 let c=C.selectCourse(C.newCourse(),'sciences-po');
 c=C.beginCourse(c,'skill','R.equations',null,1000);
 while(c.session.queue[c.session.index]!=='s4-r-equations-p4'){
  const q=COURSE_ITEMS[c.session.queue[c.session.index]];
  const r=C.submitCourse(c.session,q.answer,1000);
  assert.equal(r.correct,true);c=C.saveCourseSession(c,C.advanceCourse(r.state,C.archivedObservations(c)));
 }
 const invalid=C.submitCourse(c.session,'',1001);assert.equal(invalid.valid,false);
 const r=C.submitCourse(c.session,'(ln(8)-2)/3',1002);
 assert.equal(r.manual,true);assert.equal(r.correct,undefined);assert.equal(r.state.phase,'selfcheck');assert.equal(r.state.observations.length,3);
 c=C.saveCourseSession(c,C.finishCourseSelfCheck(r.state,true,1003));
 const obs=c.session.observations.at(-1);
 assert.equal(obs.grading,'manual');assert.equal(obs.outcome,'self-correct');assert.equal(independentEvidence(obs),false);
 const forged=structuredClone(c);forged.session.observations.at(-1).grading='automatic';forged.session.observations.at(-1).outcome='correct';forged.session.observations.at(-1).maxSupport=0;
 assert.equal(C.validCourse(forged),false);
});
