// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/renderer/multipart-model.js';
import { PROBLEM,PARTS } from '../src/renderer/multipart-problem.js';
import { SOLUTIONS } from '../src/renderer/multipart-solutions.js';
import { REASONING_PROBLEM } from '../src/renderer/reasoning-problem.js';
const copy=value=>JSON.parse(JSON.stringify(value));
const math=value=>({kind:'math',value});
const answer=(...rows)=>({kind:'reasoning',rows:rows.map(r=>typeof r==='string'?math(r):r)});
const fresh=()=>M.newMultipart(REASONING_PROBLEM.id);
const correct=()=>answer("C'(x)=3-48/x^2",'=(3x^2-48)/x^2');
function submit(s,raw,at=1000){const r=M.submitMultipart(s,raw,at);assert.equal(r.valid,true,r.error);assert.ok(M.validMultipart(r.state));return r.state;}

test('legacy multipart v1 draft, feedback and completed records retain IDs and historical grading',()=>{
 let s=M.newMultipart();
 assert.deepEqual(s,{version:1,problem:'workshop-average-cost-v1',index:0,phase:'question',draft:{linear:'',reciprocal:'',constant:'',derivative:''},results:[]});
 assert.equal(M.problemFor(s),PROBLEM);assert.equal(M.partsFor(s),PARTS);
 s=M.saveMultipartDraft(s,{...s.draft,linear:'3'});assert.ok(M.validMultipart(copy(s)));
 for(const part of PARTS.slice(0,4)){
  s=submit(s,{...SOLUTIONS[part.id].expected});
  assert.equal(s.results.at(-1).factSource,'learner');assert.equal(Object.hasOwn(s.results.at(-1),'assessment'),false);
  assert.ok(M.validMultipart(copy(s)));s=M.advanceMultipart(s);
 }
 s=M.openMultipartSelfCheck(s,{explanation:'The derivative changes from negative to positive at the minimum.'});
 s=M.finishMultipartSelfCheck(s,true,1001);s=M.advanceMultipart(s);
 assert.equal(s.phase,'done');assert.ok(M.validMultipart(copy(s)));
 assert.deepEqual(M.multipartSummary(s),{independent:4,contextSupported:0,wrong:0,manual:1,revealed:0,skipped:0,practice:['D.interpretation']});
 assert.equal(Object.hasOwn(s,'maxSupport'),false);
 assert.equal(M.validMultipart({...s,version:2}),false);
});

test('public whole-question variant keeps original derivative identity without imposed substeps',()=>{
 const s=fresh(),p=M.activePart(s);
 assert.equal(s.version,2);assert.equal(s.problem,'workshop-free-response-v1');assert.equal(p.id,'derivative');
 assert.equal(M.problemFor(s),REASONING_PROBLEM);assert.deepEqual(REASONING_PROBLEM.bounds,[2,12]);
 assert.equal(p.task.source,'3x+48/x+5');assert.equal(p.task.answer,'(3x^2-48)/x^2');
 assert.equal(p.kind,'reasoning');assert.deepEqual(p.fields,[]);assert.equal(p.promptMath,undefined);
 assert.doesNotMatch(p.prompt,/3x|48|differentiate each|linear term|reciprocal/i);
 assert.equal(p.solution,SOLUTIONS.derivative);assert.ok(M.validMultipart(copy(s)));
 assert.throws(()=>M.newMultipart('unknown'));
 assert.equal(M.problemFor({...s,problem:PROBLEM.id}),null);
});

