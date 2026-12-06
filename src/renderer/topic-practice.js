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
   else if(self==='matches'||self==='needs-practice')observations.push({skill:part.skill,activity:'solve',grading:'manual',outcome:self==='matches'?'self-correct':'self-practice',maxSupport:record.support[index],fresh:true,delayed:false,at:record.checkedAt[index]});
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
  return {...topic,checked:results.length,independent:results.filter(x=>x.result.status==='correct'&&x.support===0).length,assisted:results.filter(x=>x.result.status==='correct'&&x.support>0).length,reviewed:results.filter(x=>x.self==='matches').length,needsPractice:results.filter(x=>x.result.status==='incorrect'||x.self==='needs-practice').length,started:matching.length>0,finished:matching.length===2&&matching.every(r=>r.phase==='submitted')};
 });
 return {topics,checked:topics.reduce((n,t)=>n+t.checked,0),independent:topics.reduce((n,t)=>n+t.independent,0),reviewed:topics.reduce((n,t)=>n+t.reviewed,0),active:activeTopicRecord(value)};
}
export function recommendedTopic(value){
 const s=topicPracticeSummary(value),active=s.active;
 if(active?.phase==='answering')return paper(active.paperId).topicId;
 return s.topics.find(t=>t.needsPractice&&!t.finished)?.id??s.topics.find(t=>!t.started)?.id??s.topics.find(t=>!t.finished)?.id??s.topics[0].id;
}
