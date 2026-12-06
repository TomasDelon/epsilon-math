// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSE_ITEMS, COURSE_SKILLS } from '../src/renderer/course-items.js';
import { gradePracticeItem, independentEvidence } from '../src/renderer/adaptive-lesson-model.js';
import * as C from '../src/renderer/course-model.js';
const fresh=()=>C.selectCourse(C.newCourse(),'sciences-po');
const current=c=>c.session.queue[c.session.index];
const begin=(c,kind,skill=null,now=1000)=>{const n=C.beginCourse(c,kind,skill,null,now);assert.ok(n&&C.validCourse(n));return n;};
const finish=(c,raw,at=1000)=>{const s=c.session,r=C.submitCourse(s,raw??COURSE_ITEMS[current(c)].answer,at);assert.equal(r.valid,true,r.error);return C.saveCourseSession(c,r.state);};
const next=c=>C.saveCourseSession(c,C.advanceCourse(c.session,C.archivedObservations(c)));
const answer=(c,raw,at=1000)=>next(finish(c,raw,at));
const skip=(c,at=1000)=>next(C.saveCourseSession(c,C.skipCourse(c.session,'',at)));
test('44 new items have checked authored answers, distinct IDs and safe supported domains',()=>{
 const expected={
 'sp-sign-d1':'13','sp-sign-d2':'19','sp-dist-d1':'-12x+5','sp-dist-d2':'-14x-3','sp-quot-d1':'-25/(x-3)^2','sp-quot-d2':'-29/(x-4)^2',
 'sp-sign-p1':'23','sp-sign-p2':'16','sp-sign-p3':'27','sp-sign-p4':'14','sp-sign-p5':'21','sp-sign-p6':'28',
 'sp-dist-p1':'-12x-7','sp-dist-p2':'-6x+11','sp-dist-p3':'-13x-8','sp-dist-p4':'-15x+6','sp-dist-p5':'-16x-9','sp-dist-p6':'-18x+7',
 'sp-quot-p1':'-17/(x-2)^2','sp-quot-p2':'-38/(x-5)^2','sp-quot-p3':'-23/(x-3)^2','sp-quot-p4':'-39/(x-4)^2','sp-quot-p5':'-23/(x-2)^2','sp-quot-p6':'-49/(x-5)^2',
 'sp-sign-r1':'ab','sp-sign-r2':'xy','sp-sign-r3':'ac','sp-dist-r1':'-b-c','sp-dist-r2':'-x+y','sp-dist-r3':'-a-c',
 'sp-quot-r1':'(xc-by)/c^2','sp-quot-r2':'(ay-xb)/y^2','sp-quot-r3':'(xc-az)/c^2',
 'sp-quot-c1':'nonzero','sp-quot-c2':'nonzero','sp-quot-c3':'zero','sp-quot-m1':'quotient','sp-quot-m2':'quotient',
 'sp-sign-l1':'17','sp-sign-l2':'29','sp-dist-l1':'-19x-6','sp-dist-l2':'-17x+8','sp-quot-l1':'-34/(x-7)^2','sp-quot-l2':'-51/(x-5)^2'};
 assert.deepEqual(Object.keys(COURSE_ITEMS).filter(id=>id.startsWith('sp-')).sort(),Object.keys(expected).sort());
 for(const [id,value] of Object.entries(expected))assert.deepEqual(gradePracticeItem(COURSE_ITEMS[id],value),{valid:true,correct:true},id);
 assert.equal(gradePracticeItem(COURSE_ITEMS['sp-quot-p1'],'-17(x-1)/((x-2)^2*(x-1))').valid,false);
 assert.equal(gradePracticeItem(COURSE_ITEMS['sp-dist-p1'],'\\frac{2}{}').valid,false);
 assert.deepEqual(gradePracticeItem(COURSE_ITEMS['sp-quot-p1'],'-17/(x^2-4x+4)'),{valid:true,correct:true});
 for(const k of COURSE_SKILLS)for(const p of k.prerequisites)assert.ok(COURSE_SKILLS.some(x=>x.id===p));
});
test('diagnostic distinguishes passed, failed and skipped without claiming execution mastery',()=>{
 let c=begin(fresh(),'recommended');
 assert.equal(c.session.kind,'diagnostic');assert.deepEqual(c.session.queue,['sp-sign-d1','sp-dist-d1','sp-quot-d1','s4-s-index-d1','s4-s-arith-d1','s4-s-geom-d1']);
 assert.equal(c.session.maxSupport,0);
 c=answer(c,'13');c=answer(c,'0');c=skip(c);while(c.session.phase==='question')c=skip(c);
 assert.equal(c.session.phase,'done');
 const s=C.courseSummary(c,null,1000);
 assert.deepEqual(s.skills.slice(0,3).map(x=>x.status),['Diagnostic passed','Needs practice','Not yet assessed']);
 assert.equal(s.independent,0);assert.equal(s.repair,1);assert.equal(s.unassessed,COURSE_SKILLS.length-2);
 assert.equal(s.diagnostic,COURSE_SKILLS.length-5);assert.equal(c.session.observations.at(-1).grading,'skip');
 assert.ok(C.planQueue(C.courseObservations(c),'diagnostic',null,1000).includes('sp-quot-d2'));
 assert.ok(C.planQueue(C.courseObservations(c),'recommended',null,1000)[0].startsWith('sp-dist-p'));
 const direct=begin(c,'skill','D.quot');
 assert.equal(current(direct),'sp-quot-p1');assert.equal(direct.session.maxSupport,2);
});
test('automatic support continues from initial placement and recovers after repeated difficulty',()=>{
 let c=begin(fresh(),'diagnostic');c=answer(c);c=answer(c);c=answer(c);while(c.session.phase==='question')c=skip(c);
 c=begin(c,'skill','D.quot'); // first recall entries may precede execution, but are never support evidence
 while(c.session.phase==='question'&&COURSE_ITEMS[current(c)].activity!=='solve')c=answer(c);
 assert.equal(c.session.maxSupport,0);
 c=answer(c,'0');while(c.session.phase==='question'&&COURSE_ITEMS[current(c)].activity!=='solve')c=answer(c);
 assert.equal(c.session.maxSupport,0);
 c=answer(c,'0');assert.equal(C.courseSupport('D.quot',C.courseObservations(c)),1);
 assert.equal(C.courseSupport('F.sign',C.courseObservations(c)),0);
 assert.equal(C.courseSupport('F.dist',C.courseObservations(c)),0);
 let d=begin(fresh(),'skill','F.dist');assert.equal(d.session.maxSupport,2);
 d=answer(d);assert.equal(d.session.maxSupport,1);d=answer(d);assert.equal(d.session.maxSupport,0);d=answer(d);
 assert.ok(C.skillEvidence('F.dist',C.courseObservations(d)).independent);
});
test('recall due times, fresh mixed checks, and independent execution evidence remain distinct',()=>{
 let c=begin(fresh(),'skill','F.dist');c=answer(c,undefined,1000);c=answer(c,undefined,2000);c=answer(c,undefined,3000);
 c=C.endCourse(c,4000);
 assert.ok(C.validCourse(c));assert.equal(c.history.at(-1).grading,'skip');
 const obs=C.courseObservations(c);
 assert.deepEqual(C.planQueue(obs,'review',null,4000),['sp-dist-r1']);
 assert.ok(!C.planQueue(obs,'review',null,602999).includes('sp-dist-l1'));
 assert.ok(C.planQueue(obs,'review',null,603000).includes('sp-dist-l1'));
 c=begin(c,'review',null,4000);assert.equal(current(c),'sp-dist-r1');assert.equal(c.session.maxSupport,0);
 c=answer(c,'-b-c',5000);assert.equal(c.session.phase,'done');
 assert.ok(!C.planQueue(C.courseObservations(c),'review',null,604999).includes('sp-dist-r2'));
 assert.ok(C.planQueue(C.courseObservations(c),'review',null,605000).includes('sp-dist-r2'));
 c=begin(c,'review',null,605000);
 assert.ok(c.session.queue.includes('sp-dist-l1'));assert.ok(c.session.queue.includes('sp-dist-r2'));
 while(c.session.phase==='question')c=answer(c,undefined,606000);
 const s=C.courseSummary(c,null,606000);
 assert.equal(s.recall,1);assert.equal(s.independent,1);assert.equal(s.retained,1);
 assert.equal(s.skills.find(x=>x.skill==='F.dist').status,'Rechecked later');
 assert.equal(new Set(C.courseObservations(c).map(o=>o.itemId)).size,C.courseObservations(c).length);
});
test('formula and condition recalls are separate and manual/reveal/skip cannot manufacture independence',()=>{
 let c=begin(fresh(),'skill','D.quot');c=answer(c);c=answer(c);c=answer(c);c=C.endCourse(c,2000);
 c=begin(c,'review',null,2000);
 assert.deepEqual(new Set(c.session.queue.map(id=>COURSE_ITEMS[id].topic)),new Set(['quotient-formula','quotient-condition']));
 let s=C.openCourseSelfCheck(c.session,'unsupported form');
 c=C.saveCourseSession(c,C.finishCourseSelfCheck(s,true,2001));
 assert.equal(independentEvidence(c.session.observations[0]),false);c=next(c);
 c=C.saveCourseSession(c,C.revealCourse(c.session,'',2002));
 assert.equal(independentEvidence(c.session.observations.at(-1)),false);c=next(c);
 assert.equal(c.session.phase,'done');assert.equal(C.courseSummary(c,null,2002).recall,0);
});
test('resume, course switch, explicit end and invalid records preserve unique attempt history',()=>{
 let c=begin(fresh(),'skill','F.sign');c=finish(c,'23',1000);
 const old=c.session;c=C.selectCourse(c,'algebra');c=C.selectCourse(c,'sciences-po');assert.deepEqual(c.session,old);
 assert.ok(C.validCourse(JSON.parse(JSON.stringify(c))));
 assert.throws(()=>C.beginCourse(c,'diagnostic',null,null,2000),/Resume or end/);
 c=C.endCourse(c,2000);assert.equal(c.session,null);assert.equal(c.history.length,1);
 assert.equal(C.validCourse({...c,history:[...c.history,...c.history]}),false);
 assert.equal(C.validCourse({...c,selection:'unknown'}),false);
 const n=begin(c,'skill','F.sign');assert.ok(!n.session.queue.includes('sp-sign-p1'));
 assert.ok(n.session.queue.every(id=>!COURSE_ITEMS[id].delayed));
});
test('unassessed skills are not failures and unused reserved questions are never scheduled early',()=>{
 const c=fresh();const s=C.courseSummary(c,null,1000);
 assert.equal(s.unassessed,COURSE_SKILLS.length);assert.equal(s.repair,0);assert.equal(s.due,0);assert.deepEqual(C.planQueue([],'review',null,1000),[]);
 assert.deepEqual(C.planQueue([],'recommended',null,1000),['sp-sign-d1','sp-dist-d1','sp-quot-d1','s4-s-index-d1','s4-s-arith-d1','s4-s-geom-d1']);
 assert.ok(C.planQueue([],'skill','D.quot',1000).every(id=>!COURSE_ITEMS[id].delayed));
});

