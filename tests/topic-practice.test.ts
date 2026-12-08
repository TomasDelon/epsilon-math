import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as E from '../src/renderer/exam-model.js';
import * as T from '../src/renderer/topic-practice.js';
import {gradePart} from '../src/renderer/multipart-model.js';
import {newCourse,validCourse} from '../src/renderer/course-model.js';
import {COURSE_ITEMS} from '../src/renderer/course-items.js';
import {SCIENCES_PO_TOPIC_PAPERS,SCIENCES_PO_EXAM_PAPERS} from '../src/renderer/sciences-po-papers.js';
const copy=(value:any)=>JSON.parse(JSON.stringify(value));
const math=(...values:string[])=>({kind:'reasoning',rows:values.map(value=>({kind:'math',value}))});
const fresh=(topic='sequences',form='a')=>E.newExam('sp-'+topic+'-'+form+'-v1',{now:1000});
const signAnswer={kind:'sign',points:['1','5','10'],pointSigns:['-','0','+'],intervalSigns:['-','+']};
const optimum={quantity:'500',quantityUnit:'items',cost:'18',costUnit:'eur-per-item'};

test('all twelve topic records start without assessments and retain drafts across navigation',()=>{
  assert.equal(SCIENCES_PO_TOPIC_PAPERS.length,12);
  for(const paper of SCIENCES_PO_TOPIC_PAPERS){
    let s=E.newExam(paper.id,{now:1000,timerMinutes:30});
    assert.equal(s.version,2);assert.equal(s.mode,'practice');assert.equal(s.timerMinutes,null);
    assert.ok(s.results.every((r:any)=>r===null));assert.ok(s.checkedAt!.every((t:any)=>t===null));
    assert.ok(s.support!.every((v:any)=>v===null));assert.ok(E.validExam(copy(s)));
    s=E.enterPracticeQuestion(s,0,2);const before=copy(s);
    s=E.navigateExam(s,1);s=E.navigateExam(s,0);
    assert.deepEqual(s,before);assert.ok(E.answerIsEditable(s));
    assert.throws(()=>E.setExamSelfReview(s,0,'matches'));
    assert.throws(()=>E.submitExam(s));
  }
  let s=fresh();const raw={answer:'First line\nA provisional calculation.'};
  s=E.saveExamDraft(s,0,raw);s=E.navigateExam(s,2);s=E.navigateExam(s,0);
  assert.deepEqual(s.answers[0],raw);assert.ok(s.results.every((r:any)=>r===null));
  raw.answer='Mutated caller object';assert.notEqual(s.answers[0].answer,raw.answer);
});

test('checking locks exactly one original answer, including an incomplete or unsupported submission',()=>{
  let s=E.enterPracticeQuestion(fresh(),0,2);
  const raw={answer:'u is arithmetic because its successive difference is −2.'};
  s=E.checkPracticeQuestion(s,raw,{now:2000});
  assert.equal(s.phase,'answering');assert.equal(s.results[0].status,'manual');
  assert.deepEqual(s.results[0].raw,raw);assert.deepEqual(s.answers[0],raw);
  assert.equal(E.answerIsEditable(s,0),false);assert.equal(E.answerIsEditable(s,1),true);
  assert.throws(()=>E.saveExamDraft(s,0,{answer:'Replacement'}));
  assert.throws(()=>E.checkPracticeQuestion(s,raw,{now:3000}));
  s=E.saveExamDraft(s,1,{answer:'An unfinished recurrence.'});
  assert.equal(s.results[1],null);assert.ok(E.validExam(copy(s)));
  let tables=E.enterPracticeQuestion(fresh('function-study'),1,0);
  const unfinished={kind:'sign',points:['1','10'],pointSigns:['',''],intervalSigns:['-']};
  tables=E.saveExamDraft(tables,1,unfinished);const pending=copy(tables);
  assert.throws(()=>E.checkPracticeQuestion(tables,unfinished,{now:2000}),(error:any)=>error.code==='REVIEW_REQUIRED');
  assert.deepEqual(tables,pending);assert.equal(E.answerIsEditable(tables,1),true);
  tables=E.checkPracticeQuestion(tables,unfinished,{now:2000,reviewUnverified:true});
  assert.equal(tables.results[1].status,'unverified');assert.deepEqual(tables.results[1].raw,unfinished);
  assert.equal(E.answerIsEditable(tables,1),false);assert.ok(E.validExam(copy(tables)));
});

