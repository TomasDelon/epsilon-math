// Whole-paper practice through the main progress snapshot. No second scheduler,
// no supplied correction before final submission, and no fabricated method credit.
import {EXAM_PAPERS,EXAM_LEGACY_PAPERS} from './exam-papers.js';
import {emptyAnswer,validAnswer,gradePart} from './multipart-model.js';
export const EXAM_LIMITS=Object.freeze({history:8,bytes:600*1024,timerMinutes:240});
const keys=['version','paperId','contentVersion','phase','index','answers','startedAt','timerMinutes','submittedAt','results','selfReviews','history'];
const isTime=n=>Number.isSafeInteger(n)&&n>=0;
const own=(o,k)=>Object.hasOwn(o,k);
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const reviewChoices=['matches','needs-practice','not-sure'];
function jsonData(value){
 const seen=new Set();let entries=0;
 function visit(v,depth){
  if(++entries>80000||depth>48)return false;
  if(v===null||typeof v==='string'||typeof v==='boolean')return true;
  if(typeof v==='number')return Number.isFinite(v);
  if((!Array.isArray(v)&&!plain(v))||seen.has(v))return false;
  seen.add(v);const all=Reflect.ownKeys(v);
  if(Array.isArray(v)&&(Object.getPrototypeOf(v)!==Array.prototype||all.length!==v.length+1||all.some(k=>k!=='length'&&(typeof k!=='string'||!/^(0|[1-9]\d*)$/.test(k)||Number(k)>=v.length))))return false;
  for(const key of all){
   if(Array.isArray(v)&&key==='length')continue;
   if(typeof key!=='string'||['__proto__','prototype','constructor'].includes(key))return false;
   const d=Object.getOwnPropertyDescriptor(v,key);
   if(!d.enumerable||!own(d,'value')||!visit(d.value,depth+1))return false;
  }
  seen.delete(v);return true;
 }
 try{return plain(value)&&visit(value,0)&&new TextEncoder().encode(JSON.stringify(value)).length<=EXAM_LIMITS.bytes;}catch{return false;}
}
export const paperForExam=s=>[...EXAM_PAPERS,...EXAM_LEGACY_PAPERS].find(p=>p.id===s?.paperId&&p.contentVersion===s?.contentVersion)??null;
function knownPaper(id){const p=EXAM_PAPERS.find(p=>p.id===id);if(!p)throw Error('Unknown practice paper.');return p;}
function validTimer(minutes){return minutes===null||Number.isInteger(minutes)&&minutes>0&&minutes<=EXAM_LIMITS.timerMinutes;}
/** @param {string} [paperId] @param {{now?:number,timerMinutes?:number|null}} [options] */
export function newExam(paperId=EXAM_PAPERS[0].id,{now=Date.now(),timerMinutes=null}={}){
 const p=knownPaper(paperId);if(!isTime(now)||!validTimer(timerMinutes))throw Error('Invalid examination settings.');
 return {version:1,paperId:p.id,contentVersion:p.contentVersion,phase:'answering',index:0,answers:p.parts.map(emptyAnswer),startedAt:now,timerMinutes,submittedAt:null,results:[],selfReviews:{},history:[]};
}
function hasContent(raw){
 if(raw?.kind==='reasoning')return raw.rows.some(row=>row.value.trim());
 if(raw?.kind==='sign')return raw.points.slice(1,-1).some(v=>v.trim())||[...raw.pointSigns,...raw.intervalSigns].some(v=>v.trim());
 if(raw?.kind==='variation')return raw.points.slice(1,-1).some(v=>v.trim())||[...raw.values,...raw.directions].some(v=>v.trim());
 return Object.values(raw).some(v=>typeof v==='string'&&v.trim());
}
function assess(part,raw){
 const base={partId:part.id,raw:structuredClone(raw),fields:{},assessment:null,methodCertified:false};
 if(!hasContent(raw))return {...base,status:'unanswered',message:'No answer was submitted.'};
 const grade=gradePart(part,raw);
 if(grade.manual)return {...base,status:'manual',message:'Compare your written explanation with the correction and rubric. No automatic reasoning grade was assigned.'};
 if(!grade.valid)return {...base,status:'unverified',assessment:grade.report??null,message:grade.error||'This answer needs review. No automatic grade was assigned.'};
 return {...base,status:grade.correct?'correct':'incorrect',fields:grade.fields??{},assessment:grade.report??null,
  message:grade.report?.message||(grade.correct?'The requested final answer is correct.':'Compare your answer with the worked correction.')};
}
function recordValid(s,checkHistory=true){
 const p=paperForExam(s);
 if(!p||s.version!==1||!keys.every(k=>own(s,k))||Object.keys(s).length!==keys.length||!['answering','submitted'].includes(s.phase)||!Number.isInteger(s.index)||s.index<0||s.index>=p.parts.length||!isTime(s.startedAt)||!validTimer(s.timerMinutes))return false;
 if(!Array.isArray(s.answers)||s.answers.length!==p.parts.length||s.answers.some((raw,i)=>!validAnswer(p.parts[i],raw))||!Array.isArray(s.results)||!plain(s.selfReviews)||!Array.isArray(s.history)||s.history.length>EXAM_LIMITS.history)return false;
 if(!checkHistory&&s.history.length)return false;
 if(checkHistory&&s.history.some(old=>old.phase!=='submitted'||!recordValid(old,false)))return false;
 if(s.phase==='answering')return s.submittedAt===null&&s.results.length===0&&Object.keys(s.selfReviews).length===0;
 if(!isTime(s.submittedAt)||s.submittedAt<s.startedAt||s.results.length!==p.parts.length)return false;
 if(s.results.some((result,i)=>!same(result,assess(p.parts[i],s.answers[i]))))return false;
 return Object.entries(s.selfReviews).every(([id,choice])=>reviewChoices.includes(choice)&&s.results.some(r=>r.partId===id&&['manual','unverified'].includes(r.status)));
}
export function validExam(s){try{return jsonData(s)&&recordValid(s);}catch{return false;}}
function requireValid(s){if(!validExam(s))throw Error('This saved practice paper is not compatible. Its original data has been preserved.');}
function bounded(next){if(!validExam(next))throw Error('This paper cannot be saved within the supported history limit. Your previous saved answers have been preserved.');return next;}
export function saveExamDraft(s,index,raw){
 requireValid(s);const p=paperForExam(s);
 if(s.phase!=='answering')throw Error('A submitted paper cannot be edited. Start a new paper to practise again.');
 if(!Number.isInteger(index)||index<0||index>=p.parts.length||!validAnswer(p.parts[index],raw))throw Error('This answer uses an unsupported format.');
 return bounded({...s,answers:s.answers.map((old,i)=>i===index?structuredClone(raw):old)});
}
export function navigateExam(s,index){
 requireValid(s);if(!Number.isInteger(index)||index<0||index>=s.answers.length)throw Error('Unknown question.');
 return {...s,index};
}
export function examSubmissionPreview(s){
 requireValid(s);const unansweredIndices=s.answers.map((raw,i)=>hasContent(raw)?-1:i).filter(i=>i>=0);
 return {total:s.answers.length,answered:s.answers.length-unansweredIndices.length,unanswered:unansweredIndices.length,unansweredIndices};
}
export function submitExam(s,{now=Date.now()}={}){
 requireValid(s);if(s.phase==='submitted')return s;
 if(!isTime(now))throw Error('Invalid submission time.');
 const p=paperForExam(s);
 return bounded({...s,phase:'submitted',submittedAt:Math.max(now,s.startedAt),results:p.parts.map((part,i)=>assess(part,s.answers[i]))});
}
export function setExamSelfReview(s,index,choice){
 requireValid(s);if(s.phase!=='submitted'||!Number.isInteger(index)||index<0||index>=s.results.length||!reviewChoices.includes(choice))throw Error('Choose a supported review outcome after final submission.');
 const r=s.results[index];if(!['manual','unverified'].includes(r.status))throw Error('This result does not require manual review.');
 return {...s,selfReviews:{...s.selfReviews,[r.partId]:choice}};
}
/** @param {any} s @param {string} paperId @param {{now?:number,timerMinutes?:number|null}} [options] */
export function startAnotherExam(s,paperId,{now=Date.now(),timerMinutes=null}={}){
 requireValid(s);if(s.phase!=='submitted')throw Error('Submit the current paper before starting another. Its answers have been preserved.');
 if(s.history.length>=EXAM_LIMITS.history)throw Error('The saved paper history is full. Export your progress before starting another paper.');
 const next=newExam(paperId,{now,timerMinutes});
 return bounded({...next,history:[...s.history,structuredClone({...s,history:[]})]});
}
// Only the application can attest a successful native export. It supplies the
// exact record captured while writes were paused; mismatches preserve history.
/** @param {any} s @param {string} paperId @param {{exportedRecord?:any,now?:number,timerMinutes?:number|null}} [options] */
export function startAnotherExamAfterExport(s,paperId,{exportedRecord,now=Date.now(),timerMinutes=null}={}){
 requireValid(s);
 if(!validExam(exportedRecord)||!same(s,exportedRecord))throw Error('Export the current paper history successfully before starting a new archive. Your saved papers have been preserved.');
 return startAnotherExam({...s,history:[]},paperId,{now,timerMinutes});
}
export function examTiming(s,now=Date.now()){
 if(!paperForExam(s)||!isTime(now))throw Error('Invalid examination time.');
 const end=s.phase==='submitted'?s.submittedAt:now,elapsedMs=Math.max(0,end-s.startedAt);
 const remainingMs=s.timerMinutes===null?null:Math.max(0,s.timerMinutes*60000-elapsedMs);
 return {elapsedMs,remainingMs,expired:remainingMs===0};
}
export function examSummary(s){
 requireValid(s);if(s.phase!=='submitted')throw Error('Results are available after final submission.');
 const count=status=>s.results.filter(r=>r.status===status).length;
 const reviewable=s.results.filter(r=>['manual','unverified'].includes(r.status));
 return {total:s.results.length,correct:count('correct'),incorrect:count('incorrect'),unanswered:count('unanswered'),unverified:count('unverified'),manual:count('manual'),
  reviewed:reviewable.filter(r=>own(s.selfReviews,r.partId)).length,reviewPending:reviewable.filter(r=>!own(s.selfReviews,r.partId)).length,
  practicePartIds:s.results.filter(r=>r.status!=='correct'&&s.selfReviews[r.partId]!=='matches').map(r=>r.partId)};
}
