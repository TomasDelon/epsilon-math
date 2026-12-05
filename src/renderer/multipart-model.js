import { parse,value } from './math.js';
import { gradePracticeItem } from './adaptive-lesson-model.js';
import { PROBLEM,PARTS } from './multipart-problem.js';
import { SOLUTIONS } from './multipart-solutions.js';

const phases=['question','selfcheck','feedback','done'];
const fieldLimit=1000,textLimit=4000;
const own=(o,k)=>Object.hasOwn(o,k);
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o);
const isTime=n=>Number.isSafeInteger(n)&&n>=0;
const validRaw=(part,raw)=>{
  if(!plain(raw)||Object.keys(raw).length!==part.fields.length)return false;
  return part.fields.every(f=>own(raw,f.id)&&typeof raw[f.id]==='string'&&raw[f.id].length<=(f.type==='text'?textLimit:fieldLimit)&&
    (f.type!=='choice'||raw[f.id]===''||f.options.some(([key])=>key===raw[f.id])));
};
export const emptyAnswer=part=>Object.fromEntries(part.fields.map(f=>[f.id,'']));
export function newMultipart(){return {version:1,problem:PROBLEM.id,index:0,phase:'question',draft:emptyAnswer(PARTS[0]),results:[]};}
export const activePart=s=>PARTS[s.index]??null;
export function establishedFacts(results,part){
  const found={};
  for(const r of results)for(const id of PARTS.find(p=>p.id===r.partId)?.provides??[])
    found[id]={id,partId:r.partId,source:r.factSource};
  return (part?.requires??[]).map(id=>found[id]).filter(Boolean);
}
export function factSourceLabel(source){return source==='learner'?'Your correct answer':source==='assisted'?'Your answer using supplied context':'Supplied by correction';}
function sourceFor(grading,outcome,context){
  if(grading!=='automatic'||outcome!=='correct')return 'correction';
  return context.some(f=>f.source!=='learner')?'assisted':'learner';
}
function sameJSON(a,b){return JSON.stringify(a)===JSON.stringify(b);}
export function validMultipart(s){
  if(!plain(s)||s.version!==1||s.problem!==PROBLEM.id||!phases.includes(s.phase)||!Number.isInteger(s.index)||s.index<0||s.index>PARTS.length)return false;
  if((s.index===PARTS.length)!==(s.phase==='done'))return false;
  if(s.phase==='done'?!(plain(s.draft)&&Object.keys(s.draft).length===0):!validRaw(PARTS[s.index],s.draft))return false;
  if(!Array.isArray(s.results)||s.results.length!==s.index+(s.phase==='feedback'?1:0))return false;
  for(let i=0;i<s.results.length;i++){
    const r=s.results[i],p=PARTS[i];
    if(!plain(r)||r.partId!==p.id||r.skill!==p.skill||!isTime(r.at)||!validRaw(p,r.raw))return false;
    const allowed={automatic:['correct','wrong'],manual:['self-correct','self-practice'],reveal:['revealed'],skip:['skipped']};
    if(!own(allowed,r.grading)||!allowed[r.grading].includes(r.outcome))return false;
    if(r.maxSupport!==(r.grading==='automatic'?0:3))return false;
    const context=establishedFacts(s.results.slice(0,i),p);
    if(!sameJSON(context,r.context)||r.factSource!==sourceFor(r.grading,r.outcome,context))return false;
    if(r.grading==='automatic'){
      const g=gradePart(p,r.raw);
      if(!g.valid||g.manual||g.correct!==(r.outcome==='correct')||!sameJSON(g.fields,r.fields))return false;
    }else if(!plain(r.fields)||Object.keys(r.fields).length)return false;
  }
  if(s.phase==='feedback'&&!sameJSON(s.draft,s.results.at(-1).raw))return false;
  if(s.phase==='selfcheck'&&!Object.values(s.draft).every(v=>v.trim()))return false;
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
  if(!part||!validRaw(part,raw))return {valid:false,error:'Complete the answer fields using the supported inputs.'};
  for(const f of part.fields)if(!raw[f.id].trim())return {valid:false,error:'Complete '+f.label.toLowerCase()+' before checking.',field:f.id};
  if(part.kind==='written')return {valid:true,manual:true};
  const spec=SOLUTIONS[part.id],fields={};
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
  requireQuestion(s,raw);return {...s,draft:{...raw}};
}
function observe(s,raw,grading,outcome,fields={},now=Date.now()){
  const p=activePart(s);if(!isTime(now)||!p||!validRaw(p,raw))throw Error('Invalid attempt.');
  const context=establishedFacts(s.results,p);
  if(context.length!==p.requires.length)throw Error('Required intermediate facts are missing.');
  const r={partId:p.id,skill:p.skill,raw:{...raw},grading,outcome,fields:{...fields},context,maxSupport:grading==='automatic'?0:3,factSource:sourceFor(grading,outcome,context),at:now};
  const next={...s,phase:'feedback',draft:{...raw},results:[...s.results,r]};
  if(!validMultipart(next))throw Error('Invalid attempt record.');
  return next;
}
export function submitMultipart(s,raw,now=Date.now()){
  requireQuestion(s,raw);const grade=gradePart(activePart(s),raw);
  if(!grade.valid)return grade;
  if(grade.manual)return {...grade,state:openMultipartSelfCheck(s,raw)};
  return {...grade,state:observe(s,raw,'automatic',grade.correct?'correct':'wrong',grade.fields,now)};
}
export function openMultipartSelfCheck(s,raw){
  requireQuestion(s,raw);
  if(!Object.values(raw).every(v=>v.trim()))throw Error('Complete every answer field before self-checking.');
  return {...s,phase:'selfcheck',draft:{...raw}};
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
  const index=s.index+1;return {...s,index,phase:index===PARTS.length?'done':'question',draft:index===PARTS.length?{}:emptyAnswer(PARTS[index])};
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
