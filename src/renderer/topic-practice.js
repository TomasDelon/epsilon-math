// A bounded collection of existing exam answer records in the main snapshot.
// It adds no database, grading engine, rewards or independent scheduler.
import {SCIENCES_PO_TOPICS,SCIENCES_PO_TOPIC_PAPERS} from './sciences-po-papers.js';
import * as E from './exam-model.js';
import {courseObservations,courseSupport} from './course-model.js';
const MAX_BYTES=900*1024;
const paper=id=>SCIENCES_PO_TOPIC_PAPERS.find(p=>p.id===id);
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
/** @returns {{version:number,activePaperId:string|null,records:Record<string,any>}} */
export const newTopicPractice=()=>({version:1,activePaperId:null,records:{}});
export function validTopicPractice(value){
 try{
  if(!plain(value)||Object.keys(value).sort().join(',')!=='activePaperId,records,version')return false;
  if(Reflect.ownKeys(value).some(k=>typeof k!=='string'||!Object.getOwnPropertyDescriptor(value,k)?.enumerable||!Object.hasOwn(Object.getOwnPropertyDescriptor(value,k),'value')))return false;
  if(value.version!==1||!plain(value.records))return false;
  if(Reflect.ownKeys(value.records).length>SCIENCES_PO_TOPIC_PAPERS.length)return false;
  for(const key of Reflect.ownKeys(value.records)){
   const d=Object.getOwnPropertyDescriptor(value.records,key);
   if(typeof key!=='string'||!d.enumerable||!Object.hasOwn(d,'value')||!paper(key)||!E.validExam(d.value)||!E.isTopicPractice(d.value)||d.value.paperId!==key)return false;
  }
  return (value.activePaperId===null||typeof value.activePaperId==='string'&&Object.hasOwn(value.records,value.activePaperId))&&new TextEncoder().encode(JSON.stringify(value)).length<=MAX_BYTES;
 }catch{return false;}
}
function requireValid(value){if(!validTopicPractice(value))throw Error('This saved topic practice cannot be opened. Its original data has been preserved.');}
export function activeTopicRecord(value){return validTopicPractice(value)&&value.activePaperId?value.records[value.activePaperId]:null;}
export function saveTopicRecord(value,record){
 requireValid(value);
 if(!paper(record?.paperId)||!E.isTopicPractice(record)||!E.validExam(record))throw Error('Unsupported topic practice.');
 const next={...value,activePaperId:record.paperId,records:{...value.records,[record.paperId]:record}};
 if(!validTopicPractice(next))throw Error('Topic answers exceed the saved practice limit. Export your progress; your previous answers are preserved.');
 return next;
}
export function topicPaperChoice(value,topicId,form=null){
 const choices=SCIENCES_PO_TOPIC_PAPERS.filter(p=>p.topicId===topicId);
 if(!choices.length)throw Error('Unknown examination topic.');
 if(form){const found=choices.find(p=>p.form===form);if(!found)throw Error('Unknown practice version.');return found;}
 const records=validTopicPractice(value)?value.records:{};
 return choices.find(p=>records[p.id]?.phase==='answering')??choices.find(p=>!records[p.id])??choices[0];
}
export function supportForTopicQuestion(value,part,course,bridge=null){
 // Reuse the main application's per-skill policy. Self-review may reduce the
 // amount of explanation but never becomes verified independent evidence.
 const observations=courseObservations(course,bridge);
 if(validTopicPractice(value))for(const record of Object.values(value.records)){
  const source=E.paperForExam(record);
  record.results.forEach((result,index)=>{
   if(!result||source.parts[index].skill!==part.skill)return;
   const self=record.selfReviews[result.partId];
   if(result.status==='correct'||result.status==='incorrect')observations.push({skill:part.skill,activity:'solve',grading:'automatic',outcome:result.status==='correct'?'correct':'wrong',maxSupport:record.support[index],fresh:true,delayed:false,at:record.checkedAt[index]});
   else if(self==='matches'||self==='needs-practice'||self==='not-sure')observations.push({skill:part.skill,activity:'solve',grading:'manual',outcome:self==='matches'?'self-correct':'self-practice',maxSupport:record.support[index],fresh:true,delayed:false,at:record.checkedAt[index]});
  });
 }
 return courseSupport(part.skill,observations.sort((a,b)=>a.at-b.at));
}
/** @param {any} value @param {string} topicId @param {{form?:string|null,index?:number|null,course?:any,bridge?:any,now?:number}} [options] */
export function openTopicPractice(value,topicId,{form=null,index=null,course,bridge=null,now=Date.now()}={}){
 requireValid(value);
 const target=topicPaperChoice(value,topicId,form),record=value.records[target.id]??E.newExam(target.id,{now});
 const selected=index??record.index;
 if(!target.parts[selected])throw Error('Unknown topic question.');
 const support=Math.max(supportForTopicQuestion(value,target.parts[selected],course,bridge),suppliedContextSupport(record,selected));
 return saveTopicRecord(value,E.enterPracticeQuestion(record,selected,support));
}
export function prepareTopicNavigation(value,record,course,bridge=null){
 requireValid(value);
 const p=E.paperForExam(record),support=Math.max(supportForTopicQuestion(value,p.parts[record.index],course,bridge),suppliedContextSupport(record,record.index));
 return E.enterPracticeQuestion(record,record.index,support);
}
export function suppliedContextSupport(record,index){
 const p=E.paperForExam(record);
 const preceding=p?.topicId==='function-study'?Array.from({length:index},(_,i)=>i):p?.topicId==='quadratics'&&index===3?[0]:[];
 return preceding.some(i=>record.results[i]&&(record.results[i].status!=='correct'||record.support[i]>0))?1:0;
}
export function topicPracticeSummary(value){
 const records=validTopicPractice(value)?value.records:{};
 const topics=SCIENCES_PO_TOPICS.map(topic=>{
  const matching=Object.values(records).filter(r=>paper(r.paperId).topicId===topic.id);
  const results=matching.flatMap(r=>r.results.map((result,index)=>result?{result,support:r.support[index],self:r.selfReviews[result.partId]}:null).filter(Boolean));
  const covered=new Set(matching.flatMap(r=>r.results.flatMap((result,i)=>result?[paper(r.paperId).parts[i].sourceUnit]:[]))).size;
  return {...topic,covered,checked:results.length,independent:results.filter(x=>x.result.status==='correct'&&x.support===0).length,assisted:results.filter(x=>x.result.status==='correct'&&x.support>0).length,reviewed:results.filter(x=>x.self==='matches').length,needsPractice:results.filter(x=>x.result.status==='incorrect'||x.self==='needs-practice').length,started:matching.length>0,finished:topic.questionCount===covered};
 });
 return {topics,covered:topics.reduce((n,t)=>n+t.covered,0),checked:topics.reduce((n,t)=>n+t.checked,0),independent:topics.reduce((n,t)=>n+t.independent,0),reviewed:topics.reduce((n,t)=>n+t.reviewed,0),active:activeTopicRecord(value)};
}
// Recommendation is navigation, not assessment. One pass over each source
// unit is enough to finish the initial coverage. B is offered for an actual
// recorded difficulty, not because an arbitrary exercise count is incomplete.
function slot(value,p,index){
 const record=value.records[p.id];
 const result=record?.results[index]??null;
 const self=result?record.selfReviews[result.partId]:null;
 const answer=record?.answers[index];
 const draft=!!answer&&(answer.kind==='reasoning'?answer.rows.some(r=>r.value.trim()):answer.kind==='sign'?answer.points.slice(1,-1).some(v=>v.trim())||[...answer.pointSigns,...answer.intervalSigns].some(v=>v.trim()):answer.kind==='variation'?answer.points.slice(1,-1).some(v=>v.trim())||[...answer.values,...answer.directions].some(v=>v.trim()):Object.values(answer).some(v=>typeof v==='string'&&v.trim()));
 return {topicId:p.topicId,form:p.form,index,result,self,draft};
}
const target=s=>({topicId:s.topicId,form:s.form,index:s.index});
const difficulty=s=>s.result?.status==='incorrect'||s.self==='needs-practice'||s.self==='not-sure'||(s.result?.status==='correct'&&s.support>0);
/** @param {any} value @param {string|null} [topicId] */
export function recommendedQuestion(value,topicId=null){
 if(!validTopicPractice(value))return null;
 const active=activeTopicRecord(value);
 const papers=SCIENCES_PO_TOPIC_PAPERS.filter(p=>topicId===null||p.topicId===topicId);
 const slots=papers.flatMap(p=>p.parts.map((_,i)=>({...slot(value,p,i),support:value.records[p.id]?.support[i]??null,paperId:p.id,unit:p.parts[i].sourceUnit})));
 const current=slots.find(s=>s.paperId===active?.paperId&&s.index===active.index);
 if(current&&!current.result&&current.draft)return target(current);
 const draft=slots.find(s=>!s.result&&s.draft);
 if(draft)return target(draft);
 // An explicitly opened blank question is still a valid resume target.
 if(current&&!current.result)return target(current);
 const groups=new Map();
 for(const s of slots){if(!groups.has(s.unit))groups.set(s.unit,[]);groups.get(s.unit).push(s);}
 for(const pair of groups.values()){
  if(pair.every(s=>!s.result))return target(pair.find(s=>s.form==='A')??pair[0]);
 }
 // Only after initial coverage: offer a fresh analogue for an assessed
 // difficulty. An unreviewed manual answer does not imply failure.
 for(const pair of groups.values()){
  const reviewed=pair.find(s=>s.result),fresh=pair.find(s=>!s.result);
  if(reviewed&&fresh&&difficulty(reviewed))return target(fresh);
 }
 return null;
}
export function recommendedTopic(value){
 return recommendedQuestion(value)?.topicId??null;
}
