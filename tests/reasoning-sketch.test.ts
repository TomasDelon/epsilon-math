// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {SKETCH_LIMITS,emptySketch,decodeSketch,encodeSketch,validSketch,validSketchData,hasSketchContent} from '../src/renderer/reasoning/sketch-model.mjs';
const drawing=()=>({version:1,strokes:[[[0,.5],[.25,.25],[.5,0]],[[.5,0],[.75,.25],[1,.5]]]});

test('empty drawing has explicit valid storage and never counts as an answer',()=>{
 assert.equal(emptySketch(),'{"version":1,"strokes":[]}');
 for(const raw of ['', ' \n ',emptySketch()]){assert.equal(validSketch(raw),true);assert.deepEqual(decodeSketch(raw),{version:1,strokes:[]});assert.equal(hasSketchContent(raw),false);}
});
test('freehand stroke order and exact accepted coordinates survive round trip',()=>{
 const raw=drawing();raw.strokes[0][1]=[.123456789012345,.987654321098765];const before=JSON.stringify(raw);
 const serialized=encodeSketch(raw);assert.equal(serialized,before);assert.deepEqual(decodeSketch(serialized),raw);assert.equal(hasSketchContent(serialized),true);assert.equal(JSON.stringify(raw),before);
});
test('decoding creates independent snapshots instead of shared mutable drawing state',()=>{
 const raw=encodeSketch(drawing()),first=decodeSketch(raw),second=decodeSketch(raw);first.strokes[0][0][0]=.8;
 assert.equal(second.strokes[0][0][0],0);assert.equal(decodeSketch(raw).strokes[0][0][0],0);
});
test('single plotted points and boundary coordinates are meaningful manual input',()=>{
 for(const point of [[0,0],[0,1],[1,0],[1,1],[.5,.5]]){const raw=encodeSketch({version:1,strokes:[[point]]});assert.equal(hasSketchContent(raw),true);assert.deepEqual(decodeSketch(raw).strokes[0][0],point);}
});
test('validation does not infer a function, mathematical correctness or a score',()=>{
 const raw=encodeSketch(drawing());assert.deepEqual(Object.keys(decodeSketch(raw)),['version','strokes']);
 for(const extra of [{correct:true},{assessment:{correct:true}},{viewport:{x:[0,1],y:[0,1]}},{grade:100}])assert.equal(validSketch(JSON.stringify({...drawing(),...extra})),false);
});
test('malformed, future-format and non-string saved data are rejected safely',()=>{
 for(const raw of [null,undefined,123,{},[], 'null','[]','{}','false','[1,2]','{"version":2,"strokes":[]}','{"version":1,"strokes":', '<svg onload="alert(1)"></svg>']){assert.equal(validSketch(raw),false);assert.equal(decodeSketch(raw),null);assert.equal(hasSketchContent(raw),false);}
});
test('non-finite, out-of-bounds and nonnumeric coordinates cannot enter a drawing',()=>{
 for(const bad of [NaN,Infinity,-Infinity,-.0001,1.0001,null,undefined,'0.5',true,1n]){
  const data={version:1,strokes:[[[bad,.5]]]};assert.equal(validSketchData(data),false);assert.throws(()=>encodeSketch(data));
 }
 assert.equal(validSketch('{"version":1,"strokes":[[[1e999,0]]]}'),false);
});
test('coordinate pairs and strokes have an exact shape',()=>{
 for(const stroke of [[],[[]],[[0]],[[0,0,0]],[[[0],0]],[[{},0]],'curve'])assert.equal(validSketchData({version:1,strokes:[stroke]}),false);
 for(const strokes of [null,{},'points',[null]])assert.equal(validSketchData({version:1,strokes}),false);
});
test('sparse arrays, inherited containers and extra array properties are rejected',()=>{
 const examples=[];
 const sparse=drawing();delete sparse.strokes[0][1];examples.push(sparse);
 const missingCoordinate=drawing();delete missingCoordinate.strokes[0][1][0];examples.push(missingCoordinate);
 const extra=drawing();extra.strokes.extra='data';examples.push(extra);
 const symbol=drawing();symbol.strokes[Symbol('payload')]=true;examples.push(symbol);
 const inherited=drawing();Object.setPrototypeOf(inherited.strokes,{});examples.push(inherited);
 for(const data of examples){assert.equal(validSketchData(data),false);assert.throws(()=>encodeSketch(data));}
});
test('hostile getters are rejected without invocation',()=>{
 let called=false;
 const top=drawing();Object.defineProperty(top,'strokes',{enumerable:true,get(){called=true;throw Error('getter');}});
 const stroke=drawing();Object.defineProperty(stroke.strokes,'0',{enumerable:true,get(){called=true;throw Error('getter');}});
 const point=drawing();Object.defineProperty(point.strokes[0][0],'0',{enumerable:true,get(){called=true;throw Error('getter');}});
 for(const data of [top,stroke,point]){assert.equal(validSketchData(data),false);assert.throws(()=>encodeSketch(data));assert.equal(called,false);}
});
test('toJSON and prototype payloads never become executable or trusted metadata',()=>{
 let called=false;const data={...drawing(),toJSON(){called=true;return drawing();}};
 assert.throws(()=>encodeSketch(data));assert.equal(called,false);
 assert.equal(validSketch('{"version":1,"strokes":[],"__proto__":{"correct":true}}'),false);
 assert.equal({}.correct,undefined);
});
test('stroke and total-point limits are enforced independently',()=>{
 const maximumStrokes={version:1,strokes:Array.from({length:SKETCH_LIMITS.strokes},()=>[[.5,.5]])};assert.ok(validSketch(encodeSketch(maximumStrokes)));
 maximumStrokes.strokes.push([[.5,.5]]);assert.equal(validSketchData(maximumStrokes),false);
 const maximumPoints={version:1,strokes:[Array.from({length:SKETCH_LIMITS.points},(_,i)=>[i/(SKETCH_LIMITS.points-1),.5])]};assert.equal(validSketchData(maximumPoints),true);
 maximumPoints.strokes.push([[.5,.5]]);assert.equal(validSketchData(maximumPoints),false);
 const distributed={version:1,strokes:[Array(251).fill([.1,.2]),Array(250).fill([.3,.4])]};assert.equal(validSketchData(distributed),false);
});
test('saved character limit applies before parsing and again during serialization',()=>{
 assert.equal(validSketch(' '.repeat(SKETCH_LIMITS.characters+1)),false);
 const compact={version:1,strokes:[Array.from({length:500},()=>[.1234,.5678])]};assert.ok(encodeSketch(compact).length<=SKETCH_LIMITS.characters);
 const hugePrecision={version:1,strokes:[Array.from({length:500},()=>[.12345678901234567,.9876543210987654])]};assert.throws(()=>encodeSketch(hugePrecision));
});
test('deep, oversized or cyclic objects fail without recursion through arbitrary input',()=>{
 assert.equal(validSketch('['.repeat(2000)+'0'+']'.repeat(2000)),false);
 const cycle=drawing();cycle.strokes[0][0]=cycle;assert.equal(validSketchData(cycle),false);assert.throws(()=>encodeSketch(cycle));
 const oversized={version:1,strokes:[Array(100000).fill([0,0])]};assert.equal(validSketchData(oversized),false);
});
test('duplicate accepted points are preserved rather than rewritten on restore',()=>{
 const data={version:1,strokes:[[[0,0],[0,0],[.3,.6],[.3,.6]]]};assert.deepEqual(decodeSketch(encodeSketch(data)),data);
});
