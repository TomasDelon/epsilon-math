import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/renderer/multipart-model.js';
import {COMPOUND_PROBLEM as P} from '../src/renderer/compound-problem.js';
import {REASONING_PROBLEM} from '../src/renderer/reasoning-problem.js';
import {validateOptimum} from '../src/renderer/reasoning/quantity-validator.mjs';
const copy=(s:any)=>JSON.parse(JSON.stringify(s));
const fresh=()=>M.newMultipart(P.id);
const answer=(...values:string[])=>({kind:'reasoning',rows:values.map(value=>({kind:'math',value}))});
const derivative=()=>answer("C'(x)=3-48/x^2",'=(3x^2-48)/x^2');
const signs=()=>({kind:'sign',points:['2','4','12'],pointSigns:['-','0','+'],intervalSigns:['-','+']});
const variation=()=>({kind:'variation',points:['2','4','12'],values:['35','29','45'],directions:['decreasing','increasing']});
const optimum=()=>({quantity:'400',quantityUnit:'items',cost:'29',costUnit:'eur-per-item'});
function submit(s:any,raw:any){const next=M.submitMultipart(s,raw,1000);assert.equal(next.valid,true,next.error);assert.ok(M.validMultipart(copy(next.state)));return next.state;}
function finish(s:any,raw:any){return M.advanceMultipart(submit(s,raw));}
function at(index:number){let s=fresh();for(const raw of [derivative(),signs(),variation(),optimum()].slice(0,index))s=finish(s,raw);return s;}

test('new whole-question record preserves previous problem identities and exposes no critical point in drafts',()=>{
 const s=fresh();assert.equal(s.version,3);assert.equal(s.problem,'workshop-free-study-v1');assert.ok(M.validMultipart(s));
 assert.equal(M.newMultipart().version,1);assert.equal(M.newMultipart(REASONING_PROBLEM.id).version,2);
 assert.equal(M.partsFor(s).length,5);assert.equal(M.factsFor(s),P.facts);
 assert.deepEqual(M.emptyAnswer(P.parts[1]),{kind:'sign',points:['2','12'],pointSigns:['',''],intervalSigns:['']});
 assert.deepEqual(M.emptyAnswer(P.parts[2]),{kind:'variation',points:['2','12'],values:['',''],directions:['']});
 assert.equal(P.parts[0].fields.length,0);assert.equal(P.parts[1].fields.length,0);
 assert.throws(()=>M.revisionImpact(M.newMultipart(REASONING_PROBLEM.id),'derivative'),/does not support/);
});

test('five complete questions retain independent mathematics and explicitly manual interpretation',()=>{
 let s=at(4);assert.equal(s.index,4);assert.equal(s.results.length,4);
 assert.deepEqual(s.results.map((r:any)=>r.factSource),['learner','learner','learner','learner']);
 const raw={explanation:'The model falls up to 400 items, then rises. Its minimum is EUR29 per item. This is not a causal explanation.'};
 const checked=M.submitMultipart(s,raw);assert.equal(checked.manual,true);assert.equal(checked.state.phase,'selfcheck');
 assert.throws(()=>M.advanceMultipart(checked.state),/Review the correction/);
 s=M.advanceMultipart(M.finishMultipartSelfCheck(checked.state,true,1001));
 assert.equal(s.phase,'done');assert.ok(M.validMultipart(copy(s)));
 assert.deepEqual(M.multipartSummary(s),{independent:4,contextSupported:0,wrong:0,manual:1,revealed:0,skipped:0,practice:['D.interpretation']});
 assert.equal(s.results[4].assessment,null);assert.equal(s.results[4].factSource,'correction');
 assert.throws(()=>M.submitMultipart(s,raw),/no longer active/);
});

