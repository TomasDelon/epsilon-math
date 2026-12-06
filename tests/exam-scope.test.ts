// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSE_ITEMS,COURSE_SKILLS} from '../src/renderer/course-items.js';
import {independentEvidence} from '../src/renderer/adaptive-lesson-model.js';
import {EXAM_SCOPE_POLICY,EXAM_SCOPE_TOPICS,EXAM_SKILL_IDS,REMEDIATION_SKILL_IDS,EXAM_REMEDIATION_LIMIT,isExamSkill,isRemediationSkill} from '../src/renderer/exam-scope.js';
import * as C from '../src/renderer/course-model.js';
const fresh=()=>C.selectCourse(C.newCourse(),'sciences-po');
const open=(c,kind,skill=null,now=1000)=>{const n=C.openExamCourse(c,kind,skill,null,now);assert.ok(n&&C.validCourse(n));return n;};
const answer=(c,raw,at=1000)=>{
 const q=COURSE_ITEMS[c.session.queue[c.session.index]],result=C.submitCourse(c.session,raw??q.answer,at);
 assert.equal(result.valid,true,result.error);assert.ok(!result.manual);
 c=C.saveCourseSession(c,result.state);
 return C.saveCourseSession(c,C.advanceCourse(c.session,C.archivedObservations(c)));
};

test('exam scope exposes six families while retaining every historical skill and activity',()=>{
 assert.deepEqual(EXAM_SCOPE_TOPICS.map(t=>t.title),['Sequences','Quadratics','Reference functions','Differentiation','Tangents','Function study']);
 assert.equal(EXAM_SKILL_IDS.length,29);assert.equal(new Set(EXAM_SKILL_IDS).size,29);
 assert.ok(EXAM_SKILL_IDS.every(id=>!id.startsWith('F.')&&!id.startsWith('M.')));
 assert.ok(REMEDIATION_SKILL_IDS.every(id=>COURSE_SKILLS.some(k=>k.id===id)));
 for(const id of ['M.eval','M.partial','M.hessian','F.system','Q.vertex','S.affine','O.econ','O.model']){
  assert.equal(isExamSkill(id),false,id);assert.equal(isRemediationSkill(id),false,id);
  assert.ok(COURSE_SKILLS.some(k=>k.id===id),id+' historical definition');
 }
 assert.equal(COURSE_SKILLS.length,62);assert.equal(Object.keys(COURSE_ITEMS).length,710);
 assert.equal(isRemediationSkill('F.dist'),true);assert.equal(isExamSkill('F.dist'),false);
});

test('starting checks and progress omit extensions, and a fresh learner has no obligatory remediation',()=>{
 const c=fresh(),summary=C.examCourseSummary(c,null,1000);
 assert.equal(summary.total,29);assert.equal(summary.unassessed,29);assert.equal(summary.repair,0);
 assert.equal(summary.diagnostic,6);assert.equal(summary.hasPractice,false);
 assert.deepEqual(C.planExamQueue([],'recommended',null,1000),[]);
 assert.deepEqual(C.planExamQueue([],'review',null,1000),[]);
 const queue=C.planExamQueue([],'diagnostic',null,1000);
 assert.equal(queue.length,EXAM_REMEDIATION_LIMIT);
 assert.deepEqual(queue.map(id=>COURSE_ITEMS[id].skill),['S.arith','Q.roots','R.log','D.quot']);
 assert.ok(queue.every(id=>isExamSkill(COURSE_ITEMS[id].skill)));
 for(const id of ['M.partial','F.system','Q.vertex'])assert.throws(()=>C.openExamCourse(c,'skill',id,null,1000),/outside/);
});

test('focused support fades 2 to 1 to 0 and ends after an independent answer without consuming unused variants',()=>{
 let c=open(fresh(),'skill','F.dist');
 const queue=[...c.session.queue];assert.equal(queue.length,4);assert.equal(c.session.policy,EXAM_SCOPE_POLICY);
 assert.equal(c.session.maxSupport,2);c=answer(c,undefined,1000);
 assert.equal(c.session.maxSupport,1);c=answer(c,undefined,2000);
 assert.equal(c.session.maxSupport,0);c=answer(c,undefined,3000);
 assert.equal(c.session.phase,'done');assert.deepEqual(c.session.queue,queue.slice(0,3));
 assert.deepEqual(c.session.observations.map(o=>o.maxSupport),[2,1,0]);
 assert.equal(c.session.observations.filter(independentEvidence).length,1);
 assert.ok(c.session.observations.every(o=>o.outcome==='correct'));
 assert.equal(C.reservedItems(c).has(queue[3]),false);
 assert.equal(C.courseObservations(c).some(o=>o.itemId===queue[3]),false);
 assert.equal(C.planExamQueue(C.courseObservations(c),'skill','F.dist',4000)[0],queue[3]);
 assert.ok(C.validCourse(JSON.parse(JSON.stringify(c))));
 const again=open(c,'skill','F.dist',4000);assert.equal(again.session.maxSupport,0);
 const done=answer(again,undefined,5000);assert.equal(done.session.queue.length,1);assert.equal(done.session.phase,'done');
});

