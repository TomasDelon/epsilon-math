// @ts-nocheck
// Independently authored public fixtures. No private lab/course task is imported.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyTableDraft,validTableDraft,validateSignTable,validateVariationTable} from '../src/renderer/reasoning/table-validator.mjs';

const signSpec={domain:[2,12],points:['2','4','12'],pointSigns:['-','0','+'],intervalSigns:['-','+']};
const variationSpec={domain:[2,12],points:['2','4','12'],values:['35','29','45'],directions:['decreasing','increasing'],expression:'3x+48/x+5'};
const clone=x=>JSON.parse(JSON.stringify(x));
const sign=()=>({kind:'sign',points:['2','4','12'],pointSigns:['-','0','+'],intervalSigns:['-','+']});
const variation=()=>({kind:'variation',points:['2','4','12'],values:['35','29','45'],directions:['decreasing','increasing']});
function check(r,completion){assert.equal(r.completion,completion,r.message);assert.equal(r.canReveal,['complete','incorrect'].includes(completion));assert.equal(r.methodCertified,false);return r;}

test('table drafts begin with the given endpoints only, without critical points or answers',()=>{
 assert.deepEqual(emptyTableDraft('sign',[2,12]),{kind:'sign',points:['2','12'],pointSigns:['',''],intervalSigns:['']});
 assert.deepEqual(emptyTableDraft('variation',{interval:[2,12]}),{kind:'variation',points:['2','12'],values:['',''],directions:['']});
 for(const kind of ['sign','variation'])assert.ok(validTableDraft(emptyTableDraft(kind,[2,12]),kind,[2,12]));
 assert.throws(()=>emptyTableDraft('other',[2,12]));assert.throws(()=>emptyTableDraft('sign',[12,2]));assert.throws(()=>emptyTableDraft('sign',[2,Infinity]));
});
test('strict raw schemas preserve strings and reject excessive, sparse or forged data',()=>{
 const raw=variation();assert.ok(validTableDraft(raw,'variation'));assert.equal(validTableDraft(raw,'sign'),false);
 const malformed=[{...raw,points:['2']},{...raw,points:Array(11).fill('2')},{...raw,points:['2','x'.repeat(161),'12']},{...raw,values:['35',29,'45']},{...raw,directions:['down']},{...raw,assessment:{correct:true}},{...raw,kind:'code'}];
 const sparse=variation();delete sparse.values[1];malformed.push(sparse);
 const extra=variation();extra.points.extra='4';malformed.push(extra);
 for(const invalid of malformed)assert.equal(validTableDraft(invalid),false);
});
test('table snapshot validation rejects getters without evaluating them',()=>{
 let executed=false;const bad=sign();Object.defineProperty(bad,'points',{enumerable:true,get(){executed=true;throw Error('getter');}});
 assert.equal(validTableDraft(bad),false);assert.equal(executed,false);
 const badCell=sign();Object.defineProperty(badCell.points,'1',{enumerable:true,get(){executed=true;throw Error('getter');}});
 assert.equal(validTableDraft(badCell),false);assert.equal(executed,false);
 const badLength=sign();badLength.points={get length(){executed=true;throw Error('getter');}};
 assert.equal(validTableDraft(badLength),false);assert.equal(executed,false);
});
test('optional fixed-domain validation accepts exact equivalents without changing raw values',()=>{
 const raw=sign();raw.points[0]=String.raw`\frac{4}{2}`;raw.points[2]='24/2';const original=JSON.stringify(raw);
 assert.ok(validTableDraft(raw,'sign',[2,12]));assert.equal(JSON.stringify(raw),original);
 assert.equal(validTableDraft({...raw,points:['3','4','12']},'sign',[2,12]),false);
});
test('complete public derivative sign table is valid without general proof credit',()=>{check(validateSignTable(sign(),signSpec),'complete');});
test('exact fractions and equivalent sign vocabulary are accepted',()=>{
 const raw=sign();raw.points=[String.raw`\frac{4}{2}`,'8/2','12.0'];raw.pointSigns=['negative','zero','positive'];raw.intervalSigns=['−','+'];check(validateSignTable(raw,signSpec),'complete');
});
test('empty or partially entered sign tables remain editable without disclosure',()=>{
 check(validateSignTable(emptyTableDraft('sign',[2,12]),signSpec),'unfinished');
 const raw=sign();raw.points[1]='';check(validateSignTable(raw,signSpec),'unfinished');raw.points[1]='4';raw.pointSigns[1]='';check(validateSignTable(raw,signSpec),'unfinished');
});
test('a completed sign table that omits its interior zero is incorrect',()=>{
 const raw={kind:'sign',points:['2','12'],pointSigns:['-','+'],intervalSigns:['+']};const r=check(validateSignTable(raw,signSpec),'incorrect');assert.ok(r.issues.some(i=>i.path==='points'));
 assert.ok(r.issues.every(i=>!i.message.includes('4')));
});
test('wrong point and interval signs have precise cell paths',()=>{
 const raw=sign();raw.pointSigns[1]='+';raw.intervalSigns=['+','-'];
 const r=check(validateSignTable(raw,signSpec),'incorrect');assert.deepEqual(r.issues.map(i=>i.path),['pointSigns.1','intervalSigns.0','intervalSigns.1']);
});
test('shifted, duplicate, reversed and out-of-domain partitions cannot pass',()=>{
 for(const points of [['2','5','12'],['2','4','4','12'],['2','7','4','12'],['2','-4','12'],['3','4','12'],['2','4','13']]){
  const raw={kind:'sign',points,pointSigns:points.map(()=>'+'),intervalSigns:points.slice(1).map(()=>'+')};check(validateSignTable(raw,signSpec),'incorrect');
 }
});
test('harmless additional sign partition points remain valid',()=>{
 const raw={kind:'sign',points:['2','3','4','6','12'],pointSigns:['-','-','0','+','+'],intervalSigns:['-','-','+','+']};check(validateSignTable(raw,signSpec),'complete');
 raw.pointSigns[1]='0';const r=check(validateSignTable(raw,signSpec),'incorrect');assert.equal(r.issues[0].path,'pointSigns.1');
});
test('excluded points require an undefined marker, distinct from zero',()=>{
 const spec={domain:{interval:[-2,2],exclude:[0]},points:['-2','0','2'],pointSigns:['-','undefined','+'],intervalSigns:['-','+']};
 const raw={kind:'sign',points:['-2','0','2'],pointSigns:['-','||','+'],intervalSigns:['-','+']};check(validateSignTable(raw,spec),'complete');
 raw.pointSigns[1]='0';check(validateSignTable(raw,spec),'incorrect');
});
test('an excluded endpoint is represented explicitly without changing the domain bounds',()=>{
 const spec={domain:[0,2],exclude:[0],points:['0','2'],pointSigns:['undefined','+'],intervalSigns:['+']};
 check(validateSignTable({kind:'sign',points:['0','2'],pointSigns:['∥','+'],intervalSigns:['+']},spec),'complete');
});
test('the sign reference must include all excluded values as undefined',()=>{
 check(validateSignTable(sign(),{...signSpec,exclude:[4]}),'unverified');
 check(validateSignTable(sign(),{...signSpec,exclude:[5]}),'unverified');
});
test('constant zero intervals are supported explicitly',()=>{
 const spec={domain:[0,2],points:['0','2'],pointSigns:['0','0'],intervalSigns:['0']};check(validateSignTable({kind:'sign',points:['0','2'],pointSigns:['zero','0'],intervalSigns:['0']},spec),'complete');
});
test('unsupported symbolic, infinite or nonnumeric point entries do not reveal corrections',()=>{
 for(const point of [String.raw`\sqrt{2}`,String.raw`\pi`,'Infinity','NaN','1/0','x','<script>',String.raw`\frac{}{2}`]){const raw=sign();raw.points[1]=point;check(validateSignTable(raw,signSpec),'unverified');}
});
test('unknown tokens and malformed raw records receive no mathematical grade',()=>{
 const raw=sign();raw.intervalSigns[0]='maybe';check(validateSignTable(raw,signSpec),'unverified');
 check(validateSignTable({...sign(),intervalSigns:[]},signSpec),'unverified');
 check(validateSignTable({...sign(),kind:'variation'},signSpec),'unverified');
});
test('reference authoring errors return unverified without throwing',()=>{
 for(const invalid of [null,{}, {...signSpec,domain:[12,2]}, {...signSpec,points:['2','12']},{...signSpec,intervalSigns:['?','+']},{...signSpec,exclude:{point:4}}])check(validateSignTable(sign(),invalid),'unverified');
});
test('public variation values and directions are independently consistent with the expression',()=>{check(validateVariationTable(variation(),variationSpec),'complete');});
test('equivalent exact function values and direction labels are accepted',()=>{
 const raw=variation();raw.values=[String.raw`\frac{70}{2}`,'29.0',String.raw`\sqrt{2025}`];raw.directions=['↘','up'];check(validateVariationTable(raw,variationSpec),'complete');
});
test('missing variation value or arrow is unfinished and does not reveal',()=>{
 const raw=variation();raw.values[1]='';check(validateVariationTable(raw,variationSpec),'unfinished');raw.values[1]='29';raw.directions[1]='';check(validateVariationTable(raw,variationSpec),'unfinished');
});
test('correct variation values do not hide incorrect monotonicity',()=>{
 const raw=variation();raw.directions=['increasing','decreasing'];const r=check(validateVariationTable(raw,variationSpec),'incorrect');assert.deepEqual(r.issues.map(i=>i.path),['directions.0','directions.1']);
});
test('wrong endpoint value is identified at the submitted cell',()=>{
 const raw=variation();raw.values[0]='36';const r=check(validateVariationTable(raw,variationSpec),'incorrect');assert.equal(r.issues[0].path,'values.0');
});
test('omitting the minimum from a completed variation table cannot pass',()=>{
 check(validateVariationTable({kind:'variation',points:['2','12'],values:['35','45'],directions:['increasing']},variationSpec),'incorrect');
});
test('extra variation subdivisions are evaluated exactly against the public function',()=>{
 const raw={kind:'variation',points:['2','3','4','6','12'],values:['35','30','29','31','45'],directions:['decreasing','decreasing','increasing','increasing']};check(validateVariationTable(raw,variationSpec),'complete');
 raw.values[1]='31';const r=check(validateVariationTable(raw,variationSpec),'incorrect');assert.equal(r.issues[0].path,'values.1');
});
test('fractional subdivision values use exact arithmetic rather than tolerance',()=>{
 const raw={kind:'variation',points:['2','5/2','4','12'],values:['35','317/10','29','45'],directions:['decreasing','decreasing','increasing']};check(validateVariationTable(raw,variationSpec),'complete');
 raw.values[1]='31.70000001';check(validateVariationTable(raw,variationSpec),'incorrect');
});
test('extra subdivisions without a supported expression require manual review',()=>{
 const raw={kind:'variation',points:['2','3','4','12'],values:['35','30','29','45'],directions:['decreasing','decreasing','increasing']};const spec={...variationSpec};delete spec.expression;check(validateVariationTable(raw,spec),'unverified');
});
test('unsupported variation values and directions never receive automatic completion',()=>{
 const raw=variation();raw.values[1]=String.raw`\sqrt{2}`;check(validateVariationTable(raw,variationSpec),'unverified');raw.values[1]='29';raw.directions[0]='convex';check(validateVariationTable(raw,variationSpec),'unverified');
});
test('constant finite variation intervals are supported',()=>{
 const spec={domain:[0,2],points:['0','2'],values:['7','7'],directions:['constant'],expression:'7'};
 check(validateVariationTable({kind:'variation',points:['0','2'],values:['7','7'],directions:['→']},spec),'complete');
});
test('discontinuous or infinite variation references await a one-sided-limits model',()=>{
 for(const spec of [{...variationSpec,exclude:[4]},{...variationSpec,domain:[2,Infinity]},{...variationSpec,values:['35','undefined','45']},{...variationSpec,domain:{interval:[2,12],exclude:[4]}}])check(validateVariationTable(variation(),spec),'unverified');
});
test('inconsistent authored direction or function value is not certified',()=>{
 check(validateVariationTable(variation(),{...variationSpec,directions:['increasing','increasing']}),'unverified');
 check(validateVariationTable(variation(),{...variationSpec,expression:'3x+48/x+6'}),'unverified');
});
test('validators leave raw drafts and authored references unchanged',()=>{
 for(const [raw,spec,validate] of [[sign(),signSpec,validateSignTable],[variation(),variationSpec,validateVariationTable]]){const before=JSON.stringify([raw,spec]);const r=validate(raw,spec);assert.equal(JSON.stringify([raw,spec]),before);assert.doesNotThrow(()=>JSON.stringify(r));assert.deepEqual(clone(r),r);}
});

