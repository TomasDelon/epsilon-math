import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeWrittenAnswer,encodeWrittenAnswer,WRITTEN_ANSWER_PREFIX as prefix,WRITTEN_ANSWER_LIMITS as limits} from '../src/renderer/reasoning/written-answer-codec.mjs';
import * as C from '../src/renderer/course-model.js';
import * as E from '../src/renderer/exam-model.js';
import * as M from '../src/renderer/multipart-model.js';
import {COMPOUND_PROBLEM} from '../src/renderer/compound-problem.js';
import {independentEvidence} from '../src/renderer/adaptive-lesson-model.js';

const document=()=>({prose:'Because the denominator is positive,\nwe compare the numerator.  ',
 rows:[{kind:'math',value:"C'(x)=\\frac{3x^2-48}{x^2}"},{kind:'text',value:'\\text{Hence the sign follows.}'}]
});

test('plain written answers retain exact whitespace, Unicode, punctuation and empty values',()=>{
 for(const prose of ['', '  ', 'Let x∈ℝ.\n\nTherefore, x > 0.  ', '<script>not executable</script>', 'Quotes " and backslashes \\ remain.']){
  assert.equal(encodeWrittenAnswer({prose,rows:[]}),prose);
  assert.deepEqual(decodeWrittenAnswer(prose),{format:'text',text:prose});
 }
});

test('long prose is plain text rather than a synthetic MathLive paragraph',()=>{
 const prose=('A complete explanation with words and conditions.\n').repeat(24);
 assert.ok(prose.length>1000&&prose.length<4000);
 assert.equal(encodeWrittenAnswer({prose,rows:[]}),prose);
 assert.deepEqual(decodeWrittenAnswer(prose),{format:'text',text:prose});
});

test('mixed prose and calculations round-trip without normalizing any learner bytes',()=>{
 const answer=document(),before=structuredClone(answer),raw=encodeWrittenAnswer(answer);
 assert.ok(raw.startsWith(prefix));assert.ok(raw.length<=limits.length);
 assert.deepEqual(decodeWrittenAnswer(raw),{format:'document',...answer});
 assert.deepEqual(answer,before);
 const noncanonical=prefix+JSON.stringify({rows:answer.rows,prose:answer.prose,version:1},null,1);
 assert.deepEqual(decodeWrittenAnswer(noncanonical),{format:'document',...answer});
});

test('empty controls do not turn an empty answer into a submitted document',()=>{
 assert.equal(encodeWrittenAnswer({prose:'',rows:[{kind:'math',value:''}]}),'');
 assert.equal(encodeWrittenAnswer({prose:'',rows:[{kind:'text',value:'\\text{ }'}]}),'');
 assert.equal(encodeWrittenAnswer({prose:'An explanation.',rows:[{kind:'math',value:' '}]}),'An explanation.');
 const answer={prose:'',rows:[{kind:'math',value:'x=2'},{kind:'math',value:''}]};
 assert.deepEqual(decodeWrittenAnswer(encodeWrittenAnswer(answer)),{format:'document',...answer});
});

test('unknown, malformed and future documents are preserved as literal text',()=>{
 const raws=[
  prefix+'{broken',
  prefix+JSON.stringify({version:2,prose:'future answer',rows:[]}),
  prefix+JSON.stringify({version:1,prose:'unknown metadata',rows:[],extra:true}),
  prefix+JSON.stringify({version:1,prose:'',rows:[{kind:'image',value:'x'}]}),
  prefix+JSON.stringify({version:1,prose:'',rows:Array.from({length:25},()=>({kind:'math',value:''}))}),
  prefix+JSON.stringify({version:1,prose:'',rows:[{kind:'math',value:'x'.repeat(1001)}]}),
  prefix+' '.repeat(4001)
 ];
 for(const raw of raws)assert.deepEqual(decodeWrittenAnswer(raw),{format:'text',text:raw});
});

test('text that resembles a known saved document remains literal prose when newly encoded',()=>{
 const prose=encodeWrittenAnswer(document());
 const raw=encodeWrittenAnswer({prose,rows:[]});
 assert.notEqual(raw,prose);
 assert.deepEqual(decodeWrittenAnswer(raw),{format:'document',prose,rows:[]});
});

test('storage bounds reject oversize work without truncating or mutating it',()=>{
 assert.equal(encodeWrittenAnswer({prose:'a'.repeat(4000),rows:[]}).length,4000);
 const answer={prose:'a'.repeat(3990),rows:[{kind:'math',value:'x=2'}]},before=structuredClone(answer);
 assert.throws(()=>encodeWrittenAnswer(answer),/too long to save/);
 assert.deepEqual(answer,before);
 assert.throws(()=>encodeWrittenAnswer({prose:'a'.repeat(4001),rows:[]}),RangeError);
 assert.throws(()=>encodeWrittenAnswer({prose:'',rows:[{kind:'math',value:'x'.repeat(1001)}]}),RangeError);
 assert.throws(()=>encodeWrittenAnswer({prose:'',rows:Array.from({length:25},()=>({kind:'math',value:'x'}))}),RangeError);
});

test('mixed written course answers remain manually reviewed with unchanged provenance',()=>{
 const raw=encodeWrittenAnswer(document());
 let course=C.beginCourse(C.selectCourse(C.newCourse(),'sciences-po'),'skill','M.domain',null,1000);
 assert.ok(course);
 const result=C.submitCourse(course.session,raw,1100);
 assert.ok(result.valid&&'manual' in result&&result.manual&&'state' in result);
 assert.equal(result.state.phase,'selfcheck');assert.equal(result.state.draft,raw);
 course=C.saveCourseSession(course,C.finishCourseSelfCheck(result.state,true,1200));
 assert.ok(C.validCourse(structuredClone(course)));
 const observation=course.session.observations.at(-1);
 assert.equal(observation.raw,raw);assert.equal(observation.grading,'manual');
 assert.equal(observation.maxSupport,3);assert.equal(independentEvidence(observation),false);
});

test('compound and exam models preserve mixed written answers without awarding automatic correctness',()=>{
 const raw=encodeWrittenAnswer(document()),part=COMPOUND_PROBLEM.parts[4];
 assert.equal(M.validAnswer(part,{explanation:raw}),true);
 assert.deepEqual(M.gradePart(part,{explanation:raw}),{valid:true,manual:true});
 let exam=E.newExam('exam-functions-b-v1',{now:1000});
 exam=E.saveExamDraft(exam,4,{explanation:raw});
 assert.ok(E.validExam(structuredClone(exam)));
 const final=E.submitExam(exam,{now:2000});
 assert.equal(final.results[4].status,'manual');assert.equal(final.results[4].methodCertified,false);
 assert.equal(final.answers[4].explanation,raw);
 assert.deepEqual(final.results[4].raw,{explanation:raw});
});