test('repeated difficulties restore help only for the target; unknown prerequisites are not forced',()=>{
 let c=C.beginCourse(fresh(),'diagnostic',null,null,1000);
 // Give the quotient rule an independently passed placement while keeping all
 // other starting questions unattempted and uncredited.
 const id='sp-quot-d1',q=COURSE_ITEMS[id];
 const obs={itemId:id,skill:q.skill,activity:q.activity,at:1000,outcome:'correct',grading:'automatic',raw:q.answer,maxSupport:0,fresh:true,delayed:!!q.delayed,placement:!!q.placement};
 c={...fresh(),history:[obs]};assert.ok(C.validCourse(c));
 c=open(c,'skill','D.quot',2000);assert.equal(c.session.maxSupport,0);
 c=answer(c,'0',2001);assert.equal(c.session.maxSupport,0);
 c=answer(c,'0',2002);assert.equal(c.session.maxSupport,1);
 assert.equal(C.courseSupport('F.sign',C.courseObservations(c)),2);
 const planned=C.planExamQueue(C.courseObservations(c),'recommended',null,3000,C.reservedItems(c));
 assert.ok(planned.every(id=>COURSE_ITEMS[id].skill==='D.quot'));
 assert.ok(!planned.some(id=>COURSE_ITEMS[id].skill.startsWith('F.')));
});

test('manual comparison or a revealed solution cannot trigger independent early completion',()=>{
 let c=open(fresh(),'skill','F.dist'),s=C.openCourseSelfCheck(c.session,'My own method');
 c=C.saveCourseSession(c,C.finishCourseSelfCheck(s,true,1000));
 c=C.saveCourseSession(c,C.advanceCourse(c.session,C.archivedObservations(c)));
 assert.equal(c.session.phase,'question');assert.equal(c.session.queue.length,4);
 assert.equal(independentEvidence(c.session.observations[0]),false);assert.equal(c.session.observations[0].maxSupport,3);
 c=C.saveCourseSession(c,C.revealCourse(c.session,'',2000));
 c=C.saveCourseSession(c,C.advanceCourse(c.session,C.archivedObservations(c)));
 assert.equal(c.session.phase,'question');assert.equal(c.session.queue.length,4);
 assert.equal(C.examCourseSummary(c).independent,0);
 const forged={...c.session,policy:'unknown'};assert.equal(C.validSession(forged),false);
});

test('scope changes preserve old multivariable drafts and history without counting or recommending them',()=>{
 let c=C.beginCourse(fresh(),'skill','M.partial',null,1000);
 c=C.saveCourseSession(c,{...c.session,draft:'12x^2y^2+7y'});
 const held=structuredClone(c.session);
 c=open(c,'skill','D.quot',2000);
 assert.deepEqual(c.paused,[held]);assert.ok(c.session.queue.every(id=>!COURSE_ITEMS[id].skill.startsWith('M.')));
 assert.equal(C.examCourseSummary(c).skills.some(s=>s.skill.startsWith('M.')),false);
 const restored=C.openCourse(c,'skill','M.partial',null,3000);assert.deepEqual(restored.session,held);
 assert.ok(C.validCourse(JSON.parse(JSON.stringify(restored))));
 const observed=C.saveCourseSession(restored,C.submitCourse(restored.session,COURSE_ITEMS[held.queue[0]].answer,4000).state);
 const summary=C.examCourseSummary(observed,null,100000000);
 assert.equal(summary.independent,0);assert.equal(summary.due,0);assert.equal(summary.repair,0);
 assert.ok(C.planExamQueue(C.courseObservations(observed),'review',null,100000000).every(id=>!COURSE_ITEMS[id].skill.startsWith('M.')));
});

test('a legacy and scoped session of the same skill can coexist with disjoint reserved items',()=>{
 let c=C.beginCourse(fresh(),'skill','F.dist',null,1000);
 c={...c,session:{...c.session,queue:c.session.queue.slice(0,1),draft:'-12x-7'}};
 assert.ok(C.validCourse(c));const old=structuredClone(c.session);
 c=open(c,'skill','F.dist',2000);
 assert.deepEqual(c.paused,[old]);assert.equal(c.session.policy,EXAM_SCOPE_POLICY);
 assert.ok(c.session.queue.every(id=>!old.queue.includes(id)));
 const held=structuredClone(c.session);c=open(c,'skill','Q.roots',3000);c=open(c,'skill','F.dist',4000);
 assert.deepEqual(c.session,held);assert.ok(C.validCourse(JSON.parse(JSON.stringify(c))));
 assert.equal(C.validCourse({...c,paused:[...c.paused,c.session]}),false);
});
