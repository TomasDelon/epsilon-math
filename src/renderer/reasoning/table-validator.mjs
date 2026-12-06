// Adapted from Reasoning Lab r6 (bfacb22). Only the main exact arithmetic is used.
import {value,parse} from '../math.js';

// Exact, bounded checking of authored finite-domain sign and variation tables.
// The reference partition is a mathematical contract, never a student assumption.
const ZERO_KEY='0,0,0,0,0,0';
export const MAX_TABLE_POINTS=10;
const MAX_POINTS=MAX_TABLE_POINTS;
const isEmpty=v=>v===undefined||v===null||String(v).trim()==='';
const issue=(path,message)=>({path,message});

// Strict bounded snapshots, with no executable getters or hidden properties.
function plainData(value,keys){
 if(!value||typeof value!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(value)))return false;
 const own=Reflect.ownKeys(value);
 return own.length===keys.length&&keys.every(key=>{const d=Object.getOwnPropertyDescriptor(value,key);return d&&d.enumerable&&Object.hasOwn(d,'value');})&&own.every(key=>typeof key==='string'&&keys.includes(key));
}
function stringList(value,length,maxLength){
 if(!Array.isArray(value)||Object.getPrototypeOf(value)!==Array.prototype||value.length!==length||Reflect.ownKeys(value).length!==length+1)return false;
 for(let i=0;i<length;i++){const d=Object.getOwnPropertyDescriptor(value,String(i));if(!d||!d.enumerable||!Object.hasOwn(d,'value')||typeof d.value!=='string'||d.value.length>maxLength)return false;}
 return true;
}
export function validTableDraft(raw,kind,domain){
 try{
  const tag=Object.getOwnPropertyDescriptor(raw??{},'kind');
  if(!tag||!Object.hasOwn(tag,'value'))return false;
  kind=kind??tag.value;
  if(!['sign','variation'].includes(kind)||tag.value!==kind)return false;
  const valueKey=kind==='sign'?'pointSigns':'values',betweenKey=kind==='sign'?'intervalSigns':'directions';
  if(!plainData(raw,['kind','points',valueKey,betweenKey]))return false;
  const n=Array.isArray(raw.points)?Object.getOwnPropertyDescriptor(raw.points,'length')?.value:null;
  if(!Number.isInteger(n)||n<2||n>MAX_POINTS||!stringList(raw.points,n,160)||!stringList(raw[valueKey],n,kind==='sign'?32:160)||!stringList(raw[betweenKey],n-1,32))return false;
  if(domain!==undefined){
   const bounds=Array.isArray(domain)?domain:domain?.interval;
   if(!Array.isArray(bounds)||bounds.length!==2)return false;
   const parsed=[rational(raw.points[0]),rational(raw.points[n-1]),...bounds.map(rational)];
   if(parsed.some(p=>p.state!=='valid')||compare(parsed[2],parsed[3])>=0||!same(parsed[0],parsed[2])||!same(parsed[1],parsed[3]))return false;
  }
  return true;
 }catch{return false;}
}
export function emptyTableDraft(kind,domain){
 const bounds=Array.isArray(domain)?domain:domain?.interval;
 if(!['sign','variation'].includes(kind)||!Array.isArray(bounds)||bounds.length!==2)throw Error('A supported table and two domain endpoints are required.');
 const draft=kind==='sign'?{kind,points:bounds.map(String),pointSigns:['',''],intervalSigns:['']}:{kind,points:bounds.map(String),values:['',''],directions:['']};
 if(!validTableDraft(draft,kind,bounds))throw Error('The table needs a finite rational domain.');
 return draft;
}

