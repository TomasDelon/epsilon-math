import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSE_ITEMS} from '../src/renderer/course-items.js';
import {gradeRealSet} from '../src/renderer/real-set.js';
import {setEditorLatex,createMathEntry} from '../src/renderer/math-entry.js';
test('all authored real sets round-trip through the notation bridge',()=>{
 const sets=(Object.values(COURSE_ITEMS) as {id:string,inputType?:string,answer:string}[]).filter(q=>q.inputType==='real-set');
 assert.equal(sets.length,128);
 for(const q of sets)assert.deepEqual(gradeRealSet(setEditorLatex(q.answer),q.answer),{valid:true,correct:true},q.id);
});
test('MathLive LaTeX accepts exact sets, French intervals and fractions without relaxing endpoints',()=>{
 for(const [a,b] of [
  [String.raw`\left(-\infty,5\right)`,'(-inf,5)'],
  [String.raw`]-\infty;5[`,'(-inf,5)'],
  [String.raw`\left\{\frac{1}{2},3\right\}`,'{1/2,3}'],
  [String.raw`\mathbb{R}\setminus\{2,7\}`,'R\\{2,7}'],
  [String.raw`\left(-\infty,2\right)\cup\left(2,\infty\right)`,'R\\{2}'],
  [String.raw`\varnothing`,'empty'],
 ])assert.deepEqual(gradeRealSet(a,b),{valid:true,correct:true},a);
 assert.deepEqual(gradeRealSet(String.raw`(-\infty,5]`,'(-inf,5)'),{valid:true,correct:false});
 for(const a of [String.raw`\left(-\infty,\right)`,String.raw`\{\frac{1}{}\}`,String.raw`\sqrt{2}`,'(1,2)U',String.raw`\foo{2}`])assert.equal(gradeRealSet(a,'R').valid,false,a);
});
test('mounting an old answer does not rewrite it; edits return the exact new LaTeX',()=>{
 class Field extends EventTarget{value='';setValue(v:string){this.value=v;}getValue(){return this.value;}}
 const f=new Field();const raw='R\\{2,7}';const read=createMathEntry(f,raw,'real-set');
 assert.equal(read(),raw);assert.match(f.value,/mathbb/);
 f.value=String.raw`\{2\}`;f.dispatchEvent(new Event('input'));assert.equal(read(),f.value);
});
