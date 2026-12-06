import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeReasoning} from '../src/renderer/reasoning/assessment.mjs';
import {EXAM_PAPERS,EXAM_LEGACY_PAPERS} from '../src/renderer/exam-papers.js';
import * as E from '../src/renderer/exam-model.js';
const rows=(...values:string[])=>values.map(value=>({kind:'math',value}));
function task(id:string){const part=EXAM_PAPERS.find(p=>p.id==='exam-foundations-a-v1')!.parts.find(p=>p.id===id);assert.ok(part&&'task'in part);return part.task;}

test('whole sequence, tangent and partial-derivative work receives a separate exact final check and explicit method review',()=>{
 const cases:[string,string[]][]=[
  ['arithmetic-sum',['u_{18}=7+17\\times4=75','S_{18}=18(7+75)/2','=738']],
  ['tangent',["f'(x)=2x",'f(2)=5','y=4(x-2)+5']],
  ['partial-derivative',['\\frac{\\partial F}{\\partial x}=6x+2y']],
 ];
 for(const [id,values]of cases){const r=gradeReasoning(rows(...values),task(id));assert.equal(r.final,'correct',id);assert.equal(r.scope,'authored-final-expression');assert.equal(r.reasoning,'unverified');assert.equal(r.methodCertified,false);assert.equal(r.canReveal,false);assert.equal(r.completion,'unverified');assert.ok(r.rows.every((row:{status:string})=>row.status==='unknown'));assert.equal(r.evidence.verifiedTransformations,0);}
});

test('a false earlier equality cannot become certified through a correct last expression',()=>{
 const r=gradeReasoning(rows('1=2','y=4x-3'),task('tangent'));assert.equal(r.final,'correct');assert.equal(r.reasoning,'unverified');assert.equal(r.firstIssue,0);assert.equal(r.rows[0].status,'unknown');assert.equal(r.methodCertified,false);
 const wrong=gradeReasoning(rows('y=4x+3'),task('tangent'));assert.equal(wrong.final,'incorrect');assert.equal(wrong.reasoning,'unverified');
 const label=gradeReasoning(rows("f'(x)=4x-3"),task('tangent'));assert.equal(label.final,'unknown');
});

test('cancelled variables and domain holes in a final expression remain unsupported',()=>{
 for(const [id,value]of [['arithmetic-sum','738*x/x'],['tangent','y=4x-3+0/(x-2)'],['tangent','y=4x-3+x^(2-3)*x-1'],['partial-derivative','6x+2y+z-z']]){
  const r=gradeReasoning(rows(value),task(id));assert.equal(r.final,'unknown',value);assert.equal(r.canReveal,false);assert.equal(r.methodCertified,false);
 }
 assert.equal(gradeReasoning(rows('\\ln(x)'),task('tangent')).final,'unknown');
});

test('numeric final form, empty work and unsupported authored contracts stay explicit',()=>{
 assert.equal(gradeReasoning(rows('18(7+75)/2'),task('arithmetic-sum')).final,'unfinished');
 assert.equal(gradeReasoning([{kind:'text',value:'My explanation'}],task('arithmetic-sum')).completion,'unfinished');
 assert.equal(gradeReasoning(rows('=738'),task('arithmetic-sum')).final,'unknown');
 assert.equal(gradeReasoning(rows('738'),{kind:'final-expression',answer:'bad'}).authorIssue,true);
});

test('version 1 final-field papers remain resumable without reinterpreting their raw answers or results',()=>{
 const legacy=EXAM_LEGACY_PAPERS[0];assert.equal(legacy.contentVersion,1);const draft:any=E.newExam(legacy.id,{now:1000});
 draft.contentVersion=1;draft.answers[0]={answer:'738'};draft.answers[4]={answer:'4x-3'};draft.answers[5]={answer:'6x+2y'};
 assert.ok(E.validExam(draft));assert.equal(E.paperForExam(draft),legacy);
 const final=E.submitExam(draft,{now:2000});assert.equal(final.results[0].status,'correct');assert.equal(final.results[4].status,'correct');assert.equal(final.results[5].status,'correct');assert.ok(E.validExam(JSON.parse(JSON.stringify(final))));
 const fresh=E.startAnotherExam(final,legacy.id,{now:3000});assert.equal(fresh.contentVersion,2);assert.equal(fresh.answers[0].kind,'reasoning');assert.equal(fresh.history[0].contentVersion,1);assert.deepEqual(fresh.history[0].answers,draft.answers);
});