function rational(raw){
 if(isEmpty(raw))return {state:'empty'};
 if(!['string','number'].includes(typeof raw)||String(raw).length>160)return {state:'unknown'};
 try{
  // Table coordinates and values are numbers, even when variable terms cancel.
  const pending=[parse(String(raw))];
  while(pending.length){const ast=pending.pop();if(ast.k==='var')return {state:'unknown'};if(ast.a)pending.push(ast.a);if(ast.b)pending.push(ast.b);}
  const parsed=value(String(raw));
  if([...parsed.n.keys(),...parsed.d.keys()].some(k=>k!==ZERO_KEY))return {state:'unknown'};
  let n=parsed.n.get(ZERO_KEY)||0n,d=parsed.d.get(ZERO_KEY)||0n;
  if(!d)return {state:'unknown'};
  if(d<0n){n=-n;d=-d;}
  return {state:'valid',n,d,expression:parsed};
 }catch{return {state:'unknown'};}
}
const compare=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
const same=(a,b)=>compare(a,b)===0;
const sign=s=>({'+':'+','positive':'+','-':'-','−':'-','negative':'-','0':'0','zero':'0','undefined':'undefined','not defined':'undefined','∥':'undefined','||':'undefined'})[String(s??'').trim().toLowerCase()]||null;
const direction=s=>({'increasing':'increasing','up':'increasing','↗':'increasing','decreasing':'decreasing','down':'decreasing','↘':'decreasing','constant':'constant','flat':'constant','→':'constant'})[String(s??'').trim().toLowerCase()]||null;

function report(kind,completion,issues=[],message='',substantiveFeedback=['complete','incorrect'].includes(completion)){
 const defaults={complete:kind==='sign'?'The sign table is correct.':'The variation table is correct.',incorrect:'Review the marked entries.',unfinished:'Complete the table before checking.',unverified:'This table contains an entry outside the checker’s supported scope.'};
 return {kind,canReveal:['complete','incorrect'].includes(completion),completion,final:{complete:'correct',incorrect:'incorrect',unfinished:'unfinished',unverified:'unknown'}[completion],reasoning:{complete:'verified',incorrect:'invalid',unfinished:'not-shown',unverified:'unverified'}[completion],message:message||defaults[completion],issues,scope:'authored-table',methodCertified:false,substantiveFeedback};
}

function reference(spec,kind){
 try{return referenceUnchecked(spec,kind);}catch{return null;}
}
function referenceUnchecked(spec,kind){
 if(!spec||typeof spec!=='object')return null;
 const suppliedExclusions=[spec.exclude??[],spec.domain?.exclude??[]];
 if(suppliedExclusions.some(list=>!Array.isArray(list)||list.length>MAX_POINTS))return null;
 const excluded=suppliedExclusions.flat();
 if(spec.domain&&!Array.isArray(spec.domain)&&['open','closed','leftClosed','rightClosed'].some(key=>Object.hasOwn(spec.domain,key)))return null;
 const domain=Array.isArray(spec?.domain)?spec.domain:spec?.domain?.interval;
 if(!Array.isArray(domain)||domain.length!==2||!Array.isArray(spec?.points)||spec.points.length<2||spec.points.length>MAX_POINTS)return null;
 const bounds=domain.map(rational),points=spec.points.map(rational);
 if([...bounds,...points].some(p=>p.state!=='valid')||compare(bounds[0],bounds[1])>=0)return null;
 if(!same(bounds[0],points[0])||!same(bounds[1],points.at(-1))||points.some((p,i)=>i>0&&compare(points[i-1],p)>=0))return null;
 if(kind==='sign'){
  if(!Array.isArray(spec.pointSigns)||spec.pointSigns.length!==points.length||!Array.isArray(spec.intervalSigns)||spec.intervalSigns.length!==points.length-1)return null;
  const pointSigns=spec.pointSigns.map(sign),intervalSigns=spec.intervalSigns.map(sign);
  if(pointSigns.some(x=>x===null)||intervalSigns.some(x=>!['+','-','0'].includes(x)))return null;
  for(const raw of excluded){
   const excluded=rational(raw);if(excluded.state!=='valid')return null;
   if(compare(excluded,bounds[0])<0||compare(excluded,bounds[1])>0)continue;
   const i=points.findIndex(p=>same(p,excluded));if(i<0||pointSigns[i]!=='undefined')return null;
  }
  return {bounds,points,pointSigns,intervalSigns};
 }
 // Finite continuous variation tables only. A discontinuity needs two one-sided
 // limits, which this data model deliberately does not pretend to represent.
 if(excluded.length||!Array.isArray(spec.values)||spec.values.length!==points.length||!Array.isArray(spec.directions)||spec.directions.length!==points.length-1)return null;
 const values=spec.values.map(rational),directions=spec.directions.map(direction);
 if(values.some(x=>x.state!=='valid')||directions.some(x=>x===null))return null;
 if(directions.some((d,i)=>d==='increasing'?compare(values[i],values[i+1])>=0:d==='decreasing'?compare(values[i],values[i+1])<=0:!same(values[i],values[i+1])))return null;
 if(spec.expression&&points.some((p,i)=>{const expected=expressionValue(spec.expression,p);return !expected||!same(expected,values[i]);}))return null;
 return {bounds,points,values,directions};
}

