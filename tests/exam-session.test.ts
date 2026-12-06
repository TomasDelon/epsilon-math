import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/renderer/exam-model.js';
import * as M from '../src/renderer/multipart-model.js';
import {EXAM_PAPERS} from '../src/renderer/exam-papers.js';
import {COMPOUND_PROBLEMS} from '../src/renderer/compound-problem.js';
const copy=(s:any)=>JSON.parse(JSON.stringify(s));
const math=(...values:string[])=>({kind:'reasoning',rows:values.map(value=>({kind:'math',value}))});
const fresh=()=>E.newExam('exam-functions-b-v1',{now:1000});
const fullAnswers=()=>[
 math("C'(x)=2-50/x^2",'=(2x^2-50)/x^2'),
 {kind:'sign',points:['1','5','10'],pointSigns:['-','0','+'],intervalSigns:['-','+']},
 {kind:'variation',points:['1','5','10'],values:['56','24','29'],directions:['decreasing','increasing']},
 {quantity:'500',quantityUnit:'items',cost:'24',costUnit:'eur-per-item'},
 {explanation:'Average cost falls from 100 to 500 items and then rises up to 1000 items. The minimum is EUR24 per item. These facts do not establish an economic cause.'},
];
function filled(){return fullAnswers().reduce((s,raw,i)=>E.saveExamDraft(s,i,raw),fresh());}

test('original papers and fresh whole-question variants have distinct stable identities and valid blank records',()=>{
 assert.equal(EXAM_PAPERS.length,4);assert.equal(new Set(EXAM_PAPERS.map(p=>p.id)).size,4);
 assert.equal(COMPOUND_PROBLEMS.length,3);
 for(const paper of EXAM_PAPERS){
  const s=E.newExam(paper.id,{now:1000});assert.ok(E.validExam(copy(s)));assert.equal(E.paperForExam(s),paper);
  assert.equal(s.answers.length,paper.parts.length);assert.equal(s.results.length,0);assert.equal(s.submittedAt,null);
  assert.equal(Object.keys(s.selfReviews).length,0);assert.equal(Object.hasOwn(s,'facts'),false);assert.equal(Object.hasOwn(s,'draftAssessment'),false);
  assert.deepEqual(E.examSubmissionPreview(s).unansweredIndices,paper.parts.map((_,i)=>i));
 }
 assert.equal(E.validExam({...fresh(),contentVersion:99}),false);assert.throws(()=>E.newExam('private-fixture'));
});

test('answer navigation and revision preserve raw content without checking or revealing any answer',()=>{
 let s=fresh();const raw=math("C'(x)=999");s=E.saveExamDraft(s,0,raw);s=E.navigateExam(s,4);
 s=E.saveExamDraft(s,4,{explanation:'A provisional explanation.'});s=E.navigateExam(s,0);
 assert.deepEqual(s.answers[0],raw);assert.equal(s.results.length,0);assert.equal(s.phase,'answering');
 assert.equal(E.examSubmissionPreview(s).answered,2);assert.equal(E.examSubmissionPreview(s).unanswered,3);
 assert.throws(()=>E.examSummary(s),/after final submission/);assert.throws(()=>E.setExamSelfReview(s,4,'matches'),/after final submission/);
 assert.throws(()=>E.startAnotherExam(s,'exam-foundations-a-v1'),/Submit the current paper/);
 assert.ok(E.validExam(copy(s)));raw.rows[0].value='changed outside';assert.notEqual(s.answers[0].rows[0].value,raw.rows[0].value);
});

