import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateKeyPairSync,privateDecrypt,createDecipheriv,constants} from 'node:crypto';
import {ProgressStore} from '../src/main/storage.ts';
import {migrateWebProgress} from '../src/main/web-migration.ts';
import {encryptFeedback} from '../src/main/activity-log.ts';
import {createPracticeClock} from '../src/renderer/practice-activity.js';
const empty=()=>({version:1,records:{},attempts:0,independent:0,xp:0,wins:0,days:[],earned:{},settings:{theme:'dark'}});
const web=()=>({version:1,records:{'legacy-id':{stage:2,due:123456,attempts:3,correct:2,last:'correct',lastAt:1000,everCorrect:true}},attempts:3,independent:2,xp:22,wins:2,reviews:1,recoveries:0,answerStreak:2,bestAnswerStreak:2,days:['2026-12-01'],earned:{test:1000},followUps:[],daily:{date:'2026-12-01',wins:2},settings:{theme:'light'}});
function fixture(t:any){const path=mkdtempSync(join(tmpdir(),'epsilon-product-'));let store=new ProgressStore(path,true);t.after(()=>{store.close();rmSync(path,{recursive:true,force:true});});return {path,store};}
test('web import preserves desktop-only fields, uses exact counters and rejects overlap',t=>{
 const {store}=fixture(t),before={...empty(),previewCourse:{selection:'sciences-po'},futureField:'preserved'};
 store.save(before,0);
 const result=migrateWebProgress(store.load().state,web());assert.equal(result.alreadyImported,false);
 assert.deepEqual(result.state.records,web().records);assert.equal(result.state.xp,22);assert.equal(result.state.wins,2);
 assert.deepEqual(result.state.previewCourse,before.previewCourse);assert.equal(result.state.futureField,'preserved');
 assert.deepEqual(result.state.settings,{theme:'dark'});store.replace(result.state,1);
 assert.ok(readdirSync(store.backupDirectory).some(f=>f.startsWith('before-replace')));
 assert.equal(migrateWebProgress(store.load().state,web()).alreadyImported,true);
 const other=web();other.xp=23;assert.throws(()=>migrateWebProgress(store.load().state,other),/already exists/);
 assert.throws(()=>migrateWebProgress(null,{...web(),attempts:99}),/totals/);
 assert.throws(()=>migrateWebProgress(null,{...web(),previewExam:{}}),/desktop backup/);
 assert.equal(store.history().total,0);assert.equal(store.historyExport().algebraAggregate.attempts,3);
});
test('journal commits history and timing atomically, is idempotent and keeps unknown historical time null',t=>{
 const {store,path}=fixture(t);
 const old={...empty(),previewAdaptive:{observations:[{itemId:'old',at:10,outcome:'correct',grading:'automatic',maxSupport:1,raw:'2'}]}};
 store.save(old,0);assert.equal(store.history().items[0].durationMs,null);
 const next={...old,previewAdaptive:{observations:[...old.previewAdaptive.observations,{itemId:'new',at:20,outcome:'wrong',grading:'automatic',maxSupport:0,raw:'3'}]}};
 store.saveTiming([{key:'adaptive:new',segment:'seg1',ms:2000}]);
 store.saveTiming([{key:'adaptive:new',segment:'seg1',ms:1500}]);
 assert.throws(()=>store.save(next,0,{timings:[{key:'adaptive:new',segment:'seg2',ms:1000}]}));
 store.save(next,1,{timings:[{key:'adaptive:new',segment:'seg2',ms:1000}],version:'test'});
 assert.equal(store.history().total,2);assert.equal(store.history().items[0].durationMs,3000);assert.equal(store.history().items[0].raw,'3');
 store.save(next,2);assert.equal(store.history().total,2);
 const algebra={...next,attempts:1,records:{x:{attempts:1,correct:0,last:'wrong',lastAt:30}}};
 store.save(algebra,3,{algebra:{questionId:'x',raw:'x+1'},timings:[{key:'algebra:x:1',segment:'s',ms:123}]});
 assert.equal(store.history().items[0].durationMs,123);assert.equal(store.history().items[0].raw,'x+1');
 store.saveTiming([{key:'algebra:x:1',segment:'s',ms:999}]); // late checkpoint must not contaminate the next attempt
 store.save({...empty()},4,{kind:'reset'});
 const fresh={...empty(),attempts:1,records:{x:{attempts:1,correct:1,last:'correct',lastAt:40}}};
 store.save(fresh,5,{algebra:{questionId:'x',raw:'x'},timings:[{key:'algebra:x:1',segment:'s2',ms:321}]});
 assert.equal(store.history().items[0].durationMs,321);
 const other=new ProgressStore(path,true);try{assert.equal(other.history().total,4);assert.equal(other.history().items[0].outcome,'correct');}finally{other.close();}
});
test('paper history retains separate attempts and updates explicit manual review without duplicating',t=>{
 const {store}=fixture(t);
 const result={partId:'q1',raw:{answer:'my words'},status:'manual',assessment:null,fields:{}};
 const paper={paperId:'paper',startedAt:100,mode:'practice',checkedAt:[200],support:[2],results:[result],selfReviews:{}};
 const state={...empty(),previewTopicPractice:{records:{paper}}};
 store.save(state,0,{timings:[{key:'topic:paper:100:q1',segment:'s',ms:4500}]});
 assert.equal(store.history().items[0].durationMs,4500);
 store.save({...state,previewTopicPractice:{records:{paper:{...paper,selfReviews:{q1:'matches'}}}}},1);
 assert.equal(store.history().total,1);assert.equal(store.history().items[0].assessment.selfReview,'matches');
 assert.equal(store.history().items[0].grading,'manual');
});
test('local feedback does not alter progress; encrypted export decrypts only with its matching key and detects tampering',t=>{
 const {store}=fixture(t);store.save(empty(),0);const before=store.load();
 const report=store.addFeedback({id:'local-report-id',questionId:'q1',paperId:'paper',comment:'Synthetic private comment'},'test');
 assert.deepEqual(store.addFeedback({id:'local-report-id',questionId:'q1',paperId:'paper',comment:'Synthetic private comment'},'test'),report);
 assert.deepEqual(store.load(),before);assert.equal(store.feedback().length,1);
 assert.throws(()=>store.addFeedback({questionId:'q1',paperId:null,comment:'  '},'test'));
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const payload=encryptFeedback(store.feedback(),publicKey.export({type:'spki',format:'pem'}).toString(),'fixture');
 assert.ok(!JSON.stringify(payload).includes('Synthetic private comment'));
 const key=privateDecrypt({key:privateKey,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},Buffer.from(payload.wrappedKey,'base64'));
 const decrypt=(tag:string)=>{const d=createDecipheriv('aes-256-gcm',key,Buffer.from(payload.nonce,'base64'));d.setAAD(Buffer.from('epsilon-math-feedback-v1:fixture'));d.setAuthTag(Buffer.from(tag,'base64'));return JSON.parse(Buffer.concat([d.update(Buffer.from(payload.ciphertext,'base64')),d.final()]).toString());};
 assert.deepEqual(decrypt(payload.tag).reports,[report]);assert.throws(()=>decrypt(Buffer.alloc(16).toString('base64')));
 assert.equal(store.removeFeedback(report.id),true);assert.equal(store.feedback().length,0);
 assert.deepEqual(store.load(),before);
});
test('foreground clock pauses in background and accumulates separate resumable segments',()=>{
 let tick=0,active=true,id=0;
 const c=createPracticeClock({eligible:()=>active,now:()=>tick,uuid:()=>String(++id)});
 c.select('a');tick=1000;c.sample();active=false;c.sample();tick=3000;c.sample();
 active=true;c.sample();tick=4000;c.select('b');tick=5000;
 const rows=c.snapshot();assert.deepEqual(rows,[{key:'a',segment:'1',ms:2000},{key:'b',segment:'2',ms:1000}]);
 c.acknowledge(rows);assert.deepEqual(c.snapshot(),[rows[1]]);tick=16000;c.sample();assert.equal(c.snapshot()[0].ms,1000);
});
