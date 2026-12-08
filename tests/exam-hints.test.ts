import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {SCIENCES_PO_FORMS} from '../src/renderer/sciences-po-papers.js';
import {COMPACT_EXAM_HINTS,renderExamHints} from '../src/renderer/exam-hints.js';

test('compact hints cover each of 33 source units, retain the two levels and render without a math parser error',()=>{
 const context:any={window:{}};
 vm.runInNewContext(readFileSync(new URL('../src/renderer/vendor/katex-0.16.27.js',import.meta.url),'utf8'),context);
 (globalThis as any).window=context.window;
 const questions=Object.values(SCIENCES_PO_FORMS).flatMap(papers=>papers.flatMap(p=>p.parts));
 assert.equal(questions.length,99);
 assert.equal(Object.keys(COMPACT_EXAM_HINTS).length,33);
 for(const p of questions){
   const hints=(COMPACT_EXAM_HINTS as Record<string,any>)[p.sourceUnit];
   assert.ok(hints&&hints.length===2,p.id);
   assert.equal(renderExamHints(p,0),'');
   const one=renderExamHints(p,1),two=renderExamHints(p,2);
   assert.ok(one.includes('aria-label="Support for this question"'));
   assert.ok(two.length>one.length,p.id);
   assert.equal((one.match(/class="hint-math"|<p>/g)||[]).length,1,p.id);
   assert.equal((two.match(/class="hint-math"|<p>/g)||[]).length,2,p.id);
 }
});