test('ending an unfinished skill preserves the raw draft without awarding mastery',()=>{
 let c=begin(fresh(),'skill','F.sign');
 c=C.saveCourseSession(c,{...c.session,draft:'23'});
 const ended=C.endCourse(c,3000);
 assert.equal(ended.session,null);assert.equal(c.session.draft,'23');
 assert.equal(ended.history.at(-1).raw,'23');
 assert.equal(ended.history.at(-1).outcome,'skipped');
 assert.equal(ended.history.at(-1).grading,'skip');
 assert.equal(C.courseSummary(ended,null,3000).independent,0);
 assert.ok(C.validCourse(ended));
});

test('switching directly between skills preserves drafts, support and queues without duplicate observations',()=>{
 let c=begin(fresh(),'skill','F.dist');c=answer(c,undefined,1000);
 c=C.saveCourseSession(c,{...c.session,draft:'-6x+11'});
 const held=structuredClone(c.session);
 c=C.openCourse(c,'skill','Q.roots',null,2000);
 assert.equal(c.session.skill,'Q.roots');assert.deepEqual(c.paused,[held]);
 assert.equal(c.history.length,0);assert.equal(C.courseObservations(c).length,1);
 assert.equal(C.reservedItems(c).size,c.session.queue.length+held.queue.length);
 const root=structuredClone(c.session);
 c=C.openCourse(c,'skill','F.dist',null,3000);
 assert.deepEqual(c.session,held);assert.deepEqual(c.paused,[root]);
 assert.ok(C.validCourse(JSON.parse(JSON.stringify(c))));
 assert.equal(C.validCourse({...c,paused:[...c.paused,c.session]}),false);
 const forged=structuredClone(c);forged.paused[0].queue[0]=c.session.queue[0];
 assert.equal(C.validCourse(forged),false);
});
test('reserved questions cannot leak into a new mixed or recall queue',()=>{
 let c=C.openCourse(fresh(),'recommended',null,null,1000);
 const placed=structuredClone(c.session);
 c=C.openCourse(c,'skill','D.quot',null,2000);
 assert.ok(c.session.queue.every(id=>!placed.queue.includes(id)));
 assert.deepEqual(c.paused,[placed]);
 assert.equal(C.courseObservations(c).length,0);
 c=C.openCourse(c,'diagnostic',null,null,3000);
 assert.deepEqual(c.session,placed);assert.equal(c.paused.length,1);
});