test('whole-paper final submission grades supported outcomes and preserves explicit manual reasoning',()=>{
 const s=filled(),final=E.submitExam(s,{now:2000});assert.equal(final.phase,'submitted');assert.equal(final.submittedAt,2000);
 assert.deepEqual(final.results.map((r:any)=>r.status),['correct','correct','correct','correct','manual']);
 assert.ok(final.results.every((r:any)=>r.methodCertified===false));assert.ok(E.validExam(copy(final)));
 assert.deepEqual(final.answers,s.answers);assert.deepEqual(final.results.map((r:any)=>r.raw),s.answers);
 assert.equal(E.submitExam(final,{now:9999}),final);assert.equal(E.examSummary(final).correct,4);assert.equal(E.examSummary(final).reviewPending,1);
 assert.throws(()=>E.saveExamDraft(final,0,math('x=0')),/cannot be edited/);
 assert.equal(E.navigateExam(final,3).results,final.results);
});

test('wrong early answers do not supply corrections before submission or silently change later answers',()=>{
 let s=filled();s=E.saveExamDraft(s,0,math("C'(x)=2+50/x^2",'=(2x^2-50)/x^2'));
 assert.equal(s.results.length,0);const final=E.submitExam(s,{now:2000});
 assert.deepEqual(final.results.map((r:any)=>r.status),['incorrect','correct','correct','correct','manual']);
 assert.deepEqual(final.answers[1],fullAnswers()[1]);assert.equal(Object.hasOwn(final.results[1],'context'),false);
 assert.equal(Object.hasOwn(E.examSummary(final),'score'),false);assert.equal(Object.hasOwn(E.examSummary(final),'xp'),false);
});

test('unanswered and unsupported work are separated from mathematically incorrect results',()=>{
 let s=fresh();s=E.saveExamDraft(s,0,math("C'(x)=(2x^2-50)/x^2"));
 s=E.saveExamDraft(s,1,{kind:'sign',points:['1','\\ln(2)','10'],pointSigns:['-','0','+'],intervalSigns:['-','+']});
 const final=E.submitExam(s,{now:2000});assert.deepEqual(final.results.map((r:any)=>r.status),['unverified','unverified','unanswered','unanswered','unanswered']);
 assert.equal(E.examSummary(final).incorrect,0);assert.equal(E.examSummary(final).reviewPending,2);
 const reviewed=E.setExamSelfReview(final,0,'needs-practice');assert.deepEqual(reviewed.results,final.results);
 assert.equal(E.examSummary(reviewed).reviewPending,1);assert.ok(E.validExam(copy(reviewed)));
});

test('mixed paper reuses exact final-answer and complete solution-set graders',()=>{
 const p=EXAM_PAPERS.find(p=>p.id==='exam-foundations-a-v1');assert.ok(p);assert.equal(p.parts.length,7);
 const answers:any={
  'arithmetic-sum':math('S_{18}=18(7+75)/2','=738'),
  expansion:math('-6x+15+2x+8','=-4x+23'),
  'quadratic-equation':math('(x-3)(x-4)=0','S=\\{3,4\\}'),
  'rational-equation':math('x+3=0','S=\\{-3\\}'),
  tangent:math("f'(x)=2x",'f(2)=5','y=4(x-2)+5'),
  'partial-derivative':math('F_x=2(3x+y)'),
  'sign-explanation':{explanation:'The two factors have the same sign outside the roots and opposite signs between them. The product is zero at the roots.'},
 };
 let s=E.newExam(p.id,{now:1000});p.parts.forEach((part:any,i:number)=>{s=E.saveExamDraft(s,i,answers[part.id]);});
 const final=E.submitExam(s,{now:2000});assert.deepEqual(final.results.map((r:any)=>r.status),['unverified','correct','correct','correct','unverified','unverified','manual']);
 assert.equal(final.results[2].assessment.scope,'finite-rational-solution-sets');assert.equal(final.results[3].assessment.scope,'finite-rational-solution-sets');
 assert.ok(E.validExam(copy(final)));
 const wrong=E.saveExamDraft(s,2,math('(x-3)(x-4)=0','S=\\{3\\}'));assert.equal(E.submitExam(wrong,{now:2000}).results[2].status,'incorrect');
});