test('wrong earlier derivative supplies correct context without cascading mathematical penalties',()=>{
 let s=finish(fresh(),answer("C'(x)=3+48/x^2",'=(3x^2-48)/x^2'));
 assert.equal(s.results[0].outcome,'wrong');assert.equal(s.results[0].factSource,'correction');
 s=finish(s,signs());assert.equal(s.results[1].outcome,'correct');assert.equal(s.results[1].factSource,'assisted');
 assert.deepEqual(s.results[1].context,[{id:'derivative',partId:'derivative',source:'correction'}]);
 s=finish(s,variation());assert.equal(s.results[2].outcome,'correct');assert.equal(s.results[2].factSource,'assisted');
 assert.ok(M.validMultipart(copy(s)));
});

test('empty and unsupported table checks stay editable without correction or false failure',()=>{
 const s=at(1),empty=M.submitMultipart(s,s.draft);
 assert.equal(empty.valid,false);assert.equal(empty.report.canReveal,false);assert.equal(empty.state.results.length,1);
 assert.equal(empty.state.phase,'question');assert.equal(empty.state.maxSupport,0);
 const raw=signs();raw.points[1]='\\ln(2)';
 const unknown=M.submitMultipart(s,raw);assert.equal(unknown.valid,false);assert.equal(unknown.report.completion,'unverified');
 assert.equal(unknown.state.maxSupport,0);assert.deepEqual(unknown.state.draft,raw);assert.ok(M.validMultipart(copy(unknown.state)));
 const wrong=signs();wrong.intervalSigns[0]='+';
 const feedback=submit(s,wrong);assert.equal(feedback.results[1].outcome,'wrong');assert.equal(feedback.results[1].assessment.scope,'authored-table');
 assert.equal(feedback.results[1].assessment.methodCertified,false);
});

test('partially completed dynamic tables survive without normalization and cannot forge a different domain',()=>{
 const s=at(1),raw={kind:'sign',points:['2','8/2','12'],pointSigns:['negative','','positive'],intervalSigns:['','+']};
 const saved=M.saveMultipartDraft(s,raw);assert.deepEqual(saved.draft,raw);assert.ok(M.validMultipart(copy(saved)));
 const changed=copy(saved);changed.draft.points[0]='1';assert.equal(M.validMultipart(changed),false);
 assert.throws(()=>M.saveMultipartDraft(s,{...raw,unexpected:true}));
 assert.equal(M.validMultipart({...saved,draft:{...raw,points:['2',...Array(20).fill('4'),'12']}}),false);
});

test('optimum uses exact physical quantities with euros and checks dimensions',()=>{
 const p=P.parts[3],spec=p.quantitySpec;
 assert.equal(validateOptimum(optimum(),spec).completion,'complete');
 const converted={quantity:'4',quantityUnit:'hundreds',cost:'2900',costUnit:'cent-per-item'};
 assert.equal(validateOptimum(converted,spec).completion,'complete');
 assert.equal(M.gradePart(p,converted).correct,true);
 assert.equal(M.gradePart(p,{...optimum(),quantity:'4'}).correct,false);
 const wrongUnit=M.gradePart(p,{...optimum(),costUnit:'eur-total'});assert.equal(wrongUnit.correct,false);
 assert.equal(wrongUnit.report.issues[0].path,'costUnit');
 assert.equal(validateOptimum({...optimum(),costUnit:'usd/item'},spec).canReveal,false);
 assert.equal(validateOptimum(optimum(),{...spec,cost:'1/0'}).canReveal,false);
 assert.equal(M.gradePart(p,{...optimum(),quantity:'x'}).valid,false);
 assert.equal(M.gradePart(p,{...optimum(),quantity:'400*x/x'}).valid,false);
 assert.equal(M.gradePart(p,{...optimum(),quantity:'9'.repeat(161)}).valid,false);
});

