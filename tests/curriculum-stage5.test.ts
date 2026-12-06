// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {STAGE5_SKILLS,STAGE5_ITEMS,STAGE5_RECALL_TOPICS,STAGE5_COVERAGE} from '../src/renderer/curriculum-stage5.js';
import {COURSE_ITEMS,COURSE_SKILLS,RECALL_TOPICS} from '../src/renderer/course-items.js';
import * as C from '../src/renderer/course-model.js';
import {independentEvidence} from '../src/renderer/adaptive-lesson-model.js';
const ledger=JSON.parse(readFileSync(new URL('./curriculum-stage5-ledger.json',import.meta.url),'utf8'));
const items=Object.fromEntries(STAGE5_ITEMS.map(q=>[q.id,q]));
const expectedSkills=['F.combine','F.double','F.ident','F.factor','F.frac','F.power','F.eval','F.eq','F.ineq','F.interval','F.system',
 'S.exists','S.ratio','S.context','S.affine','Q.coeff','Q.vertex','Q.profit','R.graph','R.explog',
 'D.meaning','D.poly','D.basic','D.prod','D.chain','D.composite','D.mix','T.line','T.compare',
 'O.sign','O.variation','O.econ','O.cost','O.model','M.eval','M.domain','M.partial','M.chain','M.second','M.crit','M.hessian'];

test('stage 5: all 41 missing source-pack skills are additive, scoped and linked to existing prerequisites',()=>{
 assert.deepEqual(STAGE5_SKILLS.map(k=>k.id),expectedSkills);
 assert.equal(STAGE5_ITEMS.length,456);assert.equal(STAGE5_RECALL_TOPICS.length,50);
 assert.equal(COURSE_SKILLS.length,62);assert.equal(Object.keys(COURSE_ITEMS).length,710);assert.equal(RECALL_TOPICS.length,87);
 assert.equal(new Set(STAGE5_ITEMS.map(q=>q.id)).size,456);
 const all=new Set();
 for(const k of COURSE_SKILLS){for(const p of k.prerequisites)assert.ok(all.has(p),p+' before '+k.id);all.add(k.id);}
 for(const k of STAGE5_SKILLS){assert.ok(['R','E','F'].includes(k.scope));assert.ok(STAGE5_COVERAGE.some(c=>c.skill===k.id&&c.answerScope));}
 for(const q of STAGE5_ITEMS){assert.equal(COURSE_ITEMS[q.id],q);assert.ok(q.explanation&&q.steps?.length,q.id);}
});

test('stage 5: each new skill has two diagnostics, four practice variants and two withheld delayed variants',()=>{
 for(const k of STAGE5_SKILLS){
  const prefix='s5-'+k.id.toLowerCase().replace('.','-')+'-';
  for(const [suffix,diagnostic,delayed] of [['d1',true,false],['d2',true,false],['p1',false,false],['p2',false,false],['p3',false,false],['p4',false,false],['l1',false,true],['l2',false,true]]){
   const q=items[prefix+suffix];assert.ok(q,prefix+suffix);assert.equal(!!q.placement,diagnostic);assert.equal(!!q.delayed,delayed);
   assert.equal(q.activity,diagnostic?'diagnostic':'solve');assert.equal(!!q.rule,!diagnostic&&!delayed,q.id);
  }
  const pool=STAGE5_ITEMS.filter(q=>q.skill===k.id&&q.activity!=='recall'&&!q.id.includes('-sketch-'));
  const keys=pool.map(q=>q.given+'|'+q.prompt+'|'+(q.figure?.id||''));assert.equal(new Set(keys).size,keys.length,k.id+' repeated concrete task');
 }
 for(const topic of STAGE5_RECALL_TOPICS){
  const qs=STAGE5_ITEMS.filter(q=>q.topic===topic.id);assert.equal(qs.length,2,topic.id);
  assert.ok(qs.every(q=>q.activity==='recall'&&q.skill===topic.skill&&!q.rule&&!q.delayed));
 }
});