function inspectPoints(draft,ref,kind){
 if(!draft||!Array.isArray(draft.points)||draft.points.length<2)return {early:report(kind,'unfinished',[issue('points','Enter the domain endpoints and any required intermediate points.')])};
 if(draft.points.length>MAX_POINTS)return {early:report(kind,'unverified',[issue('points','This table supports at most ten points.')])};
 const points=draft.points.map(rational),missing=[],unknown=[];
 points.forEach((p,i)=>{if(p.state==='empty')missing.push(issue('points.'+i,'Enter this point.'));else if(p.state!=='valid')unknown.push(issue('points.'+i,'Use an exact real rational number or a supported numeric expression.'));});
 if(missing.length)return {early:report(kind,'unfinished',missing)};
 if(unknown.length)return {early:report(kind,'unverified',unknown)};
 const invalid=[];
 if(!same(points[0],ref.bounds[0]))invalid.push(issue('points.0','Keep the left endpoint of the given domain.'));
 if(!same(points.at(-1),ref.bounds[1]))invalid.push(issue('points.'+(points.length-1),'Keep the right endpoint of the given domain.'));
 points.forEach((p,i)=>{
  if(compare(p,ref.bounds[0])<0||compare(p,ref.bounds[1])>0)invalid.push(issue('points.'+i,'This point lies outside the given domain.'));
  if(i&&compare(points[i-1],p)>=0)invalid.push(issue('points.'+i,'Arrange distinct points in increasing order.'));
 });
 // Do not insert or reveal a missing critical point here. The correction belongs
 // to the exercise, after submission; the editor remains the learner's work.
 if(ref.points.some(p=>!points.some(q=>same(p,q))))invalid.push(issue('points','The partition omits a required zero, critical point or domain boundary.'));
 return {points,invalid};
}

function authoredLocation(point,ref){
 const pointIndex=ref.points.findIndex(p=>same(p,point));
 if(pointIndex>=0)return {pointIndex};
 const intervalIndex=ref.points.findIndex((p,i)=>i<ref.points.length-1&&compare(point,p)>0&&compare(point,ref.points[i+1])<0);
 return {intervalIndex};
}

function referenceInterval(a,b,ref){
 // A proposed interval may not cross an authored critical point. No numerical
 // sampling is used: containment is an exact rational comparison.
 return ref.points.findIndex((p,i)=>i<ref.points.length-1&&compare(a,p)>=0&&compare(b,ref.points[i+1])<=0);
}

function inspectChoices(raw,length,path,normalizer){
 const empty=[],unknown=[];
 if(!Array.isArray(raw)||raw.length!==length)return {empty:[issue(path,'Complete every table entry.')],unknown,choices:[]};
 const choices=raw.map((v,i)=>{
  if(isEmpty(v)){empty.push(issue(path+'.'+i,'Choose an entry here.'));return null;}
  const normalized=normalizer(v);
  if(normalized===null)unknown.push(issue(path+'.'+i,'This entry is not supported.'));
  return normalized;
 });
 return {empty,unknown,choices};
}