test('support cannot be lowered by navigation and completed evidence is not retroactively increased',()=>{
  let s=E.enterPracticeQuestion(fresh('function-study'),3,2);
  s=E.enterPracticeQuestion(E.navigateExam(s,1),1,0);
  s=E.enterPracticeQuestion(E.navigateExam(s,3),3,0);
  assert.equal(s.support[3],2);
  s=E.checkPracticeQuestion(s,optimum,{now:2000});
  assert.equal(s.results[3].status,'correct');assert.equal(s.support[3],2);
  let independent=E.enterPracticeQuestion(fresh('function-study'),1,0);
  independent=E.checkPracticeQuestion(independent,signAnswer,{now:2000});
  independent=E.enterPracticeQuestion(independent,1,2);
  assert.equal(independent.support[1],0,'Later help must not rewrite provenance of an already checked answer.');
  assert.equal(independent.results[1].status,'correct');assert.ok(E.validExam(copy(independent)));
});

test('supplied earlier results affect later editable answers, regardless of navigation order',()=>{
  const course:any=newCourse();
  const questions=Object.values(COURSE_ITEMS).filter((q:any)=>q.skill==='O.sign'&&q.activity==='solve'&&!q.delayed&&!q.inputType?.startsWith('manual')).slice(0,2);
  assert.equal(questions.length,2);
  course.history=questions.map((q:any,i)=>({itemId:q.id,skill:q.skill,activity:q.activity,delayed:!!q.delayed,placement:!!q.placement,fresh:true,grading:'automatic',outcome:'correct',maxSupport:2-i,at:100+i,raw:q.answer}));
  assert.ok(validCourse(course));
  let s=E.enterPracticeQuestion(fresh('function-study'),1,0);
  const draft={kind:'sign',points:['1','5','10'],pointSigns:['','0',''],intervalSigns:['','']};
  s=E.saveExamDraft(s,1,draft);s=E.enterPracticeQuestion(s,0,0);
  s=E.checkPracticeQuestion(s,math("C'(x)=1+25/x^2"),{now:2000,reviewUnverified:true});
  assert.notEqual(s.results[0].status,'correct');
  let collection=T.saveTopicRecord(T.newTopicPractice(),s);
  s=T.prepareTopicNavigation(collection,E.navigateExam(s,1),course);
  assert.equal(s.support[1],1);assert.deepEqual(s.answers[1],draft);
  s=E.checkPracticeQuestion(s,signAnswer,{now:3000});
  collection=T.saveTopicRecord(collection,s);
  assert.equal(T.topicPracticeSummary(collection).topics.find(t=>t.id==='function-study')!.independent,0);
  let reversed=E.enterPracticeQuestion(fresh('function-study'),1,0);
  reversed=E.checkPracticeQuestion(reversed,signAnswer,{now:2000});
  reversed=E.enterPracticeQuestion(reversed,0,0);
  reversed=E.checkPracticeQuestion(reversed,math("C'(x)=1+25/x^2"),{now:3000,reviewUnverified:true});
  const reverseCollection=T.saveTopicRecord(T.newTopicPractice(),reversed);
  reversed=T.prepareTopicNavigation(reverseCollection,E.navigateExam(reversed,1),course);
  assert.equal(reversed.support[1],0,'Already submitted independent work retains its original provenance.');
  let q=E.enterPracticeQuestion(fresh('quadratics'),1,0);
  q=E.checkPracticeQuestion(q,{answer:'My answer for the second quadratic.'},{now:2000});
  assert.equal(T.suppliedContextSupport(q,3),0,'The second quadratic does not supply the first quadratic inequality.');
  q=E.enterPracticeQuestion(q,0,0);q=E.checkPracticeQuestion(q,{answer:'My answer for the first quadratic.'},{now:3000});
  assert.equal(T.suppliedContextSupport(q,3),1);
});

test('held-out exam C has no topic hints or partial correction before final submission',()=>{
  let s=E.newExam(SCIENCES_PO_EXAM_PAPERS[0].id,{now:1000});
  assert.equal(s.version,1);assert.equal(E.isTopicPractice(s),false);assert.equal(Object.hasOwn(s,'support'),false);
  s=E.saveExamDraft(s,0,{answer:'A provisional answer.'});s=E.navigateExam(s,32);
  assert.deepEqual(s.results,[]);assert.deepEqual(s.selfReviews,{});assert.equal(s.submittedAt,null);
  assert.throws(()=>E.enterPracticeQuestion(s,0,2));
  assert.throws(()=>E.checkPracticeQuestion(s,{answer:'No premature correction.'}));
});

