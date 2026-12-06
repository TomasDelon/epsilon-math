import test from 'node:test';
import assert from 'node:assert/strict';
import {courseResponseExpectation,partResponseExpectation,renderResponseExpectation} from '../src/renderer/response-expectations.js';
import {COURSE_ITEMS} from '../src/renderer/course-items.js';
import {LESSON_ITEMS} from '../src/renderer/adaptive-lesson-model.js';
import {PROBLEM} from '../src/renderer/multipart-problem.js';
import {REASONING_PROBLEM} from '../src/renderer/reasoning-problem.js';
import {COMPOUND_PROBLEMS} from '../src/renderer/compound-problem.js';
import {EXAM_PAPERS,EXAM_LEGACY_PAPERS} from '../src/renderer/exam-papers.js';

type CatalogItem={id:string;inputType?:string};
const courseItems=Object.values(COURSE_ITEMS) as CatalogItem[];

test('every existing course and adaptive item has an answer expectation without changing authored content',()=>{
  const all={...LESSON_ITEMS,...COURSE_ITEMS},before=JSON.stringify(all);
  assert.equal(Object.keys(COURSE_ITEMS).length,710);
  for(const item of Object.values(all) as CatalogItem[]){
    const value=courseResponseExpectation(item);
    assert.ok(value,item.id);
    assert.ok(value.title&&value.detail,item.id);
    assert.doesNotMatch(value.detail,/factor the|differentiate the|apply the|first calculate/i,item.id);
    assert.ok(renderResponseExpectation(value,{id:'expected-'+item.id}).includes('aria-label="Expected answer"'));
  }
  assert.equal(JSON.stringify(all),before);
});

test('manual expression checking does not create an obligation to show reasoning',()=>{
  const items=courseItems.filter(item=>item.inputType==='manual-expression');
  assert.ok(items.length>0);
  for(const item of items){
    const value=courseResponseExpectation(item);
    assert.equal(value?.kind,'expression',item.id);
    assert.match(value?.detail||'',/No written steps/);
    assert.equal(value?.review,'answer');
    assert.equal(value?.checkLabel,'Review answer');
  }
});

test('set instructions cover domain and inequality answers without calling every set an equation solution',()=>{
  for(const item of courseItems.filter(item=>item.inputType==='real-set')){
    const value=courseResponseExpectation(item);
    assert.equal(value?.kind,'set',item.id);
    assert.match(value?.detail||'',/every requested value or interval/);
    assert.doesNotMatch(value?.title||'',/solution/i);
  }
  assert.equal(courseResponseExpectation(COURSE_ITEMS['sp-quot-c1'])?.kind,'choice');
  assert.equal(courseResponseExpectation(COURSE_ITEMS['sp-quot-r1'])?.kind,'recall');
});

test('written calculations and explanatory questions communicate different writing demands',()=>{
  for(const id of ['s5-f-system-p1','s5-q-roots-irrational-p1']){
    const value=courseResponseExpectation(COURSE_ITEMS[id]);
    assert.equal(value?.kind,'calculation',id);
    assert.equal(value?.review,'answer');
  }
  for(const id of ['s5-s-bound-proof-p1','s5-o-econ-p1','s5-m-domain-p1']){
    const value=courseResponseExpectation(COURSE_ITEMS[id]);
    assert.equal(value?.kind,'justification',id);
    assert.match(value?.detail||'',/reasoning/);
    assert.equal(value?.review,'answer');
  }
});

test('whole and legacy questions retain their actual input requirements',()=>{
  const all=[PROBLEM,REASONING_PROBLEM,...COMPOUND_PROBLEMS,...EXAM_PAPERS,...EXAM_LEGACY_PAPERS];
  const before=JSON.stringify(all);
  for(const problem of all)for(const part of problem.parts){
    const value=partResponseExpectation(part);
    assert.ok(value,problem.id+'/'+part.id);
    if(part.kind==='reasoning'&&'task' in part&&part.task?.requiresReasoning)assert.equal(value.kind,'calculation');
  }
  assert.equal(partResponseExpectation(PROBLEM.parts[0])?.kind,'fields');
  const current=COMPOUND_PROBLEMS[0];
  assert.match(partResponseExpectation(current.parts[1])?.detail||'',/points and signs/);
  assert.match(partResponseExpectation(current.parts[2])?.detail||'',/points, function values and directions/);
  assert.match(partResponseExpectation(current.parts[3])?.detail||'',/quantities and select their units/);
  assert.equal(JSON.stringify(all),before);
});

test('final-expression tasks keep required working distinct from the final-result checker',()=>{
  const task=EXAM_PAPERS.at(-1)?.parts.find(part=>part.id==='tangent');
  assert.ok(task);
  const value=partResponseExpectation(task);
  assert.equal(value?.kind,'calculation');
  assert.equal(value?.review,'method');
  const duringExam=renderResponseExpectation(value,{exam:true});
  assert.match(duringExam,/after submitting the paper/);
  assert.match(duringExam,/Compare your method/);
  assert.doesNotMatch(duringExam,/method is correct|method is verified/i);
});

test('instructions are escaped, include no answer content and do not claim expectations for unknown formats',()=>{
  assert.equal(courseResponseExpectation({prompt:'A future task',inputType:'future'}),null);
  assert.equal(partResponseExpectation({kind:'future'}),null);
  assert.equal(partResponseExpectation({kind:'reasoning',task:{kind:'future'}}),null);
  assert.equal(renderResponseExpectation(null),'');
  const value=courseResponseExpectation({prompt:'Evaluate.',answer:'DO_NOT_DISCLOSE'});
  assert.doesNotMatch(renderResponseExpectation(value),/DO_NOT_DISCLOSE/);
  const html=renderResponseExpectation({...value!,kind:'justification',title:'<img onerror="bad">',detail:'A & B'},{id:'a" onfocus="bad'});
  assert.doesNotMatch(html,/<img|id="a" onfocus=/);
  assert.match(html,/&lt;img/);
  assert.match(html,/A &amp; B/);
});

test('manual comparison is announced with the correct exam timing',()=>{
  const value=courseResponseExpectation(COURSE_ITEMS['s5-d-prod-p2']);
  assert.match(renderResponseExpectation(value),/After submitting, compare/);
  assert.match(renderResponseExpectation(value,{exam:true}),/After submitting the paper, compare/);
  assert.equal(courseResponseExpectation(COURSE_ITEMS['s5-r-graph-sketch-p1'])?.kind,'sketch');
});