export function validateSignTable(draft,spec){
 if(!validTableDraft(draft,'sign'))return report('sign','unverified',[],'This saved table has an unsupported format. No grade was assigned.');
 const ref=reference(spec,'sign');
 if(!ref)return report('sign','unverified',[],'The reference table needs author review. No grade was assigned.');
 const inspected=inspectPoints(draft,ref,'sign');
 if(inspected.early)return inspected.early;
 const {points,invalid}=inspected;
 const at=inspectChoices(draft.pointSigns,points.length,'pointSigns',sign),between=inspectChoices(draft.intervalSigns,points.length-1,'intervalSigns',sign);
 const empty=[...at.empty,...between.empty],unknown=[...at.unknown,...between.unknown];
 if(empty.length)return report('sign','unfinished',empty);
 if(unknown.length)return report('sign','unverified',unknown);
 if(invalid.length)return report('sign','incorrect',invalid);
 points.forEach((p,i)=>{
  const location=authoredLocation(p,ref);
  const expected=location.pointIndex!==undefined?ref.pointSigns[location.pointIndex]:ref.intervalSigns[location.intervalIndex];
  if(at.choices[i]!==expected)invalid.push(issue('pointSigns.'+i,'The sign at this point does not match the given function and domain.'));
 });
 between.choices.forEach((choice,i)=>{
  const j=referenceInterval(points[i],points[i+1],ref);
  if(j<0||choice!==ref.intervalSigns[j])invalid.push(issue('intervalSigns.'+i,'The sign on this open interval is incorrect.'));
 });
 return invalid.length?report('sign','incorrect',invalid):report('sign','complete');
}

function expressionValue(expression,point){
 if(typeof expression!=='string'||expression.length>500)return null;
 try{
  const result=value(expression,{x:point.expression});
  if([...result.n.keys(),...result.d.keys()].some(k=>k!==ZERO_KEY))return null;
  const n=result.n.get(ZERO_KEY)||0n,d=result.d.get(ZERO_KEY)||0n;
  return d?{state:'valid',n:d<0n?-n:n,d:d<0n?-d:d}:null;
 }catch{return null;}
}

export function validateVariationTable(draft,spec){
 if(!validTableDraft(draft,'variation'))return report('variation','unverified',[],'This saved table has an unsupported format. No grade was assigned.');
 const ref=reference(spec,'variation');
 if(!ref)return report('variation','unverified',[],'This checker supports finite continuous variation tables. The reference needs review.');
 const inspected=inspectPoints(draft,ref,'variation');
 if(inspected.early)return inspected.early;
 const {points,invalid}=inspected;
 if(!Array.isArray(draft.values)||draft.values.length!==points.length)return report('variation','unfinished',[issue('values','Enter a value for every point.')]);
 const values=draft.values.map(rational),empty=[],unknown=[];
 values.forEach((v,i)=>{if(v.state==='empty')empty.push(issue('values.'+i,'Enter the function value.'));else if(v.state!=='valid')unknown.push(issue('values.'+i,'Use a supported exact numeric expression.'));});
 const arrows=inspectChoices(draft.directions,points.length-1,'directions',direction);
 empty.push(...arrows.empty);unknown.push(...arrows.unknown);
 if(empty.length)return report('variation','unfinished',empty);
 if(unknown.length)return report('variation','unverified',unknown);
 if(invalid.length)return report('variation','incorrect',invalid);
 points.forEach((p,i)=>{
  const location=authoredLocation(p,ref);
  const expected=location.pointIndex!==undefined?ref.values[location.pointIndex]:expressionValue(spec.expression,p);
  if(!expected)unknown.push(issue('values.'+i,'The value at this additional point needs manual review.'));
  else if(!same(values[i],expected))invalid.push(issue('values.'+i,'The function value at this point is incorrect.'));
 });
 arrows.choices.forEach((choice,i)=>{
  const j=referenceInterval(points[i],points[i+1],ref);
  if(j<0||choice!==ref.directions[j])invalid.push(issue('directions.'+i,'The variation on this interval is incorrect.'));
 });
 if(unknown.length)return report('variation','unverified',[...invalid,...unknown],'',invalid.length>0);
 if(invalid.length)return report('variation','incorrect',invalid);
 return report('variation','complete');
}