test('reasoning drafts preserve raw LaTeX and enforce bounded serializable rows',()=>{
 const s=fresh();
 const raw=answer(String.raw`\text{Let }x\in\left\lbrack2,12\right\rbrack.`,String.raw`C'(x)=3-\frac{48}{x^2}`);
 const saved=M.saveMultipartDraft(s,raw);assert.deepEqual(copy(saved).draft,raw);assert.ok(M.validMultipart(saved));
 raw.rows[0].value='changed outside';assert.notEqual(saved.draft.rows[0].value,raw.rows[0].value);
 const full={kind:'reasoning',rows:Array.from({length:24},()=>math('x'.repeat(1000)))};
 assert.ok(M.validMultipart(M.saveMultipartDraft(s,full)));
 const sparse=[];sparse.length=2;sparse[1]=math('x');sparse.extra=math('x');
 const malformed=[{kind:'reasoning',rows:[]},{kind:'reasoning',rows:Array.from({length:25},()=>math('x'))},answer('x'.repeat(1001)),
  {kind:'reasoning',rows:[{kind:'code',value:'x'}]},{kind:'reasoning',rows:[{kind:'math',value:1}]},
  {kind:'reasoning',rows:[{kind:'math',value:'x',report:{correct:true}}]},{kind:'reasoning',rows:sparse},
  {kind:'reasoning',rows:[math('x')],assessment:{correct:true}}];
 for(const draft of malformed){assert.equal(M.validMultipart({...s,draft}),false);assert.throws(()=>M.saveMultipartDraft(s,draft));}
 const getter={kind:'math'};Object.defineProperty(getter,'value',{enumerable:true,get(){throw Error('Do not evaluate draft getters');}});
 assert.equal(M.validMultipart({...s,draft:{kind:'reasoning',rows:[getter]}}),false);
});

test('supported free calculation stores separate deterministic assessment without general proof credit',()=>{
 const raw=correct(),s=submit(fresh(),raw),r=s.results[0];
 assert.equal(r.grading,'automatic');assert.equal(r.outcome,'correct');assert.equal(r.maxSupport,0);assert.equal(r.factSource,'learner');
 assert.equal(r.assessment.scope,'supported-rational-equalities');assert.equal(r.assessment.completion,'complete');
 assert.equal(r.assessment.final,'correct');assert.equal(r.assessment.evaluation,'automatic');
 assert.equal(r.assessment.methodCertified,false);
 assert.deepEqual(r.raw,raw);assert.ok(M.validMultipart(copy(s)));assert.equal(s.phase,'feedback');assert.equal(s.index,0);
 const done=M.advanceMultipart(s);assert.equal(done.phase,'done');assert.equal(done.index,1);assert.ok(M.validMultipart(copy(done)));
 assert.equal(M.multipartSummary(done).independent,1);
 raw.rows[0].value='external edit';assert.notEqual(s.results[0].raw.rows[0].value,raw.rows[0].value);
 assert.throws(()=>M.submitMultipart(s,correct()),/no longer active/);
});

test('correct final expression does not erase an earlier false equality',()=>{
 const s=submit(fresh(),answer("C'(x)=3+48/x^2",'=(3x^2-48)/x^2'));
 const r=s.results[0];assert.equal(r.outcome,'wrong');assert.equal(r.assessment.final,'correct');
 assert.equal(r.assessment.reasoning,'invalid');assert.equal(r.assessment.completion,'incorrect');
 assert.equal(r.factSource,'correction');assert.equal(M.multipartSummary(s).wrong,1);
});

test('final-only feedback stays editable and permanently records assistance for that attempt',()=>{
 const first=M.submitMultipart(fresh(),answer("C'(x)=(3x^2-48)/x^2"),1000);
 assert.equal(first.valid,false);assert.equal(first.report.final,'correct');assert.equal(first.report.completion,'unfinished');
 assert.equal(first.state.phase,'question');assert.equal(first.state.results.length,0);assert.equal(first.state.maxSupport,1);
 assert.deepEqual(first.state.draftAssessment,first.report);assert.ok(M.validMultipart(copy(first.state)));
 const restored=copy(first.state),edited=M.saveMultipartDraft(restored,correct());
 assert.equal(edited.draftAssessment,null);assert.equal(edited.maxSupport,1);
 const s=submit(edited,correct(),1001);assert.equal(s.results[0].outcome,'correct');assert.equal(s.results[0].factSource,'assisted');
 assert.equal(s.results[0].maxSupport,1);assert.equal(M.multipartSummary(s).independent,0);assert.equal(M.multipartSummary(s).contextSupported,1);
 const forged=copy(first.state);forged.maxSupport=0;assert.equal(M.validMultipart(forged),false);
});