test('editing a completed answer confirms dependent resets and archives every prior submitted or partial answer',()=>{
 let s=at(2);const partial={...variation(),values:['35','','']};s=M.saveMultipartDraft(s,partial);
 const original=copy(s),impact=M.revisionImpact(s,'derivative');
 assert.deepEqual(impact.resetPartIds,['signs','variation']);assert.equal(impact.requiresConfirmation,true);
 assert.throws(()=>M.reviseMultipart(s,'derivative'),(e:any)=>e.code==='reset-confirmation-required');
 assert.deepEqual(s,original);
 const edited=M.reviseMultipart(s,'derivative',{confirmReset:true,now:2000});
 assert.equal(edited.phase,'question');assert.equal(edited.index,0);assert.equal(edited.results.length,0);
 assert.deepEqual(edited.draft,original.results[0].raw);assert.equal(edited.maxSupport,3);
 assert.deepEqual(edited.revisions[0].snapshot.draft,partial);assert.deepEqual(edited.revisions[0].snapshot.results,original.results);
 assert.equal(edited.revisions[0].snapshot.revisions.length,0);assert.ok(M.validMultipart(copy(edited)));
 const corrected=finish(edited,derivative());assert.equal(corrected.results[0].factSource,'assisted');assert.equal(corrected.results[0].maxSupport,3);
 assert.equal(corrected.maxSupport,3);assert.deepEqual(corrected.draft,M.emptyAnswer(P.parts[1]));
 assert.equal(finish(corrected,signs()).results[1].factSource,'assisted');
});

test('current correction can be revised without destructive confirmation but never regains independence',()=>{
 const s=submit(fresh(),derivative()),impact=M.revisionImpact(s,'derivative');assert.equal(impact.requiresConfirmation,false);
 const edited=M.reviseMultipart(s,'derivative',{now:2000});assert.equal(edited.results.length,0);
 const again=submit(edited,derivative());assert.equal(again.results[0].factSource,'assisted');
 assert.equal(again.revisions[0].snapshot.results[0].factSource,'learner');assert.ok(M.validMultipart(copy(again)));
 const forged=copy(edited);forged.support[0]=0;forged.maxSupport=0;assert.equal(M.validMultipart(forged),false);
 const forgedResult=copy(again);forgedResult.results[0].maxSupport=0;forgedResult.results[0].factSource='learner';forgedResult.maxSupport=0;
 assert.equal(M.validMultipart(forgedResult),false);
});

test('saved history and reports are replayed and revision limits preserve originals',()=>{
 let s=submit(fresh(),derivative());s=M.reviseMultipart(s,'derivative',{now:2000});
 const forged=copy(s);forged.revisions[0].snapshot.results[0].assessment.final='incorrect';assert.equal(M.validMultipart(forged),false);
 const nested=copy(s);nested.revisions[0].snapshot.revisions=[copy(s.revisions[0])];assert.equal(M.validMultipart(nested),false);
 const tooMany=copy(s);tooMany.revisions=Array.from({length:31},()=>copy(s.revisions[0]));assert.equal(M.validMultipart(tooMany),false);
 const incomplete=copy(s);incomplete.revisions[0].snapshot.draft.rows[0].value='changed';assert.equal(M.validMultipart(incomplete),false);
 assert.ok(JSON.stringify(s).length<M.COMPOUND_LIMITS.bytes);
});

test('manual table, reveal and skip preserve explicit provenance and exactly one committed result',()=>{
 const s=at(1),raw={...signs(),pointSigns:['-','','+']};
 const manual=M.finishMultipartSelfCheck(M.openMultipartSelfCheck(s,raw),false,1002);
 assert.equal(manual.results[1].outcome,'self-practice');assert.equal(manual.results[1].assessment,null);
 assert.equal(manual.results[1].maxSupport,3);assert.equal(manual.results[1].factSource,'correction');assert.ok(M.validMultipart(copy(manual)));
 for(const fn of [M.revealMultipart,M.skipMultipart]){
  const next=fn(s,s.draft,1003);assert.equal(next.results.length,2);assert.equal(next.results[1].factSource,'correction');
  assert.ok(M.validMultipart(copy(next)));assert.throws(()=>fn(next,next.draft,1004));
 }
});
