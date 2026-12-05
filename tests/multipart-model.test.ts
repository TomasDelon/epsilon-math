// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {PROBLEM,PARTS} from '../src/renderer/multipart-problem.js';
import {SOLUTIONS,FACTS} from '../src/renderer/multipart-solutions.js';
import * as M from '../src/renderer/multipart-model.js';
const part=id=>PARTS.find(p=>p.id===id);
const expected=id=>({...SOLUTIONS[id].expected});
const raw=(id,change={})=>({...expected(id),...change});
function checked(s,answer,at=1000){const r=M.submitMultipart(s,answer,at);assert.ok(r.valid,r.error);assert.ok(M.validMultipart(r.state));return r.state;}
function advance(s){const next=M.advanceMultipart(s);assert.ok(M.validMultipart(next));return next;}
function toPart(id){let s=M.newMultipart();while(M.activePart(s)?.id!==id)s=advance(checked(s,expected(M.activePart(s).id)));return s;}

test('multipart canonical arithmetic, factorization, variation and unit scaling are independently checked',()=>{
 assert.deepEqual(PROBLEM.bounds,[2,12]);
 assert.equal(PARTS.length,5);
 assert.equal(3-48/4**2,0);
 assert.ok(3-48/2**2<0&&3-48/12**2>0);
 const C=x=>3*x+48/x+5;
 assert.deepEqual([C(2),C(4),C(12)],[35,29,45]);
 assert.deepEqual(FACTS.variation.values,[35,29,45]);
 assert.equal(4*100,400);
 for(const p of PARTS.slice(0,4))assert.equal(M.gradePart(p,expected(p.id)).correct,true,p.id);
 assert.equal(M.gradePart(part('derivative'),raw('derivative',{derivative:'(3x^2-48)/x^2',reciprocal:'-48x^(-2)'})).correct,true);
 assert.equal(M.gradePart(part('signs'),raw('signs',{factor:'(3x-12)(x+4)'})).correct,true);
});
test('missing, unsupported, equivalent but un-factored and extra-domain-hole forms remain ungraded',()=>{
 const d=part('derivative'),s=part('signs');
 assert.equal(M.gradePart(d,raw('derivative',{linear:'',reciprocal:'',constant:''})).valid,false);
 assert.equal(M.gradePart(d,raw('derivative',{reciprocal:'\\frac{48}{}'})).valid,false);
 assert.equal(M.gradePart(d,raw('derivative',{derivative:'(3x^2-48)(x-3)/(x^2(x-3))'})).valid,false);
 assert.equal(M.gradePart(s,raw('signs',{factor:'3x^2-48'})).valid,false);
 assert.equal(M.gradePart(s,raw('signs',{factor:'(3x^2-48)(x-x+1)'})).valid,false);
 assert.equal(M.gradePart(s,raw('signs',{zero:'x-x+4'})).valid,false);
 assert.equal(M.gradePart(s,raw('signs',{at:''})).valid,false);
 assert.equal(M.gradePart(s,raw('signs',{left:'bogus'})).valid,false);
});
test('objective semantic grading catches each incorrect derivative, breakpoint, sign, direction, value and unit',()=>{
 const examples=[
 ['derivative',{reciprocal:'48/x^2'},'reciprocal'],
 ['signs',{zero:'5'},'zero'],['signs',{at:'positive'},'at'],['signs',{left:'positive'},'left'],
 ['variation',{minimum:'28'},'minimum'],['variation',{first:'up'},'first'],['variation',{end:'44'},'end'],
 ['optimum',{quantity:'4'},'quantity'],['optimum',{quantityUnit:'hundreds'},'quantityUnit'],['optimum',{costUnit:'eur-total'},'costUnit']
 ];
 for(const [id,change,field] of examples){
  const g=M.gradePart(part(id),raw(id,change));assert.equal(g.valid,true,id);assert.equal(g.correct,false,id);assert.equal(g.fields[field],false,id);
 }
});
test('corrections stop cascading errors and store exact source of intermediate facts',()=>{
 let s=M.newMultipart();assert.equal(M.establishedFacts(s.results,M.activePart(s)).length,0);
 s=checked(s,raw('derivative',{reciprocal:'48/x^2'}));assert.equal(s.results[0].outcome,'wrong');assert.equal(s.results[0].factSource,'correction');assert.equal(s.index,0);assert.equal(s.phase,'feedback');
 assert.throws(()=>M.submitMultipart(s,expected('derivative')),/no longer active/);
 s=advance(s);assert.deepEqual(M.establishedFacts(s.results,M.activePart(s)),[{id:'derivative',partId:'derivative',source:'correction'}]);
 s=checked(s,raw('signs',{zero:'5'}));assert.equal(s.results[1].outcome,'wrong');s=advance(s);
 assert.deepEqual(M.establishedFacts(s.results,M.activePart(s)),[{id:'signs',partId:'signs',source:'correction'}]);
 s=checked(s,expected('variation'));assert.equal(s.results[2].outcome,'correct');assert.equal(s.results[2].factSource,'assisted');s=advance(s);
 s=checked(s,expected('optimum'));assert.equal(s.results[3].outcome,'correct');assert.equal(s.results[3].factSource,'assisted');s=advance(s);
 assert.deepEqual(M.establishedFacts(s.results,M.activePart(s)).map(f=>f.id),['signs','optimum']);
 const r=M.submitMultipart(s,{explanation:'A student response'},2000);assert.equal(r.manual,true);assert.equal(r.state.phase,'selfcheck');assert.equal(r.state.results.length,4);
 s=M.finishMultipartSelfCheck(r.state,true,2001);s=advance(s);assert.equal(s.phase,'done');
 assert.deepEqual(M.multipartSummary(s),{independent:0,contextSupported:2,wrong:2,manual:1,revealed:0,skipped:0,practice:['D.power-sum','D.sign','D.interpretation']});
 assert.ok(M.validMultipart(JSON.parse(JSON.stringify(s))));
});
test('all correct quantitative parts remain independent; written interpretation is explicitly manual',()=>{
 let s=M.newMultipart();
 for(const p of PARTS.slice(0,4))s=advance(checked(s,expected(p.id)));
 const r=M.submitMultipart(s,{explanation:'Reasoning'},1000);assert.equal(r.manual,true);assert.equal(r.state.results.length,4);
 s=advance(M.finishMultipartSelfCheck(r.state,false,1001));
 assert.equal(M.multipartSummary(s).independent,4);assert.equal(M.multipartSummary(s).manual,1);assert.equal(M.multipartSummary(s).wrong,0);
});
test('skip, reveal and self-check preserve different observations and cannot grant independence',()=>{
 let s=M.newMultipart();assert.throws(()=>M.advanceMultipart(s));
 s=M.skipMultipart(s,s.draft,1000);assert.equal(s.results[0].outcome,'skipped');assert.equal(s.results[0].factSource,'correction');s=advance(s);
 s=M.revealMultipart(s,s.draft,1001);assert.equal(s.results[1].grading,'reveal');s=advance(s);
 assert.throws(()=>M.openMultipartSelfCheck(s,s.draft),/Complete/);
 s=M.openMultipartSelfCheck(s,expected('variation'));assert.equal(s.results.length,2);
 s=advance(M.finishMultipartSelfCheck(s,true,1002));assert.equal(s.results[2].grading,'manual');
 s=advance(checked(s,expected('optimum')));assert.equal(s.results[3].factSource,'assisted');
 s=advance(M.skipMultipart(s,s.draft,1003));const summary=M.multipartSummary(s);
 assert.equal(summary.independent,0);assert.equal(summary.skipped,2);assert.equal(summary.revealed,1);assert.equal(summary.manual,1);
});
test('draft and validated state resume, malformed or duplicate evidence rejected',()=>{
 let s=M.newMultipart();s=M.saveMultipartDraft(s,{...s.draft,linear:'3'});assert.equal(s.draft.linear,'3');
 assert.equal(M.validMultipart(JSON.parse(JSON.stringify(s))),true);
 const invalid=M.submitMultipart(s,s.draft);assert.equal(invalid.valid,false);assert.equal(s.results.length,0);
 s=checked(s,expected('derivative'));assert.equal(M.validMultipart({...s,results:[...s.results,...s.results]}),false);
 assert.equal(M.validMultipart({...s,results:[{...s.results[0],factSource:'correction'}]}),false);
 assert.equal(M.validMultipart({...s,results:[{...s.results[0],fields:{...s.results[0].fields,linear:false}}]}),false);
 s=advance(s);assert.equal(M.validMultipart({...s,index:3}),false);
});
