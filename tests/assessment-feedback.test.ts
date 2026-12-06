import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-ignore Presentation module intentionally has no renderer or persistence dependency.
import {assessmentFeedback,feedbackAttributes,renderFeedbackLabel} from '../src/renderer/assessment-feedback.js';
// @ts-ignore Reuse the production checker rather than constructing partial-credit assertions.
import {gradePart} from '../src/renderer/multipart-model.js';

test('partial feedback uses actually checked fields and leaves the mathematical grade unchanged',()=>{
  const part={kind:'expressions',fields:[{id:'a',label:'First value',type:'math',numeric:true},{id:'b',label:'Second value',type:'math',numeric:true}],solution:{expected:{a:'2',b:'3'}}};
  const raw={a:'1+1',b:'5'},original=structuredClone(raw);
  const checked=gradePart(part,raw);
  assert.equal(checked.valid,true);assert.equal(checked.correct,false);
  const feedback=assessmentFeedback({status:'incorrect',fields:checked.fields});
  assert.equal(feedback.tone,'partial');assert.equal(feedback.label,'Partly correct');
  assert.equal(checked.correct,false);assert.deepEqual(raw,original);
  assert.equal(assessmentFeedback({status:'incorrect',fields:{a:false,b:false}}).tone,'incorrect');
});

test('unsupported, manual and missing reasoning never become correctness or partial credit',()=>{
  for(const status of ['review','manual','unverified','unknown']){
    const feedback=assessmentFeedback({status,fields:{a:true,b:false},assisted:true});
    assert.equal(feedback.tone,'review');assert.equal(feedback.label,'Review your answer');
  }
  assert.equal(assessmentFeedback({status:'incorrect',fields:{a:'true',b:false}}).tone,'incorrect');
  assert.equal(assessmentFeedback({status:'review',fields:{a:true}}).tone,'review');
  assert.equal(assessmentFeedback({status:'revealed'}).tone,'review');
});

test('assistance remains distinguishable from independently correct and every state has text and an icon',()=>{
  assert.equal(assessmentFeedback({status:'correct'}).tone,'correct');
  assert.equal(assessmentFeedback({status:'correct',assisted:true}).tone,'assisted');
  for(const status of ['correct','incorrect','review','unanswered','revealed','skipped']){
    const feedback=assessmentFeedback({status});
    const html=renderFeedbackLabel(feedback);
    assert.ok(html.includes('aria-hidden="true"'));
    assert.ok(html.includes(feedback.label));
    assert.ok(feedbackAttributes(feedback).includes('data-feedback="'));
  }
  assert.equal(feedbackAttributes({tone:'correct" onclick="bad()'}),' data-feedback="review"');
  assert.ok(renderFeedbackLabel(assessmentFeedback({status:'review'}),'<script>').includes('&lt;script&gt;'));
});
