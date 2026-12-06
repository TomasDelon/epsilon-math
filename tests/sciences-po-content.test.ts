import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {
 SCIENCES_PO_TOPICS,SCIENCES_PO_FORMS,SCIENCES_PO_TOPIC_PAPERS,
 SCIENCES_PO_EXAM_PAPERS,SCIENCES_PO_QUESTION_UNITS,
} from '../src/renderer/sciences-po-papers.js';
import {emptyAnswer,validAnswer,gradePart} from '../src/renderer/multipart-model.js';
import {inspectReasoningTask} from '../src/renderer/reasoning/validator.mjs';
import {gradeReasoning} from '../src/renderer/reasoning/assessment.mjs';
import {validateSignTable,validateVariationTable} from '../src/renderer/reasoning/table-validator.mjs';
import {validateOptimum} from '../src/renderer/reasoning/quantity-validator.mjs';
import {checkAnswer} from '../src/renderer/math.js';
import {SKILL_MAP} from '../src/renderer/course-items.js';

const forms:any=SCIENCES_PO_FORMS;
const parts:any[]=Object.values(forms).flatMap((papers:any)=>papers.flatMap((p:any)=>p.parts));
const rows=(value:string)=>[{kind:'math',value}];

test('the bounded bank preserves six exam families and all 33 complete editorial units in every form',()=>{
 assert.deepEqual(SCIENCES_PO_TOPICS.map(t=>t.id),[
  'sequences','quadratics','reference-functions','differentiation','tangents','function-study',
 ]);
 assert.deepEqual(SCIENCES_PO_TOPICS.map(t=>t.questionCount),[4,4,9,8,3,5]);
 assert.equal(SCIENCES_PO_QUESTION_UNITS,33);
 assert.equal(parts.length,99);
 assert.equal(new Set(parts.map(p=>p.id)).size,99);
 for(const form of ['A','B','C']){
  const papers=forms[form];
  assert.deepEqual(papers.map((p:any)=>p.parts.length),[4,4,9,8,3,5]);
  assert.equal(new Set(papers.flatMap((p:any)=>p.parts.map((q:any)=>q.sourceUnit))).size,33);
  for(const p of papers){
   assert.equal(p.contentVersion,1);
   assert.equal(p.form,form);
   assert.equal(p.provenance.kind,'independently-authored');
   assert.equal(p.parts[0].form,form);
  }
 }
});

test('the held-out C form cannot leak into the A/B practice bank',()=>{
 assert.equal(SCIENCES_PO_TOPIC_PAPERS.length,12);
 assert.ok(SCIENCES_PO_TOPIC_PAPERS.every(p=>p.form!=='C'&&!p.heldOut));
 const exam:any=SCIENCES_PO_EXAM_PAPERS[0];
 assert.equal(SCIENCES_PO_EXAM_PAPERS.length,1);
 assert.equal(exam.form,'C');assert.equal(exam.practiceMode,false);assert.equal(exam.heldOut,true);
 assert.equal(exam.parts.length,33);
 assert.ok(exam.parts.every((p:any)=>p.form==='C'));
 assert.ok(!('suggestedMinutes'in exam),'No unverified official duration is implied.');
 assert.ok(!('points'in exam),'Editorial units are not an invented official mark scheme.');
 assert.ok(exam.parts.every((p:any)=>!SCIENCES_PO_TOPIC_PAPERS.some(q=>q.parts.some((r:any)=>r.id===p.id))));
});

test('new questions retain compatible answer contracts, skill identities and bounded automatic hints',()=>{
 for(const p of parts){
  assert.ok(validAnswer(p,emptyAnswer(p)),p.id);
  assert.ok(Object.hasOwn(SKILL_MAP,p.skill),p.id+' unknown skill');
  assert.ok(p.remediationSkills.every((id:string)=>Object.hasOwn(SKILL_MAP,id)&&!id.startsWith('M.')),p.id);
  assert.ok(!p.skill.startsWith('M.'),p.id);
  assert.equal(p.helpHints.length,2,p.id);
  assert.ok(p.helpHints.every((s:string)=>s.length>0&&s.length<150),p.id);
  assert.deepEqual(p.requires,[],p.id+' must not demand supplied intermediary answers');
  assert.deepEqual(p.provides,[],p.id+' must not automatically prescribe a later method');
  assert.ok(p.solution.blocks.length>0&&p.solution.blocks.length<=5,p.id);
  assert.ok(p.solution.blocks.every((b:any)=>typeof b.math==='string'||typeof b.text==='string'||['signs','variation'].includes(b.table)),p.id);
 }
 for(const form of ['A','B','C']){
  const seq=forms[form][0].parts;
  assert.equal(seq[2].fields.length,1,'Both terms and both sums remain one complete free-writing question.');
  const quads=forms[form][1].parts;
  for(const p of quads.slice(0,3)){
   assert.equal(p.fields.length,1,'Discriminant, roots and sign remain one question.');
   assert.ok(!/double|distinct|no real/i.test(p.title),'The title must not reveal the discriminant case.');
  }
 }
});

test('manual reasoning is never reported as an automatically verified proof',()=>{
 for(const p of parts.filter(p=>p.kind==='written')){
  const result=gradePart(p,{answer:'My complete reasoning and answer'});
  assert.equal(result.valid,true,p.id);assert.equal(result.manual,true,p.id);
  assert.equal(result.correct,undefined,p.id);
  assert.ok(['calculation','justification'].includes(p.responseFormat),p.id);
  assert.ok(p.solution.rubric?.length>0,p.id);
 }
 for(const p of parts.filter(p=>p.task?.kind==='final-expression')){
  assert.equal(p.assessmentPolicy,'authored-final-expression-v2',p.id);
  const report=gradeReasoning(rows('y='+p.task.answer),p.task);
  assert.equal(report.final,'correct',p.id);
  assert.equal(report.reasoning,'unverified',p.id);
  assert.equal(report.methodCertified,false,p.id);
  assert.equal(report.canReveal,false,p.id);
  assert.equal(report.authorIssue,false,p.id);
 }
});