test('manual self-review never becomes independently checked evidence',()=>{
  let collection=T.newTopicPractice();
  for(const [form,now] of [['A',1000],['B',3000]] as const){
    collection=T.openTopicPractice(collection,'differentiation',{form,index:1,now});
    let s=T.activeTopicRecord(collection);
    assert.equal(s.support[1],2);
    s=E.checkPracticeQuestion(s,{answer:'My derivative and its domain are shown here.'},{now:now+1000});
    const old=copy(s.results[1]);s=E.setExamSelfReview(s,1,'matches');
    assert.deepEqual(s.results[1],old);assert.equal(s.results[1].status,'manual');
    collection=T.saveTopicRecord(collection,s);
  }
  const summary=T.topicPracticeSummary(collection);
  assert.equal(summary.independent,0);assert.equal(summary.reviewed,2);
  const part=SCIENCES_PO_TOPIC_PAPERS.find(p=>p.id==='sp-differentiation-a-v1')!.parts[1];
  assert.equal(T.supportForTopicQuestion(collection,part,undefined),1,'Repeated self-review may change help presentation only.');
  assert.ok(T.validTopicPractice(copy(collection)));
});

test('checked quantities retain independent versus assisted provenance in topic progress',()=>{
  let collection=T.newTopicPractice();
  let a=E.enterPracticeQuestion(fresh('function-study'),3,2);
  a=E.checkPracticeQuestion(a,optimum,{now:2000});collection=T.saveTopicRecord(collection,a);
  let b=E.enterPracticeQuestion(fresh('function-study','b'),3,0);
  b=E.checkPracticeQuestion(b,{quantity:'7',quantityUnit:'hundreds',cost:'2000',costUnit:'cent-per-item'},{now:3000});
  assert.equal(b.results[3].status,'correct');collection=T.saveTopicRecord(collection,b);
  const study=T.topicPracticeSummary(collection).topics.find(t=>t.id==='function-study')!;
  assert.equal(study.independent,1);assert.equal(study.assisted,1);assert.equal(study.reviewed,0);
});

test('all twelve A/B records coexist without overwriting answers or admitting the held-out paper',()=>{
  let collection=T.newTopicPractice();
  const snapshots=new Map<string,any>();
  for(const [i,paper] of SCIENCES_PO_TOPIC_PAPERS.entries()){
    collection=T.openTopicPractice(collection,paper.topicId,{form:paper.form,now:1000+i});
    let record=T.activeTopicRecord(collection);record=E.navigateExam(record,1);
    collection=T.saveTopicRecord(collection,record);snapshots.set(paper.id,copy(record));
  }
  assert.equal(Object.keys(collection.records).length,12);assert.ok(T.validTopicPractice(copy(collection)));
  for(const [id,snapshot] of snapshots)assert.deepEqual(collection.records[id],snapshot);
  const before=copy(collection);
  assert.throws(()=>T.openTopicPractice(collection,'sequences',{form:'C'}));
  assert.throws(()=>T.saveTopicRecord(collection,E.newExam(SCIENCES_PO_EXAM_PAPERS[0].id,{now:1000})));
  assert.deepEqual(collection,before);
  const resumed=T.openTopicPractice(collection,'sequences',{form:'A',now:9999});
  assert.equal(T.activeTopicRecord(resumed).index,1);
  assert.deepEqual(T.activeTopicRecord(resumed).answers,snapshots.get('sp-sequences-a-v1').answers);
});

test('a topic finishes only after all complete questions have been explicitly checked',()=>{
  let s=fresh();
  for(let i=0;i<4;i++){
    s=E.enterPracticeQuestion(s,i,2);
    assert.equal(s.results[i],null);
    s=E.checkPracticeQuestion(s,{answer:'A submitted calculation for question '+i},{now:2000+i});
    assert.equal(s.phase,i===3?'submitted':'answering');
  }
  assert.equal(s.submittedAt,2003);assert.ok(E.validExam(copy(s)));
  assert.equal(E.examSummary(s).manual,4);
  assert.throws(()=>E.startAnotherExam(s,'sp-sequences-b-v1'));
});

