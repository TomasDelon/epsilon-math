// @ts-nocheck
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../src/renderer/course-model.js';
import {COURSE_ITEMS} from '../src/renderer/course-items.js';
import {independentEvidence,assistanceFor} from '../src/renderer/adaptive-lesson-model.js';
import {emptySketch} from '../src/renderer/reasoning/sketch-model.mjs';
const items=Object.values(COURSE_ITEMS);
test('manual course answers receive progressively less displayed help without becoming independent evidence',()=>{
 let c=C.beginCourse(C.selectCourse(C.newCourse(),'sciences-po'),'skill','M.domain',null,1000);
 const levels=[];
 while(c.session.phase==='question'){
  const q=COURSE_ITEMS[c.session.queue[c.session.index]];assert.equal(q.inputType,'manual-written');levels.push(c.session.visible);
  let r=C.submitCourse(c.session,'x and y satisfy the stated inequalities; I justify the excluded boundaries.',1100+c.session.index);
  assert.ok(r.valid&&r.manual);assert.equal(r.state.phase,'selfcheck');
  c=C.saveCourseSession(c,C.finishCourseSelfCheck(r.state,true,1200+c.session.index));
  c=C.saveCourseSession(c,C.advanceCourse(c.session,C.archivedObservations(c)));
 }
 assert.deepEqual(levels,[2,2,1,1]);
 const observations=C.courseObservations(c);assert.equal(C.courseSupport('M.domain',observations),0);
 assert.ok(observations.every(o=>o.grading==='manual'&&o.maxSupport===3&&!independentEvidence(o)));
 assert.equal(C.skillEvidence('M.domain',observations).independent,false);
 assert.equal(C.skillEvidence('M.domain',observations).retained,false);
 assert.ok(C.reviewEntries(observations).some(entry=>entry.skill==='M.domain'&&entry.type==='mixed'));
 assert.equal(assistanceFor('M.domain',observations),2,'Legacy assistance stays unchanged unless manual trials are explicitly enabled');
});
test('manual difficulty restores targeted assistance but never changes stored grading',()=>{
 const observation=(id,outcome)=>({itemId:id,skill:'M.domain',activity:'solve',grading:'manual',outcome,maxSupport:3,fresh:true,delayed:false,at:1,raw:'A full written answer'});
 const events=[1,2,3,4].map(i=>observation('success'+i,'self-correct'));
 assert.equal(C.courseSupport('M.domain',events),0);
 events.push(observation('difficulty1','self-practice'));assert.equal(C.courseSupport('M.domain',events),0);
 events.push(observation('difficulty2','self-practice'));assert.equal(C.courseSupport('M.domain',events),1);
 assert.equal(C.courseSupport('D.poly',events),2);
 assert.ok(events.every(o=>!independentEvidence(o)));
});
test('complete written answers are bounded and cannot forge automatic course observations',()=>{
 const q=items.find(q=>q.inputType==='manual-written'&&q.activity==='solve');assert.ok(q);
 assert.equal(C.gradeCourseItem(q,'').valid,false);
 assert.deepEqual(C.gradeCourseItem(q,'a'.repeat(4000)),{valid:true,manual:true});
 assert.equal(C.gradeCourseItem(q,'a'.repeat(4001)).valid,false);
 const record={itemId:q.id,skill:q.skill,activity:q.activity,delayed:false,placement:false,fresh:true,at:1,raw:'reasoning',maxSupport:0,grading:'automatic',outcome:'correct'};
 assert.equal(C.validCourse({...C.newCourse(),history:[record]}),false);
});
test('empty or malformed sketches never open self-review and real drawings remain manual',()=>{
 const q=items.find(q=>q.inputType==='manual-sketch');assert.ok(q);
 assert.equal(C.gradeCourseItem(q,emptySketch()).valid,false);
 assert.equal(C.gradeCourseItem(q,'{"version":2,"strokes":[]}').valid,false);
 const raw=JSON.stringify({version:1,strokes:[[[0.1,0.2],[0.4,0.6]]]});
 assert.deepEqual(C.gradeCourseItem(q,raw),{valid:true,manual:true});
});