test('fresh function-study variants are internally consistent using independent exact expected values',()=>{
 const cases=[
  {id:'workshop-free-study-b-v1',derivative:math("C'(x)=2-50/x^2",'=(2x^2-50)/x^2'),points:['1','5','10'],values:['56','24','29'],quantity:'500',cost:'24'},
  {id:'workshop-free-study-c-v1',derivative:math("C'(x)=4-144/x^2",'=(4x^2-144)/x^2'),points:['3','6','12'],values:['66','54','66'],quantity:'600',cost:'54'},
 ];
 for(const c of cases){
  const problem=COMPOUND_PROBLEMS.find(p=>p.id===c.id);assert.ok(problem);let s=M.newMultipart(c.id);
  const raws=[c.derivative,{kind:'sign',points:c.points,pointSigns:['-','0','+'],intervalSigns:['-','+']},{kind:'variation',points:c.points,values:c.values,directions:['decreasing','increasing']},{quantity:c.quantity,quantityUnit:'items',cost:c.cost,costUnit:'eur-per-item'}];
  for(const raw of raws){const result=M.submitMultipart(s,raw,1000);assert.equal(result.valid,true,result.error);assert.equal(result.correct,true);s=M.advanceMultipart(result.state);}
  assert.ok(M.validMultipart(copy(s)));assert.equal(M.factsFor(s),problem.facts);assert.equal(s.results.length,4);
 }
});

test('advisory timer persists and never submits, discards or grades work when time elapses',()=>{
 const s=E.newExam('exam-functions-b-v1',{now:1000,timerMinutes:1});
 assert.deepEqual(E.examTiming(s,31000),{elapsedMs:30000,remainingMs:30000,expired:false});
 assert.deepEqual(E.examTiming(s,61000),{elapsedMs:60000,remainingMs:0,expired:true});assert.equal(s.phase,'answering');assert.equal(s.results.length,0);
 assert.equal(E.examTiming(s,0).elapsedMs,0);
 const final=E.submitExam(s,{now:62000});assert.equal(E.examTiming(final,999999).elapsedMs,61000);
 assert.equal(E.examTiming(fresh(),999999).remainingMs,null);
 assert.throws(()=>E.newExam('exam-functions-b-v1',{timerMinutes:0}));assert.throws(()=>E.newExam('exam-functions-b-v1',{timerMinutes:241}));
});

test('manual review records a judgment without modifying or upgrading the original mathematical result',()=>{
 const final=E.submitExam(filled(),{now:2000}),reviewed=E.setExamSelfReview(final,4,'matches');
 assert.equal(reviewed.selfReviews.interpretation,'matches');assert.equal(reviewed.results[4].status,'manual');assert.deepEqual(reviewed.results,final.results);
 assert.equal(E.examSummary(reviewed).reviewPending,0);assert.equal(E.examSummary(reviewed).reviewed,1);assert.equal(E.examSummary(reviewed).correct,4);
 assert.throws(()=>E.setExamSelfReview(final,0,'matches'),/does not require/);assert.throws(()=>E.setExamSelfReview(final,4,'certified'));
 assert.ok(E.validExam(copy(reviewed)));
});

test('starting another paper retains immutable earlier answers and their self-review without nested histories',()=>{
 const first=E.setExamSelfReview(E.submitExam(filled(),{now:2000}),4,'not-sure');
 let second=E.startAnotherExam(first,'exam-foundations-a-v1',{now:3000,timerMinutes:45});
 assert.equal(second.history.length,1);assert.deepEqual(second.history[0],{...first,history:[]});assert.equal(second.results.length,0);assert.equal(second.phase,'answering');
 second=E.submitExam(second,{now:4000});const third=E.startAnotherExam(second,'exam-functions-c-v1',{now:5000});
 assert.equal(third.history.length,2);assert.equal(third.history[0].paperId,first.paperId);assert.equal(third.history[1].paperId,second.paperId);
 assert.ok(third.history.every((old:any)=>old.history.length===0));assert.ok(E.validExam(copy(third)));
});