test('new final-expression report opt-in retains final correctness separately from reasoning',()=>{
  const part=SCIENCES_PO_TOPIC_PAPERS.find(p=>p.id==='sp-tangents-a-v1')!.parts[0];
  const raw=math('y=-x+1');
  const modern=gradePart(part,raw);
  assert.equal(modern.valid,false);assert.equal(modern.report.final,'correct');
  assert.equal(modern.report.reasoning,'unverified');assert.equal(modern.report.methodCertified,false);
  const legacy={...part};delete legacy.assessmentPolicy;
  const old=gradePart(legacy,raw);
  assert.equal(old.valid,false);assert.equal(old.report,undefined);
  let s=E.enterPracticeQuestion(fresh('tangents'),0,0);
  s=E.checkPracticeQuestion(s,raw,{now:2000,reviewUnverified:true});
  assert.equal(s.results[0].status,'unverified');assert.equal(s.results[0].assessment.final,'correct');
  assert.ok(E.validExam(copy(s)));
});

test('an unfinished reasoning check gives neutral guidance without leaking final correctness',()=>{
  const s=E.enterPracticeQuestion(fresh('function-study'),0,0);
  const raw=math("C'(x)=(x^2-25)/x^2");
  const before=copy(s);
  assert.throws(()=>E.checkPracticeQuestion(s,raw,{now:2000}),(error:any)=>{
    assert.equal(error.code,'REVIEW_REQUIRED');
    assert.equal(error.message,'This answer cannot be fully checked yet. Keep editing, or compare it with the correction.');
    assert.equal(Object.hasOwn(error,'report'),false);assert.equal(Object.hasOwn(error,'state'),false);
    return true;
  });
  assert.deepEqual(s,before);assert.equal(E.answerIsEditable(s),true);assert.equal(s.support[0],0);
});

test('version1 exam serialization and final-expression failure semantics replay exactly',()=>{
  // Captured from the actual d830e06-era remote model before preview14 replacement.
  let s=E.newExam('exam-foundations-a-v1',{now:1000});
  s=E.saveExamDraft(s,0,math('S_{18}=18(7+75)/2','=738'));
  s=E.saveExamDraft(s,1,math('-6x+15+2x+8','=-4x+23'));
  s=E.setExamSelfReview(E.submitExam(s,{now:2000}),0,'matches');
  assert.ok(E.validExam(copy(s)));assert.equal(s.version,1);
  assert.equal(createHash('sha256').update(JSON.stringify(s)).digest('hex'),'fda3d388383a879dd8c0a796ac4e97bfb822d63c464ba8d05eb9d291dba1df6b');
});

test('topic restores reject accessors and forged assessment data without executing getters',()=>{
  let touched=false;
  const accessor={activePaperId:null,records:{},get version(){touched=true;return 1;}};
  assert.equal(T.validTopicPractice(accessor),false);assert.equal(touched,false);
  const nested=fresh();Object.defineProperty(nested,'mode',{get(){touched=true;return 'practice';},enumerable:true});
  assert.equal(T.validTopicPractice({version:1,activePaperId:nested.paperId,records:{[nested.paperId]:nested}}),false);
  assert.equal(touched,false);
  const collection=T.saveTopicRecord(T.newTopicPractice(),E.checkPracticeQuestion(E.enterPracticeQuestion(fresh(),0,2),{answer:'My answer'},{now:2000}));
  for(const mutate of [
    (v:any)=>{v.records['sp-sequences-a-v1'].results[0].status='correct';},
    (v:any)=>{v.records['sp-sequences-a-v1'].answers[0].answer='Changed after check';},
    (v:any)=>{v.records['sp-sequences-a-v1'].checkedAt[0]=0;},
    (v:any)=>{v.records['sp-sequences-a-v1'].support[0]=null;},
    (v:any)=>{v.activePaperId='sp-exam-c-v1';},
  ]){const forged=copy(collection);mutate(forged);assert.equal(T.validTopicPractice(forged),false);}
  assert.ok(T.validTopicPractice(copy(collection)));
});

