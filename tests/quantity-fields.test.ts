import test from 'node:test';
import assert from 'node:assert/strict';
import {validateOptimum} from '../src/renderer/reasoning/quantity-validator.mjs';
import {SCIENCES_PO_FORMS} from '../src/renderer/sciences-po-papers.js';
import {COMPOUND_PROBLEMS} from '../src/renderer/compound-problem.js';

const spec={quantity:'800',quantityUnit:'items',cost:'23',costUnit:'eur-per-item'};
const grade=(raw:any)=>validateOptimum(raw,spec,{includeFields:true});
const legacyCorrect='{"canReveal":true,"completion":"complete","final":"correct","reasoning":"not-shown","issues":[],"message":"Both quantities and their units are correct."}';
const legacyWrongQuantity='{"canReveal":true,"completion":"incorrect","final":"incorrect","reasoning":"not-shown","issues":[{"path":"quantity","message":"Check the production quantity and the scale of its unit."}],"message":"Compare your conclusion with the worked correction."}';

test('legacy quantity reports remain byte-identical unless a new authored part explicitly opts in',()=>{
 assert.equal(JSON.stringify(validateOptimum(spec,spec)),legacyCorrect);
 assert.equal(JSON.stringify(validateOptimum(spec,spec,{includeFields:false})),legacyCorrect);
 const wrong={...spec,quantity:'8'};
 assert.equal(JSON.stringify(validateOptimum(wrong,spec)),legacyWrongQuantity);
 assert.equal(JSON.stringify(validateOptimum(wrong,spec,{includeFields:false})),legacyWrongQuantity);
 for(const raw of [spec,wrong,{...spec,cost:'24'},{...spec,costUnit:'eur-total'}]){
  const report:any=grade(raw);
  assert.ok(Object.hasOwn(report,'fields'));
  delete report.fields;
  assert.equal(JSON.stringify(report),JSON.stringify(validateOptimum(raw,spec)));
 }
 for(const p of COMPOUND_PROBLEMS){
  const optimum=p.parts.find(p=>p.kind==='optimum') as any;
  assert.ok(optimum&&!Object.hasOwn(optimum,'assessmentPolicy'));
  assert.ok(!Object.hasOwn(validateOptimum(optimum.quantitySpec,optimum.quantitySpec),'fields'));
 }
});

test('each opt-in field represents one complete number-and-unit pair',()=>{
 const exact:any=grade(spec);
 assert.deepEqual(exact.fields,{quantity:true,cost:true});
 assert.equal(exact.completion,'complete');
 const scaled:any=grade({quantity:'8',quantityUnit:'hundreds',cost:'2300',costUnit:'cent-per-item'});
 assert.deepEqual(scaled.fields,{quantity:true,cost:true});
 assert.equal(scaled.completion,'complete');
 const fraction:any=grade({...spec,quantity:'1600/2',cost:'46/2'});
 assert.deepEqual(fraction.fields,{quantity:true,cost:true});
 const wrongScale:any=grade({...spec,quantity:'8'});
 assert.deepEqual(wrongScale.fields,{quantity:false,cost:true});
 assert.equal(wrongScale.completion,'incorrect');
 assert.equal(wrongScale.canReveal,true);
 const wrongCost:any=grade({...spec,cost:'24'});
 assert.deepEqual(wrongCost.fields,{quantity:true,cost:false});
 const wrongBoth:any=grade({...spec,quantity:'8',cost:'24'});
 assert.deepEqual(wrongBoth.fields,{quantity:false,cost:false});
 const total:any=grade({...spec,costUnit:'eur-total'});
 assert.deepEqual(total.fields,{quantity:true,cost:false});
 assert.equal(total.issues[0].path,'costUnit');
});

test('unsupported, incomplete or malformed values cannot manufacture partial correctness',()=>{
 for(const raw of [
  {...spec,cost:''},
  {...spec,quantityUnit:'tons'},
  {...spec,costUnit:'usd-per-item'},
  {...spec,quantity:'x-x+800'},
  {...spec,quantity:'800',cost:'\\ln(2)'},
  {...spec,quantity:'800',cost:'1/0'},
  {quantity:'800',quantityUnit:'items'},
 ]){
  const report:any=grade(raw);
  assert.equal(report.canReveal,false,JSON.stringify(raw));
  assert.ok(!Object.hasOwn(report,'fields'),JSON.stringify(raw));
 }
 for(const reference of [
  {...spec,quantity:'not a number'},
  {...spec,costUnit:'usd-per-item'},
  {...spec,quantityUnit:'tons'},
 ]){
  const report:any=validateOptimum(spec,reference,{includeFields:true});
  assert.equal(report.canReveal,false);
  assert.ok(!Object.hasOwn(report,'fields'));
 }
});

test('only the new Sciences Po optimum parts opt into pair-level feedback',()=>{
 for(const papers of Object.values(SCIENCES_PO_FORMS)){
  const optimum=papers.find(p=>p.topicId==='function-study')!.parts.find((p:any)=>p.kind==='optimum');
  assert.equal(optimum.assessmentPolicy,'quantities-v2');
  const report:any=validateOptimum(optimum.quantitySpec,optimum.quantitySpec,{includeFields:optimum.assessmentPolicy==='quantities-v2'});
  assert.deepEqual(report.fields,{quantity:true,cost:true});
 }
 const c:any=SCIENCES_PO_FORMS.C.find(p=>p.topicId==='function-study')!.parts.find(p=>p.kind==='optimum');
 assert.equal(c.quantitySpec.cost,'23');
 const partial=grade({quantity:'8',quantityUnit:'items',cost:'23',costUnit:'eur-per-item'});
 assert.ok('fields' in partial);
 assert.deepEqual(partial.fields,{quantity:false,cost:true});
});
