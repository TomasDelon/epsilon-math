import { parse,value } from './math.js';
import { gradePracticeItem } from './adaptive-lesson-model.js';
import { PROBLEM,PARTS } from './multipart-problem.js';
import { SOLUTIONS,FACTS } from './multipart-solutions.js';
import { REASONING_PROBLEM } from './reasoning-problem.js';
import { COMPOUND_PROBLEMS } from './compound-problem.js';
import { validTableDraft,emptyTableDraft,validateSignTable,validateVariationTable } from './reasoning/table-validator.mjs';
import { validateOptimum } from './reasoning/quantity-validator.mjs';
import { gradeReasoning } from './reasoning/assessment.mjs';

const phases=['question','selfcheck','feedback','done'];
const fieldLimit=1000,textLimit=4000;
const ASSESSMENT_VERSION=1;
export const COMPOUND_LIMITS=Object.freeze({revisions:30,bytes:1024*1024});
const tableKind=part=>part?.kind==='dynamic-sign-table'?'sign':part?.kind==='dynamic-variation-table'?'variation':null;
const assessed=s=>s.version>=2;
export const REASONING_LIMITS=Object.freeze({rows:24,line:1000,assessmentBytes:256*1024});
const own=(o,k)=>Object.hasOwn(o,k);
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o);
const isTime=n=>Number.isSafeInteger(n)&&n>=0;
const strictRecord=o=>plain(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
function keysAre(o,keys){
  if(!strictRecord(o))return false;
  const actual=Reflect.ownKeys(o);
  return actual.length===keys.length&&actual.every(k=>typeof k==='string'&&keys.includes(k)&&
    Object.getOwnPropertyDescriptor(o,k)?.enumerable&&own(Object.getOwnPropertyDescriptor(o,k),'value'));
}
function denseArray(value){
  return Array.isArray(value)&&Object.getPrototypeOf(value)===Array.prototype&&Reflect.ownKeys(value).length===value.length+1&&
    Reflect.ownKeys(value).every(k=>k==='length'||typeof k==='string'&&/^(0|[1-9]\d*)$/.test(k)&&Number(k)<value.length&&
      Object.getOwnPropertyDescriptor(value,k)?.enumerable&&own(Object.getOwnPropertyDescriptor(value,k),'value'));
}
function validReasoningRaw(raw){
  if(!keysAre(raw,['kind','rows'])||raw.kind!=='reasoning'||!denseArray(raw.rows)||!raw.rows.length||raw.rows.length>REASONING_LIMITS.rows)return false;
  return raw.rows.every((row,i)=>own(raw.rows,i)&&own(Object.getOwnPropertyDescriptor(raw.rows,String(i)),'value')&&
    keysAre(row,['kind','value'])&&['math','text'].includes(row.kind)&&typeof row.value==='string'&&row.value.length<=REASONING_LIMITS.line);
}
const validRaw=(part,raw)=>{
  if(part?.kind==='reasoning')return validReasoningRaw(raw);
  if(tableKind(part))return validTableDraft(raw,tableKind(part),part.tableSpec.domain);
  if(part?.kind==='optimum'&&(!strictRecord(raw)||!part.fields.every(f=>typeof raw[f.id]==='string'&&raw[f.id].length<=160)))return false;
  if(!part||!plain(raw)||Object.keys(raw).length!==part.fields.length)return false;
  return part.fields.every(f=>own(raw,f.id)&&typeof raw[f.id]==='string'&&raw[f.id].length<=(f.type==='text'?textLimit:fieldLimit)&&
    (f.type!=='choice'||raw[f.id]===''||f.options.some(([key])=>key===raw[f.id])));
};
export function validAnswer(part,raw){try{return validRaw(part,raw);}catch{return false;}}
export const emptyAnswer=part=>part.kind==='reasoning'?{kind:'reasoning',rows:[{kind:'math',value:''}]}:tableKind(part)?emptyTableDraft(tableKind(part),part.tableSpec.domain):Object.fromEntries(part.fields.map(f=>[f.id,'']));
export function problemFor(s){
  if(s?.problem===PROBLEM.id&&s.version===1)return PROBLEM;
  if(s?.problem===REASONING_PROBLEM.id&&s.version===2)return REASONING_PROBLEM;
  if(s?.version===3)return COMPOUND_PROBLEMS.find(p=>p.id===s.problem)??null;
  return null;
}
export const partsFor=s=>problemFor(s)?.parts??[];
export const factsFor=s=>(problemFor(s)??s)?.facts??FACTS;
/** @param {string} [problemId]
 * @returns {{version:number,problem:string,index:number,phase:string,draft:any,results:any[],maxSupport?:number,draftAssessment?:any,assessmentVersion?:number,support?:number[],revisions?:any[]}}
 */
export function newMultipart(problemId=PROBLEM.id){
  const problem=problemId===PROBLEM.id?PROBLEM:problemId===REASONING_PROBLEM.id?REASONING_PROBLEM:COMPOUND_PROBLEMS.find(p=>p.id===problemId);
  if(!problem)throw Error('Unknown exercise.');
  const version=problem.recordVersion??1;
  return {version,problem:problem.id,index:0,phase:'question',draft:emptyAnswer(problem.parts[0]),results:[],
    ...(version>=2?{maxSupport:0,draftAssessment:null,assessmentVersion:ASSESSMENT_VERSION}:{}),
    ...(version===3?{support:problem.parts.map(()=>0),revisions:[]}:{} )};
}
export const activePart=s=>partsFor(s)[s.index]??null;
export function establishedFacts(results,part,problem=PROBLEM){
  const found={};
  for(const r of results)for(const id of problem.parts.find(p=>p.id===r.partId)?.provides??[])
    found[id]={id,partId:r.partId,source:r.factSource};
  return (part?.requires??[]).map(id=>found[id]).filter(Boolean);
}
export function factSourceLabel(source){return source==='learner'?'Your correct answer':source==='assisted'?'Your answer using supplied context':'Supplied by correction';}
function sourceFor(grading,outcome,context,maxSupport=0){
  if(grading!=='automatic'||outcome!=='correct')return 'correction';
  return maxSupport>0||context.some(f=>f.source!=='learner')?'assisted':'learner';
}
function sameJSON(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function validJSON(report,limit){
  const seen=new Set();
  function json(v,depth=0){
    if(v===null||typeof v==='string'||typeof v==='boolean')return true;
    if(typeof v==='number')return Number.isFinite(v);
    if(depth>48||(!Array.isArray(v)&&!strictRecord(v))||seen.has(v))return false;
    seen.add(v);
    const keys=Reflect.ownKeys(v);
    if(Array.isArray(v)&&!denseArray(v))return false;
    for(const k of keys){
      if(Array.isArray(v)&&k==='length')continue;
      if(typeof k!=='string'||['__proto__','prototype','constructor'].includes(k))return false;
      const d=Object.getOwnPropertyDescriptor(v,k);
      if(!d.enumerable||!own(d,'value')||!json(d.value,depth+1))return false;
    }
    seen.delete(v);return true;
  }
  try{return strictRecord(report)&&json(report)&&new TextEncoder().encode(JSON.stringify(report)).length<=limit;}
  catch{return false;}
}
function validAssessment(report,allowFinalExpression=false){
  return (['supported-rational-equalities','finite-rational-solution-sets','authored-table','quantities-with-units'].includes(report?.scope)||allowFinalExpression&&report?.scope==='authored-final-expression')&&validJSON(report,REASONING_LIMITS.assessmentBytes);
}
function hasAnswer(part,raw){
  if(part.kind==='reasoning')return raw.rows.some(r=>r.value.trim());
  if(tableKind(part))return raw.points.slice(1,-1).some(v=>v.trim())||(raw.pointSigns??raw.values).some(v=>v.trim())||(raw.intervalSigns??raw.directions).some(v=>v.trim());
  return Object.values(raw).every(v=>v.trim());
}
function hasDraftContent(part,raw){return part.kind==='reasoning'||tableKind(part)?hasAnswer(part,raw):Object.values(raw).some(v=>v.trim());}
function guidanceGiven(report){
  if(report?.scope==='authored-table')return report.substantiveFeedback===true;
  if(report?.scope==='quantities-with-units')return report.canReveal===true;
  return ['correct','unfinished','incorrect'].includes(report?.final)||
    report?.rows?.some(r=>['valid','invalid','domain'].includes(r.status))===true;
}
export function validMultipart(s){
  const problem=problemFor(s),parts=problem?.parts;
  if(!plain(s)||!problem||!phases.includes(s.phase)||!Number.isInteger(s.index)||s.index<0||s.index>parts.length)return false;
  const reasoning=assessed(s);
  if(s.version===3){
    if(!validJSON(s,COMPOUND_LIMITS.bytes)||!denseArray(s.support)||s.support.length!==parts.length||s.support.some(n=>![0,1,2,3].includes(n))||
      !denseArray(s.revisions)||s.revisions.length>COMPOUND_LIMITS.revisions)return false;
    if(['question','selfcheck'].includes(s.phase)&&s.maxSupport<s.support[s.index])return false;
    if(s.revisions.some(r=>Array.isArray(r?.snapshot?.support)&&r.snapshot.support.some((n,i)=>s.support[i]<n)))return false;
    if(s.revisions.some(r=>!keysAre(r,['at','partId','snapshot'])||!isTime(r.at)||r.snapshot?.version!==3||r.snapshot?.problem!==s.problem||
      !Array.isArray(r.snapshot.revisions)||r.snapshot.revisions.length||!validMultipart(r.snapshot)||!r.snapshot.results.some(a=>a.partId===r.partId)))return false;
  }
  if((s.index===parts.length)!==(s.phase==='done'))return false;
  if(s.phase==='done'?!(plain(s.draft)&&Object.keys(s.draft).length===0):!validRaw(parts[s.index],s.draft))return false;
  if(!Array.isArray(s.results)||s.results.length!==s.index+(s.phase==='feedback'?1:0))return false;
  if(reasoning){
    if(s.assessmentVersion!==ASSESSMENT_VERSION||![0,1,2,3].includes(s.maxSupport))return false;
    if(s.draftAssessment!==null){
      if(s.phase!=='question'||!validAssessment(s.draftAssessment))return false;
      const g=gradePart(parts[s.index],s.draft);
      if(g.valid||!sameJSON(g.report,s.draftAssessment)||guidanceGiven(g.report)&&s.maxSupport<1)return false;
    }
    if(s.phase==='selfcheck'&&s.maxSupport!==3)return false;
  }
  for(let i=0;i<s.results.length;i++){
    const r=s.results[i],p=parts[i];
    if(!plain(r)||r.partId!==p.id||r.skill!==p.skill||!isTime(r.at)||!validRaw(p,r.raw))return false;
    const allowed={automatic:['correct','wrong'],manual:['self-correct','self-practice'],reveal:['revealed'],skip:['skipped']};
    if(!own(allowed,r.grading)||!allowed[r.grading].includes(r.outcome))return false;
    if(reasoning){
      if(r.assessmentVersion!==ASSESSMENT_VERSION||!(r.grading==='automatic'?(s.version===3?[0,1,2,3]:[0,1,2]).includes(r.maxSupport):r.maxSupport===3))return false;
      if(s.version===3){
        if(s.support[i]!==3)return false;
        const minimum=Math.max(0,...s.revisions.filter(rev=>parts.findIndex(p=>p.id===rev.partId)<=i).map(rev=>rev.snapshot.support[i]));
        if(r.maxSupport<minimum)return false;
      }
    }else if(r.maxSupport!==(r.grading==='automatic'?0:3))return false;
    const context=establishedFacts(s.results.slice(0,i),p,problem);
    if(!sameJSON(context,r.context)||r.factSource!==sourceFor(r.grading,r.outcome,context,reasoning?r.maxSupport:0))return false;
    if(r.grading==='automatic'){
      const g=gradePart(p,r.raw);
      if(!g.valid||g.manual||g.correct!==(r.outcome==='correct')||!sameJSON(g.fields,r.fields))return false;
      if(reasoning&&(!validAssessment(r.assessment)||!sameJSON(g.report,r.assessment)))return false;
    }else if(!plain(r.fields)||Object.keys(r.fields).length||reasoning&&r.assessment!==null)return false;
  }
  if(s.phase==='feedback'&&(!sameJSON(s.draft,s.results.at(-1).raw)||reasoning&&s.maxSupport!==s.results.at(-1).maxSupport))return false;
  if(s.phase==='selfcheck'&&!hasAnswer(parts[s.index],s.draft))return false;
  return true;
}
function hasVar(n){return n.k==='var'||!!(n.a&&hasVar(n.a))||!!(n.b&&hasVar(n.b));}
function astText(n){
  if(n.k==='num'||n.k==='var')return n.v;
  if(n.k==='group')return '('+astText(n.a)+')';
  if(n.k==='neg'||n.k==='plus')return '('+(n.k==='neg'?'-':'+')+astText(n.a)+')';
  if(n.k==='sqrt'||n.k==='abs')return n.k+'('+astText(n.a)+')';
  return '('+astText(n.a)+n.k+astText(n.b)+')';
}
function factors(n){if(n.k==='group'||n.k==='neg'||n.k==='plus')return factors(n.a);return n.k==='*'?[...factors(n.a),...factors(n.b)]:[n];}
function factoredQuadratic(ast){
  try{
    let linear=0;
    for(const n of factors(ast)){
      const p=value(astText(n));
      if(!p.n.size)return false;
      for(const key of p.d.keys())if(key!=='0,0,0,0,0,0')return false;
      let degree=0;
      for(const key of p.n.keys()){
        const [x,...others]=key.split(',').map(Number);
        if(others.some(Boolean))return false;
        degree=Math.max(degree,x);
      }
      if(degree>1)return false;
      if(degree===1)linear++;
    }
    return linear===2;
  }catch{return false;}
}
export function gradePart(part,raw){
  if(!part||!validRaw(part,raw))return {valid:false,error:part?.kind==='reasoning'?'Use at most 24 lines of 1,000 characters each.':'Complete the answer using the supported inputs.'};
  if(tableKind(part)||part.kind==='optimum'){
    let report;
    try{
      report=tableKind(part)?(tableKind(part)==='sign'?validateSignTable:validateVariationTable)(raw,part.tableSpec):{...validateOptimum(raw,part.quantitySpec,{includeFields:part.assessmentPolicy==='quantities-v2'}),scope:'quantities-with-units',methodCertified:false};
      const automatic=report.canReveal===true&&['complete','incorrect'].includes(report.completion);
      report={...report,evaluation:automatic?'automatic':report.completion==='unfinished'?'pending':'review',canReveal:automatic};
    }catch{return {valid:false,error:'This answer could not be checked. Keep editing or use Self-check.'};}
    if(!validAssessment(report))return {valid:false,error:'This answer report could not be saved. Keep editing or use Self-check.'};
    if(report.evaluation!=='automatic')return {valid:false,error:report.message||'Complete your answer or use Self-check.',report};
    return {valid:true,correct:report.completion==='complete',fields:report.fields??{},report};
  }
  if(part.kind==='reasoning'){
    if(!hasAnswer(part,raw))return {valid:false,error:'Write your mathematical answer before checking.'};
    let report;
    try{report=gradeReasoning(raw.rows,part.task);}catch{return {valid:false,error:'This reasoning could not be checked. Keep editing or use Self-check.'};}
    if(!validAssessment(report,part.assessmentPolicy==='authored-final-expression-v2'))return {valid:false,error:'This reasoning report could not be saved. Keep editing or use Self-check.'};
    if(report.evaluation!=='automatic'||report.canReveal!==true||!['complete','incorrect'].includes(report.completion))
      return {valid:false,error:report.message||'This work is not completely verified. Keep editing or use Self-check.',report};
    return {valid:true,correct:report.completion==='complete',fields:{},report};
  }
  for(const f of part.fields)if(!raw[f.id].trim())return {valid:false,error:'Complete '+f.label.toLowerCase()+' before checking.',field:f.id};
  if(part.kind==='written')return {valid:true,manual:true};
  const spec=part.solution??SOLUTIONS[part.id],fields={};
  for(const f of part.fields){
    const val=raw[f.id],answer=spec.expected[f.id];
    if(f.type==='choice'){fields[f.id]=val===answer;continue;}
    const g=gradePracticeItem({answer,expressionOnly:true,domainFactor:spec.domain?.[f.id]},val);
    if(!g.valid)return {valid:false,error:f.label+': '+g.error,field:f.id};
    let ast;try{ast=parse(val);}catch{return {valid:false,error:f.label+': use a supported expression or Self-check.',field:f.id};}
    if(f.numeric&&hasVar(ast))return {valid:false,error:f.label+': enter a numerical value.',field:f.id};
    if(g.correct&&spec.factorized?.includes(f.id)&&!factoredQuadratic(ast))
      return {valid:false,error:'Equivalent numerator. Write it as a product of two linear factors, or use Self-check.',field:f.id};
    fields[f.id]=g.correct;
  }
  return {valid:true,correct:Object.values(fields).every(Boolean),fields};
}
function requireQuestion(s,raw){
  if(!validMultipart(s)||s.phase!=='question')throw Error('This question is no longer active.');
  if(!validRaw(activePart(s),raw))throw Error('Use the available answer fields.');
}
export function saveMultipartDraft(s,raw){
  requireQuestion(s,raw);const next={...s,draft:structuredClone(raw),
    ...(assessed(s)&&!sameJSON(raw,s.draft)?{draftAssessment:null}:{})};
  if(s.version===3&&!validJSON(next,COMPOUND_LIMITS.bytes))throw Error('This draft exceeds the saved exercise limit. Your earlier saved answers have been preserved.');
  return next;
}
function observe(s,raw,grading,outcome,fields={},now=Date.now(),assessment=null){
  const p=activePart(s);if(!isTime(now)||!p||!validRaw(p,raw))throw Error('Invalid attempt.');
  const context=establishedFacts(s.results,p,problemFor(s));
  if(context.length!==p.requires.length)throw Error('Required intermediate facts are missing.');
  const maxSupport=grading==='automatic'?(assessed(s)?s.maxSupport:0):3;
  const r={partId:p.id,skill:p.skill,raw:structuredClone(raw),grading,outcome,fields:{...fields},context,maxSupport,factSource:sourceFor(grading,outcome,context,maxSupport),at:now,
    ...(assessed(s)?{assessmentVersion:ASSESSMENT_VERSION,assessment:assessment===null?null:structuredClone(assessment)}:{})};
  const next={...s,phase:'feedback',draft:structuredClone(raw),results:[...s.results,r],
    ...(assessed(s)?{maxSupport,draftAssessment:null}:{}),
    ...(s.version===3?{support:s.support.map((n,i)=>i===s.index?3:n)}:{})};
  if(!validMultipart(next))throw Error('Invalid attempt record.');
  return next;
}
/** @returns {{valid:boolean,correct?:boolean,manual?:boolean,error?:string,field?:string,fields?:Object<string,boolean>,report?:any,state?:any}} */
export function submitMultipart(s,raw,now=Date.now()){
  requireQuestion(s,raw);const grade=gradePart(activePart(s),raw);
  if(!grade.valid){
    if(assessed(s)&&grade.report){
      const support=Math.max(s.maxSupport,guidanceGiven(grade.report)?1:0);
      const next={...s,draft:structuredClone(raw),maxSupport:support,draftAssessment:structuredClone(grade.report),
        ...(s.version===3?{support:s.support.map((n,i)=>i===s.index?Math.max(n,support):n)}:{})};
      if(!validMultipart(next))throw Error('Invalid editable assessment.');
      return {...grade,state:next};
    }
    return grade;
  }
  if(grade.manual)return {...grade,state:openMultipartSelfCheck(s,raw)};
  return {...grade,state:observe(s,raw,'automatic',grade.correct?'correct':'wrong',grade.fields,now,grade.report??null)};
}
export function openMultipartSelfCheck(s,raw){
  requireQuestion(s,raw);
  if(!hasAnswer(activePart(s),raw))throw Error(activePart(s).kind==='reasoning'?'Write an answer before self-checking.':'Complete every answer field before self-checking.');
  const next={...s,phase:'selfcheck',draft:structuredClone(raw),...(assessed(s)?{maxSupport:3,draftAssessment:null}:{}),
    ...(s.version===3?{support:s.support.map((n,i)=>i===s.index?3:n)}:{})};
  if(s.version===3&&!validJSON(next,COMPOUND_LIMITS.bytes))throw Error('This answer exceeds the saved exercise limit. Your earlier saved answers have been preserved.');
  return next;
}
export function finishMultipartSelfCheck(s,matches,now=Date.now()){
  if(!validMultipart(s)||s.phase!=='selfcheck'||typeof matches!=='boolean')throw Error('Self-check is not active.');
  return observe(s,s.draft,'manual',matches?'self-correct':'self-practice',{},now);
}
export function revealMultipart(s,raw,now=Date.now()){
  requireQuestion(s,raw);return observe(s,raw,'reveal','revealed',{},now);
}
export function skipMultipart(s,raw,now=Date.now()){
  requireQuestion(s,raw);return observe(s,raw,'skip','skipped',{},now);
}
export function advanceMultipart(s){
  if(!validMultipart(s)||s.phase!=='feedback')throw Error('Review the correction before continuing.');
  const parts=partsFor(s),index=s.index+1;return {...s,index,phase:index===parts.length?'done':'question',draft:index===parts.length?{}:emptyAnswer(parts[index]),
    ...(assessed(s)?{maxSupport:s.version===3&&index<parts.length?s.support[index]:0,draftAssessment:null}:{})};
}
export function multipartSummary(s){
  if(!validMultipart(s))throw Error('Invalid exercise record.');
  const count=fn=>s.results.filter(fn).length;
  return {independent:count(r=>r.grading==='automatic'&&r.outcome==='correct'&&r.factSource==='learner'),
    contextSupported:count(r=>r.grading==='automatic'&&r.outcome==='correct'&&r.factSource==='assisted'),
    wrong:count(r=>r.grading==='automatic'&&r.outcome==='wrong'),manual:count(r=>r.grading==='manual'),
    revealed:count(r=>r.grading==='reveal'),skipped:count(r=>r.grading==='skip'),
    practice:s.results.filter(r=>r.grading!=='automatic'||r.outcome!=='correct').map(r=>r.skill)};
}

// Completed-answer editing follows the laboratory's explicit reset contract,
// while keeping the main controller, SQLite transaction and all prior answers.
export function revisionImpact(s,partId){
  if(!validMultipart(s)||s.version!==3)throw Error('This exercise does not support completed-answer editing.');
  const parts=partsFor(s),index=parts.findIndex(p=>p.id===partId);
  if(index<0||index>=s.results.length)throw Error('Only a submitted answer can be revised.');
  const resetPartIds=s.results.slice(index+1).map(r=>r.partId);
  if(s.index>index&&['question','selfcheck'].includes(s.phase)&&
    (hasDraftContent(parts[s.index],s.draft)||s.draftAssessment!==null||s.phase==='selfcheck'))resetPartIds.push(parts[s.index].id);
  return {partId,index,resetPartIds,requiresConfirmation:resetPartIds.length>0};
}
export function reviseMultipart(s,partId,{confirmReset=false,now=Date.now()}={}){
  const impact=revisionImpact(s,partId);
  if(impact.requiresConfirmation&&confirmReset!==true){
    const error=Error('Editing this answer resets later work. Confirm the reset before continuing.');
    error.code='reset-confirmation-required';error.impact=impact;throw error;
  }
  if(!isTime(now))throw Error('Invalid revision time.');
  if(s.revisions.length>=COMPOUND_LIMITS.revisions)throw Error('This exercise has reached its revision limit. Your saved answers have been preserved.');
  const snapshot=structuredClone({...s,revisions:[]});
  const next={...s,index:impact.index,phase:'question',draft:structuredClone(s.results[impact.index].raw),
    results:s.results.slice(0,impact.index),maxSupport:3,draftAssessment:null,
    support:s.support.map((n,i)=>i===impact.index?3:n),
    revisions:[...s.revisions,{at:now,partId,snapshot}]};
  if(!validMultipart(next))throw Error('This revision cannot be saved within the exercise history limit. Your saved answers have been preserved.');
  return next;
}
