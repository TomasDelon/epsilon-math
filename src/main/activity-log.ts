// Local journal, in the same SQLite database as progress. It does not award
// mastery or change assessment. Snapshot replay recovers known past outcomes.
import {createHash,randomUUID,randomBytes,createCipheriv,publicEncrypt,constants} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import type {ProgressSnapshot} from './storage.ts';
import {FEEDBACK_PUBLIC_KEY,FEEDBACK_KEY_ID} from './feedback-key.ts';
type Obj=Record<string,any>;
const obj=(v:unknown):Obj=>v&&typeof v==='object'&&!Array.isArray(v)?v as Obj:{};
const arr=(v:unknown):any[]=>Array.isArray(v)?v:[];
const time=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=8640000000000000;
const identifier=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9._:-]{1,250}$/.test(v);
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export type TimingEntry={key:string,segment:string,ms:number};
export function validTiming(value:unknown):TimingEntry[]{
 if(!Array.isArray(value)||value.length>256)throw Error('Invalid practice timing.');
 return value.map(v=>{
  if(!identifier(v?.key)||!identifier(v?.segment)||!time(v?.ms)||v.ms>24*60*60*1000)throw Error('Invalid practice timing.');
  return {key:v.key,segment:v.segment,ms:v.ms};
 });
}
export function activitySchema(db:DatabaseSync){
 db.exec("CREATE TABLE IF NOT EXISTS practice_timing (context TEXT NOT NULL, segment TEXT NOT NULL, ms INTEGER NOT NULL CHECK(ms>=0), PRIMARY KEY(context,segment)) STRICT; CREATE TABLE IF NOT EXISTS practice_timing_consumed (context TEXT NOT NULL, segment TEXT NOT NULL, PRIMARY KEY(context,segment)) STRICT; CREATE TABLE IF NOT EXISTS practice_history (id TEXT PRIMARY KEY, at INTEGER NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload))) STRICT; CREATE INDEX IF NOT EXISTS practice_history_at ON practice_history(at DESC); CREATE TABLE IF NOT EXISTS question_feedback (id TEXT PRIMARY KEY, at INTEGER NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload))) STRICT;");
}
export function saveTiming(db:DatabaseSync,entries:unknown){
 const list=validTiming(entries);
 const stmt=db.prepare('INSERT INTO practice_timing SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM practice_timing_consumed WHERE context=? AND segment=?) ON CONFLICT(context,segment) DO UPDATE SET ms=max(ms,excluded.ms)');
 for(const e of list)stmt.run(e.key,e.segment,e.ms,e.key,e.segment);
}
type Attempt={id:string,context:string,mode:string,questionId:string,paperId:string|null,at:number,outcome:string,grading:string,support:number|null,raw:unknown,assessment:unknown,durationMs:number|null,appVersion?:string};
function entry(mode:string,questionId:string,paperId:string|null,at:number,outcome:string,grading:string,support:unknown,raw:unknown,assessment:unknown,context:string,identity:unknown):Attempt|null{
 if(!identifier(questionId)||!identifier(context)||!time(at)||typeof outcome!=='string'||typeof grading!=='string')return null;
 return {id:digest([mode,questionId,paperId,identity]),context,mode,questionId,paperId,at,outcome,grading,support:typeof support==='number'&&[0,1,2,3].includes(support)?support:null,raw:raw??null,assessment:assessment??null,durationMs:null};
}
export function recordedAttempts(state:ProgressSnapshot|null):Attempt[]{
 const s=obj(state),out:Attempt[]=[];
 const add=(a:Attempt|null)=>{if(a)out.push(a);};
 for(const [mode,observations] of [['adaptive',arr(obj(s.previewAdaptive).observations)],['course',[...arr(obj(s.previewCourse).history),...arr(obj(obj(s.previewCourse).session).observations),...arr(obj(s.previewCourse).paused).flatMap(x=>arr(obj(x).observations))]]] as const){
  for(const a of observations){const o=obj(a);add(entry(mode,o.itemId,null,o.at,o.outcome,o.grading,o.maxSupport,o.raw,null,mode+':'+o.itemId,[o.itemId,o.at,o.outcome,o.raw]));}
 }
 for(const field of ['previewMultipart','previewReasoning','previewCompound']){
  const current=obj(s[field]),versions=[current,...arr(current.revisions).map(r=>obj(obj(r).snapshot))];
  for(const v of versions)for(const a of arr(v.results)){const o=obj(a);add(entry(field,o.partId,v.problem??null,o.at,o.outcome,o.grading,o.maxSupport,o.raw,o.assessment,field+':'+v.problem+':'+o.partId+':'+arr(v.revisions).length,[v.problem,o.partId,o.at,o.raw,o.outcome]));}
 }
 const papers=[...Object.values(obj(obj(s.previewTopicPractice).records)),obj(s.previewExam),...arr(obj(s.previewExam).history)];
 for(const p of papers){const v=obj(p);if(!identifier(v.paperId)||!time(v.startedAt))continue;
  const mode=v.mode==='practice'?'topic':'exam';
  for(const [i,a] of arr(v.results).entries()){if(!a)continue;const o=obj(a);if(o.status==='unanswered')continue;const at=v.mode==='practice'?arr(v.checkedAt)[i]:v.submittedAt;
   const self=obj(v.selfReviews)[o.partId]??null;
   add(entry(mode,o.partId,v.paperId,at,o.status,['correct','incorrect'].includes(o.status)?'automatic':o.status==='manual'?'manual':'unverified',v.mode==='practice'?arr(v.support)[i]:0,o.raw,{report:o.assessment??null,fields:o.fields??{},selfReview:self},mode+':'+v.paperId+':'+v.startedAt+':'+o.partId,[v.paperId,v.startedAt,o.partId,at]));
  }
 }
 return [...new Map(out.map(a=>[a.id,a])).values()];
}
export function recordProgressActivity(db:DatabaseSync,before:ProgressSnapshot|null,after:ProgressSnapshot,meta:unknown){
 const details=obj(meta);
 if(details.timings!==undefined)saveTiming(db,details.timings);
 if(['reset','restore'].includes(details.kind)){db.exec('INSERT OR IGNORE INTO practice_timing_consumed SELECT context,segment FROM practice_timing; DELETE FROM practice_timing;');}
 if(details.kind==='web-migration'){db.exec("INSERT OR IGNORE INTO practice_timing_consumed SELECT context,segment FROM practice_timing WHERE context LIKE 'algebra:%'; DELETE FROM practice_timing WHERE context LIKE 'algebra:%';");}
 const old=new Map(recordedAttempts(before).map(a=>[a.id,a]));
 const rows=recordedAttempts(after);
 const oldRecords=obj(before?.records),nextRecords=obj(after.records);
 // Aggregate web/desktop records do not contain individual historical attempts.
 // Only an actual increment of one on a normal answer save yields a new event.
 if(details.algebra&&identifier(details.algebra.questionId)){
  const id=details.algebra.questionId,a=obj(nextRecords[id]),b=obj(oldRecords[id]);
  if(a.attempts===Number(b.attempts??0)+1&&time(a.lastAt)&&['correct','wrong','assisted'].includes(a.last)){
   const raw=typeof details.algebra.raw==='string'?details.algebra.raw.slice(0,1000):null;
   const item=entry('algebra',id,null,a.lastAt,a.last,a.last==='assisted'?'assisted':'automatic',a.last==='assisted'?1:0,raw,null,'algebra:'+id+':'+a.attempts,[id,a.attempts,a.lastAt]);
   if(item)rows.push(item);
  }
 }
 const insert=db.prepare('INSERT OR IGNORE INTO practice_history VALUES (?,?,?)');
 const lookup=db.prepare('SELECT payload FROM practice_history WHERE id=?');
 const update=db.prepare('UPDATE practice_history SET payload=? WHERE id=?');
 const duration=db.prepare('SELECT sum(ms) AS ms FROM practice_timing WHERE context=?');
 for(const a of rows){
  const existing=lookup.get(a.id);
  if(existing){const previous=JSON.parse(String(existing.payload));if(old.has(a.id)&&JSON.stringify(old.get(a.id)?.assessment)!==JSON.stringify(a.assessment)&&a.assessment&&typeof a.assessment==='object'&&Object.hasOwn(a.assessment,'selfReview')&&(a.assessment as Obj).selfReview&&JSON.stringify(previous.assessment)!==JSON.stringify(a.assessment))update.run(JSON.stringify({...previous,assessment:a.assessment}),a.id);continue;}
  // Existing observed records have unknown duration. Never invent historical timing.
  const measured=old.has(a.id)?null:duration.get(a.context)?.ms;
  a.durationMs=typeof measured==='number'&&measured>0?measured:null;
  if(!old.has(a.id)&&typeof details.version==='string')a.appVersion=details.version;
  insert.run(a.id,a.at,JSON.stringify(a));
  if(!old.has(a.id)){db.prepare('INSERT OR IGNORE INTO practice_timing_consumed SELECT context,segment FROM practice_timing WHERE context=?').run(a.context);db.prepare('DELETE FROM practice_timing WHERE context=?').run(a.context);}
 }
}
export function listHistory(db:DatabaseSync,offset=0,limit=50){
 if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>200)throw Error('Invalid history page.');
 return {total:Number(db.prepare('SELECT count(*) AS n FROM practice_history').get()?.n??0),items:db.prepare('SELECT payload FROM practice_history ORDER BY at DESC,id DESC LIMIT ? OFFSET ?').all(limit,offset).map(r=>JSON.parse(String(r.payload)))};
}
export function exportHistory(db:DatabaseSync,state:ProgressSnapshot|null=null){
 return {algebraAggregate:{attempts:state?.attempts??0,records:state?.records??{}},format:'epsilon-math-practice-history-v1',durationDefinition:'Measured foreground question time; null means unavailable. Not an official mark.',attempts:db.prepare('SELECT payload FROM practice_history ORDER BY at,id').all().map(r=>JSON.parse(String(r.payload)))};
}
export function addFeedback(db:DatabaseSync,raw:unknown,version:string){
 const v=obj(raw);
 if(!identifier(v.questionId)||typeof v.comment!=='string'||!v.comment.trim()||v.comment.length>4000)throw Error('Write a comment of up to 4000 characters.');
 if(v.paperId!==null&&!identifier(v.paperId))throw Error('Invalid question reference.');

 const id=identifier(v.id)?v.id:randomUUID(),at=Date.now();
 const existing=db.prepare('SELECT payload FROM question_feedback WHERE id=?').get(id);
 if(existing){const prior=JSON.parse(String(existing.payload));if(prior.questionId!==v.questionId||prior.paperId!==v.paperId||prior.comment!==v.comment.trim())throw Error('This report ID is already in use.');return prior;}
 if(Number(db.prepare('SELECT count(*) AS n FROM question_feedback').get()?.n)>=2000)throw Error('Local feedback storage is full. Export your comments and remove reports you no longer need.');
 const record={id,at,version,questionId:v.questionId,paperId:v.paperId,comment:v.comment.trim()};
 db.prepare('INSERT INTO question_feedback VALUES (?,?,?)').run(id,at,JSON.stringify(record));
 return record;
}
export function removeFeedback(db:DatabaseSync,id:unknown){if(!identifier(id))throw Error('Invalid report ID.');return db.prepare('DELETE FROM question_feedback WHERE id=?').run(id).changes===1;}
export function listFeedback(db:DatabaseSync){
 return db.prepare('SELECT payload FROM question_feedback ORDER BY at DESC,id DESC').all().map(r=>JSON.parse(String(r.payload)));
}
export function encryptFeedback(records:unknown[],publicKey=FEEDBACK_PUBLIC_KEY,keyId=FEEDBACK_KEY_ID){
 const key=randomBytes(32),nonce=randomBytes(12);
 try{
 const cipher=createCipheriv('aes-256-gcm',key,nonce);
 const aad=Buffer.from('epsilon-math-feedback-v1:'+keyId);
 cipher.setAAD(aad);
 const data=Buffer.concat([cipher.update(JSON.stringify({format:'epsilon-math-feedback-v1',reports:records}),'utf8'),cipher.final()]);
 const wrapped=publicEncrypt({key:publicKey,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},key);
 return {format:'epsilon-math-feedback-encrypted-v1',keyId,algorithm:'RSA-OAEP-SHA256+AES-256-GCM',wrappedKey:wrapped.toString('base64'),nonce:nonce.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:data.toString('base64')};
 }finally{key.fill(0);}
}
