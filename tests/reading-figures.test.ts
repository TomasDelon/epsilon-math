// @ts-nocheck
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {readingModels} from '../authoring/figures/reading.mjs';
const dir=new URL('../src/renderer/assets/figures/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('reading-manifest.json',dir),'utf8'));
const attrs=tag=>Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
test('original graph-reading and sketch-reference models satisfy independently selected points and extrema',()=>{
 const probes={
  'reading-affine-a':[[0,-5],[2,-1]],'reading-quadratic-a':[[-2,-3],[-1,-2],[-3,-2]],
  'reading-affine-b':[[0,7],[2,1]],'reading-reciprocal-a':[[2,0.5],[4,0.25]],
  'reading-root-a':[[-4,0],[-3,1],[0,2]],'reading-log-a':[[1,0],[Math.E,1]],
  'reading-quadratic-b':[[3,8],[1,0],[5,0]],'reading-exponential-a':[[2,1],[3,Math.E]],
  'sketch-affine-a':[[0,-4],[2,2]],'sketch-root-a':[[-2,0],[2,2]],
  'sketch-log-a':[[2,0],[1+Math.E,1]],'sketch-quadratic-a':[[2,-5],[1,-4],[3,-4]]
 };
 assert.deepEqual(Object.keys(readingModels).sort(),Object.keys(probes).sort());
 for(const [id,pairs] of Object.entries(probes))for(const [x,y] of pairs)assert.ok(Math.abs(readingModels[id].evaluate(x)-y)<1e-10,id);
 for(let x=-2;x<=6;x+=0.125){assert.ok(readingModels['reading-quadratic-b'].evaluate(x)<=8);assert.ok(readingModels['sketch-quadratic-a'].evaluate(x)>=-5);}
 assert.equal(readingModels['reading-affine-b'].evaluate(2)-readingModels['reading-affine-b'].evaluate(0),-6);
});
test('all48 engine-produced graph assets match hashes and mathematical coordinate mapping without answer captions in questions',()=>{
 assert.equal(manifest.figures.length,48);
 const ids=new Set();
 for(const f of manifest.figures){
  const svg=readFileSync(new URL(f.filename,dir),'utf8'),m=readingModels[f.id];
  assert.equal(createHash('sha256').update(svg).digest('hex'),f.sha256,f.filename);
  assert.equal(Buffer.byteLength(svg),f.bytes);
  assert.match(svg,/viewBox="0 0 420 240"/);
  assert.doesNotMatch(svg,/<(?:script|foreignObject|image|iframe)\b|\son\w+=|(?:href|src)=["'](?!#)|url\(["']?(?!#)|NaN|Infinity|\/home\/|\/workspace\//i);
  for(const [,id] of svg.matchAll(/\bid="([^"]+)"/g)){assert.ok(!ids.has(id),id);ids.add(id);}
  if(f.state==='question')assert.doesNotMatch(svg,/data-tex="f\(x\)=/);
  else assert.match(svg,/data-tex="f\(x\)=/);
  const curve=svg.match(/<path\b[^>]*data-role="reading-curve"[^>]*>/)?.[0];assert.ok(curve,f.filename);
  const numbers=attrs(curve).d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
  const probe=m.probe;
  if(probe.x!==undefined){
   const px=48+(probe.x-m.viewport.x[0])*344/(m.viewport.x[1]-m.viewport.x[0]);
   const py=24+(m.viewport.y[1]-probe.value)*184/(m.viewport.y[1]-m.viewport.y[0]);
   let distance=Infinity;for(let i=0;i<numbers.length;i+=2)distance=Math.min(distance,Math.hypot(numbers[i]-px,numbers[i+1]-py));
   assert.ok(distance<4,f.filename+' misses independently checked reading point by '+distance);
  }
 }
});
