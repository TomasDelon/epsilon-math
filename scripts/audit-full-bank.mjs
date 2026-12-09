// Synthetic maximum-scope acceptance fixture. Never opens a learner profile.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {ProgressStore,MAX_SNAPSHOT_BYTES} from '../src/main/storage.ts';
import {SCIENCES_PO_TOPIC_PAPERS,SCIENCES_PO_EXAM_PAPERS} from '../src/renderer/sciences-po-papers.js';
import * as E from '../src/renderer/exam-model.js';
import * as T from '../src/renderer/topic-practice.js';
import {emptyAnswer} from '../src/renderer/multipart-model.js';
const directory=mkdtempSync(join(tmpdir(),'epsilon-full-bank-audit-'));
let store;
function response(part){
 if(part.kind==='written')return {answer:'Synthetic reasoning for the storage audit. '.repeat(24)};
 if(part.kind==='reasoning')return {kind:'reasoning',rows:[{kind:'math',value:part.task.answer}]};
 if(part.kind==='dynamic-sign-table'){const s=part.tableSpec;return {kind:'sign',points:s.points,pointSigns:s.pointSigns,intervalSigns:s.intervalSigns};}
 if(part.kind==='dynamic-variation-table'){const s=part.tableSpec;return {kind:'variation',points:s.points,values:s.values,directions:s.directions};}
 if(part.kind==='optimum')return part.quantitySpec;
 return emptyAnswer(part);
}
try{
 let clock=1000000,t=T.newTopicPractice();
 const start=performance.now();
 for(const paper of SCIENCES_PO_TOPIC_PAPERS){
  let record=E.newExam(paper.id,{now:clock++});
  for(let i=0;i<paper.parts.length;i++){
   record=E.enterPracticeQuestion(record,i,2);
   record=E.checkPracticeQuestion(record,response(paper.parts[i]),{now:clock++,reviewUnverified:true});
   if(['manual','unverified'].includes(record.results[i].status))record=E.setExamSelfReview(record,i,'needs-practice');
  }
  t=T.saveTopicRecord(t,record);
 }
 assert.equal(T.topicPracticeSummary(t).checked,66);
 assert.equal(T.topicPracticeSummary(t).covered,33);
 assert.equal(T.recommendedQuestion(t),null);
 const p=SCIENCES_PO_EXAM_PAPERS[0];
 let e=E.newExam(p.id,{now:clock++});
 // The existing archive limit is eight previous papers, not unlimited.
 for(let trial=0;trial<9;trial++){
  for(let i=0;i<p.parts.length;i++)e=E.saveExamDraft(e,i,response(p.parts[i]));
  e=E.submitExam(e,{now:clock++});
  if(trial<8)e=E.startAnotherExam(e,p.id,{now:clock++});
 }
 assert.equal(e.history.length,8);
 assert.throws(()=>E.startAnotherExam(e,p.id),/history is full/);
 const state={version:1,records:{},previewTopicPractice:t,previewExam:e};
 const bytes=Buffer.byteLength(JSON.stringify(state),'utf8');assert.ok(bytes<MAX_SNAPSHOT_BYTES);
 store=new ProgressStore(directory,true);
 const saveStart=performance.now();store.save(state,0);const saveMs=performance.now()-saveStart;
 const total=66+9*33;assert.equal(store.history().total,total);
 const ids=[];
 for(let offset=0;offset<total;offset+=50)ids.push(...store.history(offset,50).items.map(x=>x.id));
 assert.equal(ids.length,total);assert.equal(new Set(ids).size,total);
 assert.equal(store.historyExport().attempts.length,total);
 store.backup();store.close();store=new ProgressStore(directory,true);
 assert.deepEqual(store.load().state,state);assert.equal(store.history().total,total);
 console.log(JSON.stringify({ok:true,questionTypes:33,topicAttempts:66,mixedPapers:9,historyEntries:total,snapshotBytes:bytes,snapshotLimit:MAX_SNAPSHOT_BYTES,saveMs:Math.round(saveMs),totalMs:Math.round(performance.now()-start),note:'Synthetic moderate-length answers; not a maximum-length, multi-year or low-end-device benchmark.'},null,2));
}finally{store?.close();rmSync(directory,{recursive:true,force:true});}