test('equivalent unfinished form and unsupported reasoning do not reveal or record automatic results',()=>{
 const unfinished=M.submitMultipart(fresh(),answer("C'(x)=3-48/x^2"));
 assert.equal(unfinished.valid,false);assert.equal(unfinished.report.canReveal,false);assert.equal(unfinished.report.final,'unfinished');
 assert.equal(unfinished.state.phase,'question');assert.equal(unfinished.state.results.length,0);
 const raw=answer({kind:'text',value:'This claim needs human review.'},...correct().rows);
 const unsupported=M.submitMultipart(fresh(),raw);
 assert.equal(unsupported.valid,false);assert.equal(unsupported.report.canReveal,false);assert.equal(unsupported.state.results.length,0);
 assert.equal(unsupported.report.completion,'unverified');assert.ok(M.validMultipart(copy(unsupported.state)));
 let manual=M.openMultipartSelfCheck(unsupported.state,raw);
 assert.equal(manual.phase,'selfcheck');assert.equal(manual.maxSupport,3);assert.equal(manual.draftAssessment,null);
 manual=M.finishMultipartSelfCheck(manual,true,1002);
 assert.equal(manual.results[0].grading,'manual');assert.equal(manual.results[0].outcome,'self-correct');
 assert.equal(manual.results[0].assessment,null);assert.equal(manual.results[0].factSource,'correction');
 assert.equal(M.multipartSummary(manual).independent,0);assert.ok(M.validMultipart(copy(manual)));
});

test('empty checks, reveal and skip have explicit independent state transitions',()=>{
 const s=fresh(),empty=M.submitMultipart(s,s.draft);
 assert.equal(empty.valid,false);assert.equal(empty.state,undefined);assert.equal(s.maxSupport,0);
 assert.throws(()=>M.openMultipartSelfCheck(s,s.draft),/Write an answer/);
 for(const [operation,grading] of [[M.revealMultipart,'reveal'],[M.skipMultipart,'skip']]){
  const feedback=operation(s,s.draft,1000);
  assert.equal(feedback.results[0].grading,grading);assert.equal(feedback.results[0].maxSupport,3);
  assert.equal(feedback.results[0].assessment,null);assert.equal(feedback.results[0].factSource,'correction');
  assert.ok(M.validMultipart(copy(feedback)));assert.equal(M.multipartSummary(feedback).independent,0);
  assert.ok(M.validMultipart(M.advanceMultipart(feedback)));
 }
});

test('forged assessment, provenance, raw response or duplicate result is rejected on restore',()=>{
 const s=submit(fresh(),correct());
 const changes=[
  r=>{r.assessment.final='incorrect';},r=>{r.assessment.completion='unverified';},
  r=>{r.assessment.scope='general-proof';},r=>{r.assessment.methodCertified=true;},r=>{r.assessment.evidence.verifiedTransformations=999;},
  r=>{r.assessmentVersion=2;},r=>{r.maxSupport=1;},r=>{r.factSource='assisted';},
  r=>{r.raw.rows[0].value="C'(x)=3+48/x^2";},r=>{r.outcome='wrong';},
 ];
 for(const change of changes){const forged=copy(s);change(forged.results[0]);assert.equal(M.validMultipart(forged),false);}
 assert.equal(M.validMultipart({...s,results:[...s.results,...s.results]}),false);
 assert.equal(M.validMultipart({...s,assessmentVersion:2}),false);
 const editable=M.submitMultipart(fresh(),answer("C'(x)=(3x^2-48)/x^2")).state;
 const forged=copy(editable);forged.draftAssessment.final='incorrect';assert.equal(M.validMultipart(forged),false);
 const stale=copy(editable);stale.draft=correct();assert.equal(M.validMultipart(stale),false);
});
