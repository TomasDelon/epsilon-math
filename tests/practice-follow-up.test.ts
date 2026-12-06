import {SCIENCES_PO_TOPIC_PAPERS,SCIENCES_PO_EXAM_PAPERS} from '../src/renderer/sciences-po-papers.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {FOLLOW_UP_PART_SKILLS,examFollowUpTargets,compoundFollowUpTargets} from '../src/renderer/practice-follow-up.js';
import {SKILL_MAP} from '../src/renderer/course-items.js';
import {EXAM_PAPERS} from '../src/renderer/exam-papers.js';
import {COMPOUND_PROBLEMS} from '../src/renderer/compound-problem.js';
import * as E from '../src/renderer/exam-model.js';
import * as M from '../src/renderer/multipart-model.js';
const copy=(v:any)=>JSON.parse(JSON.stringify(v));
const reasoning=(...values:string[])=>({kind:'reasoning',rows:values.map(value=>({kind:'math',value}))});
const answers=()=>[
 reasoning("C'(x)=2-50/x^2",'=(2x^2-50)/x^2'),
 {kind:'sign',points:['1','5','10'],pointSigns:['-','0','+'],intervalSigns:['-','+']},
 {kind:'variation',points:['1','5','10'],values:['56','24','29'],directions:['decreasing','increasing']},
 {quantity:'500',quantityUnit:'items',cost:'24',costUnit:'eur-per-item'},
 {explanation:'Average cost decreases to 500 items, then increases. The minimum is EUR24 per item; this does not establish a causal mechanism.'},
];
function submittedExam(){
 let s=E.newExam('exam-functions-b-v1',{now:1000});
 answers().forEach((raw,i)=>{s=E.saveExamDraft(s,i,raw);});
 return E.submitExam(s,{now:2000});
}
function completedCompound(matches=true){
 let s=M.newMultipart('workshop-free-study-b-v1');
 answers().forEach((raw,i)=>{
  const checked=M.submitMultipart(s,raw,1000+i);assert.equal(checked.valid,true);
  s=M.advanceMultipart(checked.manual?M.finishMultipartSelfCheck(checked.state,matches,1000+i):checked.state);
 });
 return s;
}

test('follow-up mapping explicitly covers every public paper and compound part with real catalogue skills',()=>{
 const sources=[...EXAM_PAPERS,...COMPOUND_PROBLEMS,...SCIENCES_PO_TOPIC_PAPERS,...SCIENCES_PO_EXAM_PAPERS];
 assert.deepEqual(new Set(Object.keys(FOLLOW_UP_PART_SKILLS)),new Set(sources.map(p=>p.id)));
 for(const source of sources){
  const mapping=FOLLOW_UP_PART_SKILLS[source.id as keyof typeof FOLLOW_UP_PART_SKILLS];
  assert.deepEqual(new Set(Object.keys(mapping)),new Set(source.parts.map(p=>p.id)),source.id);
  for(const [partId,skills] of Object.entries(mapping) as [string,string[]][]){
   assert.ok(skills.length>0,source.id+'/'+partId);
   assert.equal(new Set(skills).size,skills.length);
   for(const skill of skills)assert.ok(SKILL_MAP[skill]?.name,source.id+'/'+partId+' points to an existing skill: '+skill);
  }
 }
 assert.deepEqual(FOLLOW_UP_PART_SKILLS['exam-foundations-a-v1'].tangent,['T.line']);
 assert.deepEqual(FOLLOW_UP_PART_SKILLS['exam-foundations-a-v1']['partial-derivative'],['M.partial']);
 assert.deepEqual(FOLLOW_UP_PART_SKILLS['workshop-free-study-v1'].signs,['O.sign']);
});

test('unfinished, invalid and older records cannot generate new follow-up navigation',()=>{
 for(const record of [null,{},E.newExam('exam-foundations-a-v1',{now:1000})])assert.deepEqual(examFollowUpTargets(record),[]);
 const submitted=submittedExam();assert.deepEqual(examFollowUpTargets({...submitted,paperId:'private-fixture'}),[]);
 for(const record of [null,{},M.newMultipart(),M.newMultipart('workshop-free-study-v1'),{...completedCompound(),version:2}])assert.deepEqual(compoundFollowUpTargets(record),[]);
});

