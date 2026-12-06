import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {COURSE_ITEMS} from '../src/renderer/course-items.js';
import {parseRealSet} from '../src/renderer/real-set.js';
const directory=new URL('../src/renderer/assets/figures/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('set-manifest.json',directory),'utf8'));
test('every real-set correction has two safe deterministic authored variants with exact endpoint semantics',()=>{
 const items=(Object.values(COURSE_ITEMS) as {id:string,inputType?:string,answer:string}[]).filter(q=>q.inputType==='real-set');
 assert.equal(manifest.figures.length,items.length*2);
 for(const q of items)for(const theme of ['light','dark']){
  const name='set-'+q.id+'-correction-'+theme+'.svg',record=manifest.figures.find((f:{filename:string})=>f.filename===name);
  assert.ok(record,name);assert.equal(record.state,'correction');assert.equal(record.height,112);
  const svg=readFileSync(new URL(name,directory),'utf8');
  assert.equal(createHash('sha256').update(svg).digest('hex'),record.sha256);
  assert.doesNotMatch(svg,/<(?:script|foreignObject|iframe|image)\b|\son\w+=|(?:href|src)=["'](?!#)/i);
  assert.doesNotMatch(svg,/\s(?:x|y|x1|x2|y1|y2|cx|cy|r|width|height)="(?:NaN|[+-]?Infinity)"/i);
  const parts=parseRealSet(q.answer),marks=new Map();
  for(const p of parts)for(const [e,closed] of [[p.lo,p.lc],[p.hi,p.rc]])if(!e.inf){const key=e.n+'/'+e.d;marks.set(key,closed||!!marks.get(key));}
  assert.equal([...svg.matchAll(/data-role="(?:open|closed)-endpoint"/g)].length,marks.size,name);
  for(const [value,closed] of marks){
    const tag=[...svg.matchAll(/<circle\b[^>]*>/g)].map(m=>m[0]).find(s=>s.includes('data-value="'+value+'"'));
    assert.ok(tag&&tag.includes('data-role="'+(closed?'closed':'open')+'-endpoint"'),name+' '+value);
  }
  assert.equal([...svg.matchAll(/data-role="included-ray"/g)].length,2*parts.reduce((n,p)=>n+Number(!!p.lo.inf)+Number(!!p.hi.inf),0));
 }
});