test('stage 5: independently checked 352-answer ledger and 100 recall responses agree with the grading contracts',()=>{
 const nonRecall=STAGE5_ITEMS.filter(q=>q.activity!=='recall'&&q.inputType!=='manual-sketch');
 assert.equal(nonRecall.length,352);assert.deepEqual(new Set(Object.keys(ledger)),new Set(nonRecall.map(q=>q.id)));
 let manual=0,automatic=0;
 for(const q of STAGE5_ITEMS){
  if(q.inputType==='manual-sketch')continue;
  const raw=q.activity==='recall'?q.answer:ledger[q.id];assert.equal(q.answer,raw,q.id);
  const g=C.gradeCourseItem(q,raw);
  if(['manual-expression','manual-written'].includes(q.inputType)){assert.equal(g.valid,true,q.id);assert.equal(g.manual,true,q.id);assert.equal(g.correct,undefined,q.id);manual++;}
  else{assert.deepEqual(g,{valid:true,correct:true},q.id);automatic++;}
 }
 assert.equal(manual,132);assert.equal(automatic,320);
});

test('stage 5: wrong derivatives, omitted partial terms and extra denominator exclusions do not pass',()=>{
 const quotient=items['s5-d-mix-d1'];
 assert.equal(C.gradeCourseItem(quotient,'(2x^2+12x+7)/(x+3)^2').correct,false);
 assert.equal(C.gradeCourseItem(quotient,'((2x^2+12x-7)*(x-8))/((x+3)^2*(x-8))').valid,false);
 assert.equal(C.gradeCourseItem(quotient,'(2x*(x+3)*2-(2x^2+7))/(x+3)^2').correct,true);
 const partial=items['s5-m-partial-d1'];
 assert.equal(C.gradeCourseItem(partial,'12x^2y^2+7').correct,false);
 assert.equal(C.gradeCourseItem(partial,'7y+12y^2*x^2').correct,true);
 const logarithm=items['s5-d-composite-d1'];
 assert.equal(C.gradeCourseItem(logarithm,'3x/(3x^2+11)').correct,false);
 assert.equal(C.gradeCourseItem(logarithm,'6x/(3x^2+11)').correct,true);
});

test('stage 5: final-form requirements are enforced or explicitly manual, never inferred from equivalence alone',()=>{
 for(const id of ['s5-f-double-d1','s5-f-ident-d1','s5-f-combine-d1']){
  const q=items[id];assert.equal(C.gradeCourseItem(q,q.given).valid,false,id);
 }
 assert.equal(C.gradeCourseItem(items['s5-f-eval-d1'],'3*9+15+2').valid,false);
 assert.equal(C.gradeCourseItem(items['s5-f-eval-d1'],'44').correct,true);
 assert.equal(items['s5-f-power-d1'].inputType,'manual-expression');
 assert.equal(items['s5-f-factor-d1'].inputType,'manual-expression');
 assert.equal(C.gradeCourseItem(items['s5-f-factor-d1'],'12x+28').manual,true);
 assert.equal(C.gradeCourseItem(items['s5-d-basic-d1'],'7/(2sqrt(x))-9/x^2').manual,true);
});

test('stage 5: endpoint strictness, complete sets and the zero-Hessian caveat are preserved',()=>{
 const linear=items['s5-f-eq-d1'];assert.equal(C.gradeCourseItem(linear,'{6}').correct,true);assert.equal(C.gradeCourseItem(linear,'{6,0}').correct,false);
 const inequality=items['s5-f-ineq-d1'];assert.equal(C.gradeCourseItem(inequality,'[-3,inf)').correct,true);assert.equal(C.gradeCourseItem(inequality,'(-3,inf)').correct,false);
 const profit=items['s5-q-profit-d1'];assert.equal(C.gradeCourseItem(profit,'(4,9)').correct,true);assert.equal(C.gradeCourseItem(profit,'[4,9]').correct,false);
 const hessian=items['s5-m-hessian-p2'];assert.equal(C.gradeCourseItem(hessian,'unknown').correct,true);assert.equal(C.gradeCourseItem(hessian,'min').correct,false);
 const root=items['s5-d-basic-root-domain-r1'];assert.equal(C.gradeCourseItem(root,'(0,inf)').correct,true);assert.equal(C.gradeCourseItem(root,'[0,inf)').correct,false);
});