test('supported-correct exam answers are omitted while explicit manual uncertainty remains actionable',()=>{
 const original=submittedExam(),before=copy(original);
 assert.deepEqual(original.results.map((r:any)=>r.status),['correct','correct','correct','correct','manual']);
 assert.deepEqual(examFollowUpTargets(original),[{skill:'O.cost',label:SKILL_MAP['O.cost'].name,partIds:['interpretation']}]);
 const matched=E.setExamSelfReview(original,4,'matches');assert.deepEqual(examFollowUpTargets(matched),[]);
 for(const choice of ['needs-practice','not-sure']){
  const reviewed=E.setExamSelfReview(original,4,choice);
  assert.deepEqual(examFollowUpTargets(reviewed).map(x=>x.skill),['O.cost']);
  assert.deepEqual(reviewed.results,original.results,'A review choice cannot award or remove an automatic result');
 }
 assert.deepEqual(original,before);assert.ok(original.results.every((r:any)=>r.methodCertified===false));
});

test('unanswered and incorrect questions map to their own relevant skills and deduplicate shared targets',()=>{
 const blank=E.submitExam(E.newExam('exam-functions-c-v1',{now:1000}),{now:2000});
 const targets=examFollowUpTargets(blank);
 assert.deepEqual(targets.map(x=>x.skill),['D.poly','D.basic','O.sign','O.variation','O.cost']);
 assert.deepEqual(targets.find(x=>x.skill==='O.cost')?.partIds,['optimum','interpretation']);
 for(const target of targets)assert.equal(target.label,SKILL_MAP[target.skill].name);
 let s=E.newExam('exam-functions-b-v1',{now:1000});
 answers().forEach((raw,i)=>{s=E.saveExamDraft(s,i,raw);});
 const wrong={kind:'sign',points:['1','5','10'],pointSigns:['-','0','+'],intervalSigns:['+','+']};
 s=E.saveExamDraft(s,1,wrong);
 const final=E.setExamSelfReview(E.submitExam(s,{now:2000}),4,'matches');
 assert.deepEqual(examFollowUpTargets(final),[{skill:'O.sign',label:SKILL_MAP['O.sign'].name,partIds:['signs']}]);
});

test('completed v3 compound results preserve self-review and old skill identities without claiming mastery',()=>{
 const correct=completedCompound(),before=copy(correct);
 assert.deepEqual(compoundFollowUpTargets(correct),[]);
 assert.deepEqual(correct,before);assert.equal(M.multipartSummary(correct).manual,1);
 const needs=completedCompound(false);
 assert.deepEqual(compoundFollowUpTargets(needs),[{skill:'O.cost',label:SKILL_MAP['O.cost'].name,partIds:['interpretation']}]);
 assert.equal(needs.results.at(-1)?.skill,'D.interpretation','Stored identity is not rewritten as a course skill');
 let skipped=M.newMultipart('workshop-free-study-v1');
 while(skipped.phase!=='done')skipped=M.advanceMultipart(M.skipMultipart(skipped,skipped.draft,1000+skipped.index));
 assert.deepEqual(compoundFollowUpTargets(skipped).map(x=>x.skill),['D.poly','D.basic','O.sign','O.variation','O.cost']);
 assert.equal(M.multipartSummary(skipped).independent,0);
});

test('returned navigation data is detached from source records and the immutable mapping catalogue',()=>{
 const record=E.submitExam(E.newExam('exam-foundations-a-v1',{now:1000}),{now:2000}),before=copy(record);
 const targets=examFollowUpTargets(record),original=copy(targets);
 targets[0].label='Modified by a caller';targets[0].partIds.push('external');
 assert.deepEqual(examFollowUpTargets(record),original);
 assert.deepEqual(record,before);
 assert.ok(Object.isFrozen(FOLLOW_UP_PART_SKILLS));
 assert.ok(Object.isFrozen(FOLLOW_UP_PART_SKILLS['exam-foundations-a-v1']['arithmetic-sum']));
});