test('forged reports, reviews, incompatible records and malformed raw answers fail closed on restore',()=>{
 const final=E.submitExam(filled(),{now:2000});
 for(const mutate of [
  (s:any)=>{s.results[0].status='incorrect';},(s:any)=>{s.results[0].assessment.methodCertified=true;},
  (s:any)=>{s.results[0].raw.rows[0].value='changed';},(s:any)=>{s.answers[1].points[0]='0';},
  (s:any)=>{s.results.push(copy(s.results[0]));},(s:any)=>{s.selfReviews.derivative='matches';},
  (s:any)=>{s.submittedAt=0;},(s:any)=>{s.version=999;},
 ]){const forged=copy(final);mutate(forged);assert.equal(E.validExam(forged),false);}
 assert.equal(E.validExam({...fresh(),results:[final.results[0]]}),false);
 const sparse:any=copy(fresh());delete sparse.answers[4];sparse.answers.extra={explanation:'not a fifth answer'};assert.equal(E.validExam(sparse),false);
 assert.throws(()=>E.saveExamDraft(fresh(),0,{kind:'reasoning',rows:Array.from({length:25},()=>({kind:'math',value:'x'}))}));
 const accessor:any=copy(fresh());Object.defineProperty(accessor.answers[0].rows[0],'value',{get(){throw Error('Do not invoke getters');},enumerable:true});
 assert.equal(E.validExam(accessor),false);const cycle:any=fresh();cycle.history.push(cycle);assert.equal(E.validExam(cycle),false);
});


test('a full paper history can continue only after exporting the exact record, retaining the latest paper',()=>{
 let current=E.setExamSelfReview(E.submitExam(filled(),{now:2000}),4,'matches');
 for(let i=0;i<E.EXAM_LIMITS.history;i++)current=E.submitExam(E.startAnotherExam(current,'exam-functions-c-v1',{now:3000+i*2000}),{now:4000+i*2000});
 const before=copy(current),exported=copy(current);
 assert.equal(current.history.length,E.EXAM_LIMITS.history);assert.throws(()=>E.startAnotherExam(current,'exam-foundations-a-v1'),/history is full/);
 assert.throws(()=>E.startAnotherExamAfterExport(current,'exam-foundations-a-v1'),/Export the current paper history/);
 const next=E.startAnotherExamAfterExport(current,'exam-foundations-a-v1',{exportedRecord:exported,now:30000,timerMinutes:45});
 assert.equal(next.phase,'answering');assert.equal(next.paperId,'exam-foundations-a-v1');assert.equal(next.timerMinutes,45);assert.equal(next.results.length,0);
 assert.equal(next.history.length,1);assert.deepEqual(next.history[0],{...before,history:[]});assert.ok(E.validExam(copy(next)));
 assert.deepEqual(current,before);assert.deepEqual(exported,before);assert.equal(exported.history[0].selfReviews.interpretation,'matches');
 assert.deepEqual(exported.history[0].answers,fullAnswers());
});

test('export mismatch, invalid settings and unfinished papers cannot prune existing exam history',()=>{
 const first=E.submitExam(filled(),{now:2000});const draft=E.startAnotherExam(first,'exam-foundations-a-v1',{now:3000});
 const current=E.submitExam(draft,{now:4000}),before=copy(current),wrong=copy(current);
 wrong.index=1;
 assert.throws(()=>E.startAnotherExamAfterExport(current,'exam-functions-c-v1',{exportedRecord:wrong}),/Export the current paper history/);
 assert.throws(()=>E.startAnotherExamAfterExport(current,'private-fixture',{exportedRecord:copy(current)}),/Unknown practice paper/);
 assert.throws(()=>E.startAnotherExamAfterExport(current,'exam-functions-c-v1',{exportedRecord:copy(current),timerMinutes:0}),/Invalid examination settings/);
 assert.throws(()=>E.startAnotherExamAfterExport(draft,'exam-functions-c-v1',{exportedRecord:copy(draft)}),/Submit the current paper/);
 assert.deepEqual(current,before);assert.deepEqual(draft.history,[{...first,history:[]}]);
});