test('all supported derivative references pass the independent exact contract inspection',()=>{
 for(const p of parts.filter(p=>p.task?.kind==='derivative')){
  assert.deepEqual(inspectReasoningTask(p.task),{valid:true},p.id);
  const resultOnly=gradeReasoning(rows(p.task.symbol+"'(x)="+p.task.answer),p.task);
  assert.equal(resultOnly.final,'correct',p.id);
  assert.equal(resultOnly.methodCertified,false,p.id);
  assert.equal(resultOnly.canReveal,false,p.id+' final result alone is not full reasoning');
 }
});

test('sequence sums, indexing, differences and ratios are consistent across all three forms',()=>{
 const expected={
  A:{terms:[5,729],sums:[60,1092]},
  B:{terms:[0,2048],sums:[60,2730]},
  C:{terms:[-7,972],sums:[33,1456]},
 };
 for(const form of ['A','B','C'] as const){
  const check=forms[form][0].parts[2].authoredCheck;
  assert.deepEqual(check.sixth,expected[form].terms,form);
  assert.deepEqual(check.sums,expected[form].sums,form);
  assert.equal(Array.from({length:6},(_,n)=>check.u0+n*check.d).reduce((a,b)=>a+b,0),check.sums[0]);
  assert.equal(Array.from({length:6},(_,n)=>check.v0*check.r**n).reduce((a,b)=>a+b,0),check.sums[1]);
  const first=forms[form][0].parts[0];
  assert.ok(first.prompt.includes('difference d')&&first.prompt.includes('ratio r'));
  assert.ok(!first.solution.blocks.some((b:any)=>/q=/.test(b.math??'')));
 }
});

test('quadratic cases cover distinct roots, a double root and no real roots without a wrong sign claim',()=>{
 for(const form of ['A','B','C']){
  const qs=forms[form][1].parts;
  assert.equal(qs[0].authoredCheck.delta>0,true);
  assert.equal(qs[1].authoredCheck.delta,0);
  assert.equal(qs[2].authoredCheck.delta<0,true);
  for(const p of qs.slice(0,3)){
   const a=p.authoredCheck;
   assert.equal(a.b*a.b-4*a.a*a.c,a.delta);
   for(const root of a.roots)assert.equal(a.a*root*root+a.b*root+a.c,0);
  }
  const [left,right]=qs[0].authoredCheck.roots;
  assert.ok(qs[3].solution.blocks.some((b:any)=>b.math==='S=['+left+','+right+']'));
 }
});

test('study signs, variations, optimum and context survive independently inside the mixed paper',()=>{
 for(const form of ['A','B','C']){
  const p=forms[form].find((p:any)=>p.topicId==='function-study'),[deriv,signs,variation,optimum,meaning]=p.parts;
  const domain=p.bounds;
  assert.ok(domain[0]>0);
  for(const q of p.parts){
   assert.deepEqual(q.bounds,domain);
   assert.equal(q.givens,p.givens);
   assert.equal(q.statement,p.statement);
   assert.equal(q.facts,p.facts);
  }
  const signRaw={kind:'sign',points:signs.tableSpec.points,pointSigns:signs.tableSpec.pointSigns,intervalSigns:signs.tableSpec.intervalSigns};
  const variationRaw={kind:'variation',points:variation.tableSpec.points,values:variation.tableSpec.values,directions:variation.tableSpec.directions};
  assert.equal(validateSignTable(signRaw,signs.tableSpec).completion,'complete',form);
  assert.equal(validateVariationTable(variationRaw,variation.tableSpec).completion,'complete',form);
  assert.equal(validateOptimum(optimum.quantitySpec,optimum.quantitySpec).completion,'complete',form);
  const critical=Number(signs.tableSpec.points[1]);
  assert.equal(Number(optimum.quantitySpec.quantity),critical*100,form);
  assert.equal(optimum.quantitySpec.cost,variation.tableSpec.values[1],form);
  assert.ok(Number(variation.tableSpec.values[1])<Number(variation.tableSpec.values[0]));
  assert.ok(Number(variation.tableSpec.values[1])<Number(variation.tableSpec.values[2]));
  assert.equal(checkAnswer(deriv.task.answer,{answer:signs.tableSpec.expression}).correct,true);
  assert.ok(meaning.solution.blocks[0].text.includes(String(critical*100)));
 }
});


test('every authored formula renders through the actual bundled MathML engine',()=>{
 const context:any={window:{}};
 vm.runInNewContext(readFileSync(new URL('../src/renderer/vendor/katex-0.16.27.js',import.meta.url),'utf8'),context);
 let count=0;
 for(const papers of Object.values(forms) as any[])for(const paper of papers){
  const formulas=[paper.givens,...paper.parts.flatMap((p:any)=>[p.givens,p.promptMath,...p.solution.blocks.map((b:any)=>b.math)])].filter(Boolean);
  for(const formula of formulas){
   assert.doesNotThrow(()=>context.window.katex.renderToString(formula,{throwOnError:true,trust:false,output:'mathml'}),paper.id+': '+formula);
   count++;
  }
 }
 assert.equal(count,294);
});