test('recommended practice resumes unfinished work, never reopens a checked slot and covers each question type before B',()=>{
 let c=T.newTopicPractice();
 assert.deepEqual(T.recommendedQuestion(c),{topicId:'sequences',form:'A',index:0});
 c=T.openTopicPractice(c,'sequences',{form:'A',index:0,now:1000});
 let a=T.activeTopicRecord(c);
 a=E.saveExamDraft(a,0,{answer:'My unfinished reasoning.'});
 c=T.saveTopicRecord(c,a);
 c=T.openTopicPractice(c,'quadratics',{form:'A',index:0,now:1001});
 assert.deepEqual(T.recommendedQuestion(c),{topicId:'sequences',form:'A',index:0});
 a=E.checkPracticeQuestion(a,{answer:'The difference and ratio are constant.'},{now:2000});
 a=E.setExamSelfReview(a,0,'needs-practice');c=T.saveTopicRecord(c,a);
 assert.deepEqual(T.recommendedQuestion(c),{topicId:'sequences',form:'A',index:1});
 assert.equal(T.topicPracticeSummary(c).covered,1);
});
test('a matched first pass does not make the second version compulsory',()=>{
 let c=T.newTopicPractice(),s=E.newExam('sp-sequences-a-v1',{now:1000});
 for(let i=0;i<4;i++){
  s=E.enterPracticeQuestion(s,i,2);
  s=E.checkPracticeQuestion(s,{answer:'My independently written answer.'},{now:2000+i});
  s=E.setExamSelfReview(s,i,'matches');
 }
 c=T.saveTopicRecord(c,s);
 assert.equal(T.topicPracticeSummary(c).topics[0].finished,true);
 assert.equal(T.topicPracticeSummary(c).topics[0].covered,4);
 assert.equal(T.topicPracticeSummary(c).independent,0);
 assert.equal(T.recommendedQuestion(c,'sequences'),null);
 assert.deepEqual(T.recommendedQuestion(c),{topicId:'quadratics',form:'A',index:0});
 s=E.setExamSelfReview(s,2,'not-sure');c=T.saveTopicRecord(c,s);
 assert.deepEqual(T.recommendedQuestion(c,'sequences'),{topicId:'sequences',form:'B',index:2});
 assert.deepEqual(T.recommendedQuestion(c),{topicId:'quadratics',form:'A',index:0});
});
test('recommendation stops after the bounded bank, and never opens held-out C',()=>{
 let c=T.newTopicPractice();
 for(const paper of SCIENCES_PO_TOPIC_PAPERS){
  let s=E.newExam(paper.id,{now:1000});
  for(let i=0;i<paper.parts.length;i++){
   s=E.enterPracticeQuestion(s,i,2);
   const p:any=paper.parts[i];
   // Exercise complete records with actual answer contracts. All outcomes
   // remain what their real validators report.
   const raw:any=p.kind==='written'?{answer:'My response.'}:p.kind==='reasoning'?math("f'(x)=0"):p.kind==='dynamic-sign-table'?{kind:'sign',points:p.tableSpec.points,pointSigns:p.tableSpec.pointSigns,intervalSigns:p.tableSpec.intervalSigns}:p.kind==='dynamic-variation-table'?{kind:'variation',points:p.tableSpec.points,values:p.tableSpec.values,directions:p.tableSpec.directions}:p.quantitySpec;
   s=E.checkPracticeQuestion(s,raw,{now:2000+i,reviewUnverified:true});
  }
  c=T.saveTopicRecord(c,s);
 }
 assert.equal(T.topicPracticeSummary(c).covered,33);
 assert.equal(T.topicPracticeSummary(c).checked,66);
 assert.equal(T.recommendedQuestion(c),null);
 assert.ok(T.validTopicPractice(copy(c)));
});

test('manual comparison is not an automatic weakness; explicit uncertainty counts only as presentation difficulty',async()=>{
 const {examFollowUpTargets}=await import('../src/renderer/practice-follow-up.js');
 let s=E.enterPracticeQuestion(fresh(),0,2);
 s=E.checkPracticeQuestion(s,{answer:'My reasoning.'},{now:2000});
 assert.deepEqual(examFollowUpTargets(s),[]);
 s=E.setExamSelfReview(s,0,'not-sure');
 assert.ok(examFollowUpTargets(s).length>0);
 let c=T.saveTopicRecord(T.newTopicPractice(),s);
 assert.equal(T.topicPracticeSummary(c).independent,0);
 assert.equal(T.recommendedQuestion(c,'sequences')?.index,1);
});

test('Continue resumes an explicitly selected blank question when no draft is pending',()=>{
 const c=T.openTopicPractice(T.newTopicPractice(),'tangents',{form:'B',index:2,now:1000});
 assert.deepEqual(T.recommendedQuestion(c),{topicId:'tangents',form:'B',index:2});
});