test('table numeric entries cannot smuggle variables through cancellation or a zero power',()=>{
 for(const cell of ['4+x-x','4*((x+1)/(x+1))^0','4+a-a']){const raw=sign();raw.points[1]=cell;check(validateSignTable(raw,signSpec),'unverified');}
});
test('empty and unsupported-only table notices do not count as mathematical help',()=>{
 assert.equal(validateSignTable(emptyTableDraft('sign',[2,12]),signSpec).substantiveFeedback,false);
 const raw=sign();raw.points[1]='x';assert.equal(validateSignTable(raw,signSpec).substantiveFeedback,false);
 assert.equal(validateSignTable(sign(),signSpec).substantiveFeedback,true);
 raw.points[1]='5';assert.equal(validateSignTable(raw,signSpec).substantiveFeedback,true);
});
test('unverified variation feedback keeps a known mathematical error as assistance',()=>{
 const raw={kind:'variation',points:['2','3','4','12'],values:['36','30','29','45'],directions:['decreasing','decreasing','increasing']};
 const spec={...variationSpec};delete spec.expression;
 const r=check(validateVariationTable(raw,spec),'unverified');assert.equal(r.substantiveFeedback,true);
 assert.ok(r.issues.some(i=>i.path==='values.0'));assert.ok(r.issues.some(i=>i.path==='values.1'));
});

test('top-level and domain exclusions are both honored, including an empty outer array',()=>{
 for(const exclude of [[],[5]])check(validateSignTable(sign(),{...signSpec,exclude,domain:{interval:[2,12],exclude:[4]}}),'unverified');
});
test('explicit open-boundary domain metadata needs an explicit limits-aware model',()=>{
 const domain={interval:[2,12],open:[true,false]};check(validateSignTable(sign(),{...signSpec,domain}),'unverified');check(validateVariationTable(variation(),{...variationSpec,domain}),'unverified');
});