test('stage 5: supported tangent answers accept point-slope and expanded forms but reject a line with a hole',()=>{
 const q=items['s5-t-line-d1'];
 assert.equal(C.gradeCourseItem(q,'5x-13').correct,true);
 assert.equal(C.gradeCourseItem(q,'2+5(x-3)').correct,true);
 assert.equal(C.gradeCourseItem(q,'(5x-13)(x-8)/(x-8)').valid,false);
 assert.equal(C.gradeCourseItem(q,'5x+13').correct,false);
});

test('stage 5: whole-question proof and planar-domain work remains explicit manual evidence after save/restart',()=>{
 assert.equal(STAGE5_ITEMS.filter(q=>q.id.includes('-proof-')).length,8);
 let c=C.selectCourse(C.newCourse(),'sciences-po');c=C.beginCourse(c,'skill','M.domain',null,1000);
 const q=COURSE_ITEMS[c.session.queue[0]];assert.equal(q.inputType,'manual-written');
 assert.equal(C.submitCourse(c.session,'',1001).valid,false);
 const r=C.submitCourse(c.session,'The square-root argument must be nonnegative, so x²+y² ≤ 36.',1002);
 assert.equal(r.manual,true);assert.equal(r.state.phase,'selfcheck');
 const checked=C.finishCourseSelfCheck(r.state,true,1003);c=C.saveCourseSession(c,checked);
 const o=checked.observations.at(-1);assert.equal(o.grading,'manual');assert.equal(o.maxSupport,3);assert.equal(independentEvidence(o),false);
 assert.equal(C.validCourse(JSON.parse(JSON.stringify(c))),true);
 const forged=structuredClone(c);forged.session.observations.at(-1).grading='automatic';forged.session.observations.at(-1).outcome='correct';forged.session.observations.at(-1).maxSupport=0;
 assert.equal(C.validCourse(forged),false);
});

test('stage 5: reading figures belong only to declared reading questions; drawing correction figures stay separate',()=>{
 const reading=STAGE5_ITEMS.filter(q=>q.figure);assert.equal(reading.length,8);
 assert.equal(new Set(reading.map(q=>q.figure.id)).size,8);
 for(const q of reading){assert.equal(q.skill,'R.graph');assert.equal(q.figure.purpose,'graph-reading');assert.ok(q.figure.alt);assert.ok(!q.given.includes('f(x)='));}
 for(const q of reading.filter(q=>q.delayed))assert.ok(!reading.some(p=>!p.delayed&&p.figure.id===q.figure.id));
 const sketches=STAGE5_ITEMS.filter(q=>q.inputType==='manual-sketch');assert.equal(sketches.length,4);
 assert.equal(new Set(sketches.map(q=>q.sketch.figureId)).size,4);
 for(const q of sketches){
  assert.equal(q.figure,undefined);assert.equal(q.answer,'');assert.ok(q.explanation&&q.steps.length);
  for(const range of [q.sketch.viewport.x,q.sketch.viewport.y])assert.ok(range.length===2&&range.every(Number.isFinite)&&range[0]<range[1]);
  assert.equal(C.gradeCourseItem(q,'').valid,false);
  const raw=JSON.stringify({version:1,strokes:[[[.1,.2],[.4,.6]]]});
  const drawing=C.gradeCourseItem(q,raw);assert.equal(drawing.valid,true);assert.equal(drawing.manual,true);assert.equal(drawing.correct,undefined);
 }
});

test('stage 5: all authored equations and support examples parse through the app’s actual local KaTeX version',()=>{
 const context={window:{}};vm.runInNewContext(readFileSync(new URL('../src/renderer/vendor/katex-0.16.27.js',import.meta.url),'utf8'),context);
 const all=new Map();
 for(const q of STAGE5_ITEMS)for(const value of [q.given,...q.steps,...(q.rule?[q.rule.math,...q.rule.example]:[])])if(!all.has(value))all.set(value,q.id);
 assert.ok(all.size>1100);
 for(const [value,id] of all)assert.doesNotThrow(()=>context.window.katex.renderToString(value,{throwOnError:true,trust:false,output:'mathml'}),id+': '+value);
});
