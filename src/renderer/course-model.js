import { COURSE_ITEMS, COURSE_SKILLS, SKILL_MAP, RECALL_TOPICS } from './course-items.js';
import { assistanceFor, gradePracticeItem, independentEvidence, validLesson as validBridge } from './adaptive-lesson-model.js';
import { gradeRealSet } from './real-set.js';
import { parse } from './math.js';
import { validSketch,hasSketchContent } from './reasoning/sketch-model.mjs';
import { EXAM_SCOPE_POLICY,EXAM_REMEDIATION_LIMIT,EXAM_SCOPE_TOPICS,EXAM_SKILL_IDS,EXAM_DIAGNOSTIC_SKILL_IDS,isExamSkill,isRemediationSkill } from './exam-scope.js';

const ITEMS=Object.values(COURSE_ITEMS), MINUTE=60000, DAY=24*60*MINUTE;
export const COURSE_IDS=Object.freeze(['algebra','sciences-po']);
export const SESSION_LIMIT=6;
const modes=['diagnostic','recommended','skill','review'];
const phases=['question','feedback','selfcheck','done'];
const bridgeTopics={'dist-recall':'negative-distribution','quot-recall':'quotient-formula'};
export function newCourse(){return {version:1,selection:'algebra',history:[],session:null};}
const isTime=n=>Number.isSafeInteger(n)&&n>=0;
const isDraft=s=>typeof s==='string'&&s.length<=12000;
const validCourseDraft=(q,raw)=>isDraft(raw)&&(q?.inputType==='manual-sketch'?validSketch(raw):raw.length<=(q?.inputType==='manual-written'?4000:1000));
const isLevel=n=>[0,1,2,3].includes(n);
function validObservation(o){
  if(!o||!Object.hasOwn(COURSE_ITEMS,o.itemId))return false;
  const q=COURSE_ITEMS[o.itemId];
  if(['manual-expression','manual-written','manual-sketch'].includes(q.inputType)&&o.grading==='automatic')return false;
  const outcomes={automatic:['correct','wrong'],manual:['self-correct','self-practice'],reveal:['revealed'],skip:['skipped']};
  return o.skill===q.skill&&o.activity===q.activity&&o.delayed===!!q.delayed&&o.placement===!!q.placement&&o.fresh===true&&
    Object.hasOwn(outcomes,o.grading)&&outcomes[o.grading].includes(o.outcome)&&isLevel(o.maxSupport)&&
    (o.grading==='automatic'?o.maxSupport<=2:o.grading==='skip'||o.maxSupport===3)&&isTime(o.at)&&validCourseDraft(q,o.raw);
}
export function validSession(s){
  if(!s||s.version!==1||!modes.includes(s.kind)||!(s.skill===null||Object.hasOwn(SKILL_MAP,s.skill)))return false;
  if((s.kind==='skill')!==(s.skill!==null))return false;
  if(!Array.isArray(s.queue)||!s.queue.length||s.queue.length>SESSION_LIMIT||new Set(s.queue).size!==s.queue.length||!s.queue.every(id=>Object.hasOwn(COURSE_ITEMS,id)))return false;
  if(s.policy!==undefined&&(s.policy!==EXAM_SCOPE_POLICY||s.queue.length>EXAM_REMEDIATION_LIMIT||s.queue.some(id=>!isRemediationSkill(COURSE_ITEMS[id].skill))||s.skill!==null&&!isRemediationSkill(s.skill)))return false;
  if(!phases.includes(s.phase)||!Number.isInteger(s.index)||s.index<0||s.index>s.queue.length||(s.phase==='done')!==(s.index===s.queue.length))return false;
  if(![0,1,2].includes(s.visible)||!isLevel(s.maxSupport)||s.visible>s.maxSupport||!isDraft(s.draft)||s.phase!=='done'&&!validCourseDraft(active(s),s.draft))return false;
  if(!Array.isArray(s.observations)||s.observations.length!==s.index+(s.phase==='feedback'?1:0))return false;
  return s.observations.every((o,i)=>validObservation(o)&&o.itemId===s.queue[i]);
}
const pausedSessions=c=>c.paused??[];
const sessionKey=s=>(s.policy??'legacy')+':'+(s.kind==='skill'?'skill:'+s.skill:s.kind);
export function validCourse(c){
  if(!c||c.version!==1||!COURSE_IDS.includes(c.selection)||!Array.isArray(c.history)||c.history.length>ITEMS.length||!c.history.every(validObservation))return false;
  const seen=new Set(c.history.map(o=>o.itemId)),keys=new Set();
  if(seen.size!==c.history.length||!Array.isArray(pausedSessions(c))||pausedSessions(c).length>2*(COURSE_SKILLS.length+3))return false;
  const sessions=[...pausedSessions(c),...(c.session===null?[]:[c.session])];
  for(const session of sessions){
    if(!validSession(session))return false;
    if(pausedSessions(c).includes(session)&&session.phase==='done')return false;
    const key=sessionKey(session);
    if(keys.has(key)||session.queue.some(id=>seen.has(id)))return false;
    keys.add(key);for(const id of session.queue)seen.add(id);
  }
  return true;
}
export function courseObservations(c, bridge=null){
  if(!validCourse(c))return [];
  const previous=validBridge(bridge)?bridge.observations:[];
  return [...previous,...c.history,...pausedSessions(c).flatMap(s=>s.observations),...(c.session?.observations||[])].sort((a,b)=>a.at-b.at);
}
export function archivedObservations(c,bridge=null){
  return courseObservations({...c,session:null},bridge);
}
export function reservedItems(c){
  return new Set([...pausedSessions(c),...(c.session?.phase!=='done'&&c.session?[c.session]:[])].flatMap(s=>s.queue));
}
export function savedSession(c,kind,skill=null){
  const sessions=[...(c.session&&c.session.phase!=='done'?[c.session]:[]),...pausedSessions(c)];
  if(kind==='recommended')return sessions.find(s=>s===c.session)||sessions.find(s=>s.kind==='recommended'||s.kind==='diagnostic')||sessions[0]||null;
  return sessions.find(s=>s.kind===kind&&s.skill===skill)||null;
}
const lastOf=(obs,p)=>obs.filter(p).at(-1);
const assessed=o=>o.grading!=='skip';
const objective=o=>o.grading==='automatic';
const execution=o=>o.activity==='solve';
const diagnostic=o=>o.activity==='diagnostic';
const needsHelp=o=>['wrong','revealed','self-practice'].includes(o.outcome);
const topicOf=o=>COURSE_ITEMS[o.itemId]?.topic||bridgeTopics[o.itemId];
function lastExecution(obs,skill){return lastOf(obs,o=>o.skill===skill&&execution(o)&&assessed(o));}
function lastDiagnostic(obs,skill){return lastOf(obs,o=>o.skill===skill&&diagnostic(o)&&objective(o));}
export function courseSupport(skill,obs){
  // Placement is separate evidence. A successful initial unaided placement
  // permits an unaided fresh execution trial; it is not itself mastery.
  const relevant=obs.filter(o=>o.skill===skill);
  const firstExecution=relevant.findIndex(execution);
  const placementIndex=relevant.findIndex(o=>o.placement&&diagnostic(o)&&independentEvidence(o));
  if(placementIndex>=0&&(firstExecution<0||placementIndex<firstExecution))
    return assistanceFor(skill,relevant.slice(placementIndex+1),0,{manualTrials:true});
  return assistanceFor(skill,relevant,2,{manualTrials:true});
}
export function skillEvidence(skill,obs){
  const ex=lastExecution(obs,skill), d=lastDiagnostic(obs,skill);
  const relevant=obs.filter(o=>o.skill===skill&&assessed(o));
  const topics=RECALL_TOPICS.filter(t=>t.skill===skill);
  const recalls=topics.map(t=>lastOf(relevant,o=>o.activity==='recall'&&topicOf(o)===t.id));
  const recallPassed=recalls.filter(o=>o&&independentEvidence(o)).length;
  const recallCount=recalls.filter(Boolean).length;
  let status='Not yet assessed';
  const recentProblem=lastOf(relevant,o=>(execution(o)||diagnostic(o))&&needsHelp(o));
  const recentSuccess=lastOf(relevant,o=>execution(o)&&independentEvidence(o));
  if(recentProblem&&(!recentSuccess||relevant.indexOf(recentProblem)>relevant.indexOf(recentSuccess))&&
      (!ex||needsHelp(ex)||relevant.indexOf(recentProblem)>=relevant.indexOf(ex)))status='Needs practice';
  else if(ex&&independentEvidence(ex))status=ex.delayed?'Rechecked later':'Independent example passed';
  else if(ex?.outcome==='correct'&&objective(ex))status='Practised with help';
  else if(ex?.grading==='manual')status='Self-checked';
  else if(ex?.grading==='reveal')status='Needs practice';
  else if(d&&independentEvidence(d))status='Diagnostic passed';
  else if(d?.outcome==='wrong')status='Needs practice';
  const recallLabel=!recallCount?'Recall not assessed':recallPassed===topics.length?'Recall passed '+recallPassed+'/'+topics.length:'Recall '+recallPassed+'/'+topics.length+' passed';
  return {skill,status,recall:recallLabel,
    independent:!!relevant.some(o=>execution(o)&&!o.delayed&&independentEvidence(o)),
    retained:!!relevant.some(o=>execution(o)&&o.delayed&&independentEvidence(o)),
    recalled:topics.length>0&&recallPassed===topics.length,
    method:!!relevant.some(o=>o.activity==='method'&&independentEvidence(o)),
    diagnostic:!!relevant.some(o=>diagnostic(o)&&objective(o)),
    needsPractice:status==='Needs practice'||status==='Practised with help'||status==='Self-checked',
    assessed:!!ex||!!d,
  };
}
const usedIds=obs=>new Set(obs.map(o=>o.itemId));
function unused(obs,predicate,reserved=new Set()){const used=usedIds(obs);return ITEMS.filter(q=>!used.has(q.id)&&!reserved.has(q.id)&&predicate(q));}
function eligibleExposure(skill,obs){
  return obs.some(o=>o.skill===skill&&((execution(o)&&assessed(o))||(diagnostic(o)&&independentEvidence(o))));
}
export function reviewEntries(obs,reserved=new Set()){
  const entries=[];
  for(const t of RECALL_TOPICS){
    const q=unused(obs,x=>x.activity==='recall'&&x.topic===t.id)[0];
    if(!q||reserved.has(q.id)||!eligibleExposure(t.skill,obs))continue;
    const records=obs.filter(o=>o.activity==='recall'&&topicOf(o)===t.id), last=records.at(-1);
    let at;
    if(!last){at=obs.find(o=>o.skill===t.skill&&((execution(o)&&assessed(o))||(diagnostic(o)&&independentEvidence(o))))?.at??0;}
    else {
      let streak=0;for(let i=records.length-1;i>=0&&independentEvidence(records[i]);i--)streak++;
      at=last.at+(streak>=2?DAY:streak===1?10*MINUTE:2*MINUTE);
    }
    entries.push({id:q.id,skill:t.skill,type:'recall',at});
  }
  for(const {id:skill} of COURSE_SKILLS){
    const q=unused(obs,x=>x.skill===skill&&x.delayed)[0];
    if(!q||reserved.has(q.id))continue;
    const last=lastExecution(obs,skill);
    if(!last||(!independentEvidence(last)&&!(last.grading==='manual'&&last.outcome==='self-correct')&&!last.delayed))continue;
    const interval=last.delayed?(independentEvidence(last)?DAY:2*MINUTE):10*MINUTE;
    entries.push({id:q.id,skill,type:'mixed',at:last.at+interval});
  }
  return entries.sort((a,b)=>a.at-b.at||(a.type==='recall'?0:1)-(b.type==='recall'?0:1)||a.id.localeCompare(b.id));
}
export function diagnosticQueue(obs,reserved=new Set()){
  return COURSE_SKILLS.flatMap(({id})=>{
    if(lastOf(obs,o=>o.skill===id&&o.placement&&objective(o))||lastOf(obs,o=>o.skill===id&&execution(o)&&independentEvidence(o)))return [];
    const q=unused(obs,x=>x.skill===id&&x.placement,reserved)[0];return q?[q.id]:[];
  });
}
function readyFor(skill,obs){
  return !!lastOf(obs,o=>o.skill===skill&&((execution(o)&&(independentEvidence(o)||o.grading==='manual'&&o.outcome==='self-correct'))||(diagnostic(o)&&o.placement&&independentEvidence(o))))&&
    skillEvidence(skill,obs).status!=='Needs practice';
}
export function planQueue(obs,kind='recommended',skill=null,now=Date.now(),limit=SESSION_LIMIT,reserved=new Set()){
  if(!modes.includes(kind)||(kind==='skill')!==(skill!==null)||skill!==null&&!Object.hasOwn(SKILL_MAP,skill))throw Error('Unknown course activity.');
  limit=Math.max(1,Math.min(SESSION_LIMIT,Number.isInteger(limit)?limit:SESSION_LIMIT));
  if(kind==='diagnostic')return diagnosticQueue(obs,reserved).slice(0,limit);
  if(kind==='recommended'&&!obs.some(o=>assessed(o)&&(execution(o)||diagnostic(o)))&&diagnosticQueue(obs,reserved).length)
    return diagnosticQueue(obs,reserved).slice(0,limit);
  const scope=COURSE_SKILLS.filter(k=>!skill||k.id===skill);
  const due=reviewEntries(obs,reserved).filter(q=>q.at<=now&&(!skill||q.skill===skill));
  if(kind==='review')return due.map(q=>q.id).slice(0,limit);
  const result=[], add=id=>{if(id&&!result.includes(id)&&result.length<limit)result.push(id);};
  const remaining=id=>unused(obs,q=>q.skill===id&&execution(q)&&!q.delayed&&!result.includes(q.id),reserved);
  const ranked=[...scope].sort((a,b)=>a.priority-b.priority);
  // Address observed prerequisite gaps first. Unknown is never labelled failed.
  const repair=scope.filter(k=>skillEvidence(k.id,obs).needsPractice&&remaining(k.id).length);
  if(kind==='recommended')for(const k of repair){
    for(const p of k.prerequisites)if(!skillEvidence(p,obs).assessed)add(unused(obs,q=>q.skill===p&&q.placement,reserved)[0]?.id);
  }
  for(const k of repair)add(remaining(k.id)[0]?.id);
  for(const q of due)add(q.id);
  const accessible=ranked.filter(k=>skill||k.prerequisites.every(p=>readyFor(p,obs)));
  let candidates=accessible.filter(k=>remaining(k.id).length&&(kind==='skill'||!lastExecution(obs,k.id)||!independentEvidence(lastExecution(obs,k.id))));
  // A direct skill selection is never blocked by prerequisite completion.
  if(!candidates.length&&kind!=='skill'&&result.length===0)
    candidates=ranked.filter(k=>remaining(k.id).length&&!lastExecution(obs,k.id)).slice(-1);
  const preferred=[...repair,...candidates.filter(k=>!repair.some(r=>r.id===k.id))];
  for(const k of preferred)add(remaining(k.id)[0]?.id);
  // Method-choice observations are distinct from practice and don't expose a formula.
  if((!skill||skill==='D.quot')&&eligibleExposure('D.quot',obs)&&!lastOf(obs,o=>o.skill==='D.quot'&&o.activity==='method'&&independentEvidence(o)))
    add(unused(obs,q=>q.activity==='method',reserved)[0]?.id);
  // Reuse comparable, unseen variants to permit automatic 2→1→0 fading.
  for(let round=0;round<limit&&result.length<limit;round++){
    const before=result.length;
    for(const k of preferred)add(remaining(k.id)[0]?.id);
    if(result.length===before)break;
  }
  return result;
}
export function courseSummary(c,bridge=null,now=Date.now()){
  const obs=courseObservations(c,bridge),reserved=reservedItems(c), skills=COURSE_SKILLS.map(k=>skillEvidence(k.id,obs)), entries=reviewEntries(obs,reserved);
  const active=!!c.session&&c.session.phase!=='done';
  return {skills,active,diagnostic:diagnosticQueue(obs,reserved).length,
    due:entries.filter(e=>e.at<=now).length,nextDue:entries.find(e=>e.at>now)?.at??null,
    unassessed:skills.filter(s=>!s.assessed).length,repair:skills.filter(s=>s.needsPractice).length,
    recall:skills.filter(s=>s.recalled).length,independent:skills.filter(s=>s.independent).length,retained:skills.filter(s=>s.retained).length,
    method:skills.filter(s=>s.method).length,
    paused:pausedSessions(c).length,hasPractice:!!savedSession(c,'recommended')||planQueue(obs,'recommended',null,now,SESSION_LIMIT,reserved).length>0};
}
function active(s){return COURSE_ITEMS[s.queue[s.index]];}
function initialSupport(s,prior){const q=active(s);return q?.activity==='solve'&&q.rule&&!q.delayed?courseSupport(q.skill,[...prior,...s.observations].sort((a,b)=>a.at-b.at)):0;}
export function selectCourse(c,selection){
  if(!validCourse(c)||!COURSE_IDS.includes(selection))throw Error('Invalid course selection.');
  return {...c,selection};
}
export function beginCourse(c,kind,skill,bridge=null,now=Date.now()){
  if(!validCourse(c))throw Error('Course progress is incompatible.');
  if(c.session&&c.session.phase!=='done')throw Error('Resume or end your current session first.');
  const history=[...c.history,...(c.session?.observations||[])];
  const archived={...c,history,session:null};
  const prior=archivedObservations(archived,bridge), queue=planQueue(prior,kind,skill,now,SESSION_LIMIT,reservedItems(archived));
  if(!queue.length)return null;
  const actualKind=kind==='recommended'&&queue.every(id=>COURSE_ITEMS[id].placement)?'diagnostic':kind;
  const session={version:1,kind:actualKind,skill,queue,index:0,phase:'question',visible:0,maxSupport:0,draft:'',observations:[]};
  session.visible=session.maxSupport=initialSupport(session,prior);
  const result={...archived,session};
  if(!validCourse(result))throw Error('Invalid course session.');
  return result;
}
// Navigation never turns an unfinished question into a skip. Park the exact
// queue, draft, visible help, phase and observations; reserve its item IDs.
export function openCourse(c,kind,skill=null,bridge=null,now=Date.now()){
  if(!validCourse(c))throw Error('Course progress is incompatible.');
  if(!modes.includes(kind)||(kind==='skill')!==(skill!==null)||skill!==null&&!Object.hasOwn(SKILL_MAP,skill))throw Error('Unknown course activity.');
  const target=savedSession(c,kind,skill);
  if(target&&target===c.session)return c;
  const paused=pausedSessions(c).filter(s=>s!==target);
  let history=c.history;
  if(c.session?.phase==='done')history=[...history,...c.session.observations];
  else if(c.session)paused.push(c.session);
  const base={...c,history,session:target??null,paused};
  if(!validCourse(base))throw Error('Incompatible saved practice.');
  return target?base:beginCourse(base,kind,skill,bridge,now);
}
function requireAnswer(raw){if(!isDraft(raw))throw Error('Shorten the answer before continuing.');}
function observe(s,raw,outcome,grading,now){
  requireAnswer(raw);
  if(!isTime(now)||!active(s))throw Error('Invalid attempt.');
  const q=active(s), maxSupport=grading==='automatic'||grading==='skip'?s.maxSupport:3;
  const o={itemId:q.id,skill:q.skill,activity:q.activity,at:now,outcome,grading,raw,maxSupport,fresh:true,delayed:!!q.delayed,placement:!!q.placement};
  const next={...s,phase:'feedback',draft:raw,maxSupport,visible:0,observations:[...s.observations,o]};
  if(!validSession(next))throw Error('Invalid observation.');
  return next;
}
function hasVar(n){return n.k==='var'||!!(n.a&&hasVar(n.a))||!!(n.b&&hasVar(n.b));}
export function gradeCourseItem(q,raw){
  if(typeof raw!=='string'||!raw.trim())return {valid:false,error:'Enter an answer before checking.'};
  if(raw.length>(q.inputType==='manual-sketch'?12000:q.inputType==='manual-written'?4000:1000))return {valid:false,error:'Shorten the answer before checking.'};
  if(q.inputType==='manual-sketch'&&(!validSketch(raw)||!hasSketchContent(raw)))return {valid:false,error:'Draw your answer on the axes before checking.'};
  if(q.inputType==='real-set')return gradeRealSet(raw,q.answer);
  if(['manual-expression','manual-written','manual-sketch'].includes(q.inputType))return {valid:true,manual:true};
  if(q.inputType==='number'){
    try{if(hasVar(parse(raw)))return {valid:false,error:'Enter a numerical value, not an expression containing variables.'};}
    catch(error){return {valid:false,error:error.message+' You can also use Self-check.'};}
  }
  return gradePracticeItem(q,raw);
}
export function submitCourse(s,raw,now=Date.now()){
  if(!validSession(s)||s.phase!=='question')return {valid:false,error:'This attempt has already ended.'};
  const r=gradeCourseItem(active(s),raw);
  if(!r.valid)return r;
  if(r.manual)return {...r,state:openCourseSelfCheck(s,raw)};
  return {...r,state:observe(s,raw,r.correct?'correct':'wrong','automatic',now)};
}
export function revealCourse(s,raw='',now=Date.now()){
  if(!validSession(s)||s.phase!=='question')throw Error('This attempt has already ended.');
  return observe(s,raw,'revealed','reveal',now);
}
export function skipCourse(s,raw='',now=Date.now()){
  if(!validSession(s)||s.phase!=='question')throw Error('This attempt has already ended.');
  return observe(s,raw,'skipped','skip',now);
}
export function openCourseSelfCheck(s,raw){
  requireAnswer(raw);
  if(!validSession(s)||s.phase!=='question'||!raw.trim()||active(s).inputType==='manual-sketch'&&(!validSketch(raw)||!hasSketchContent(raw)))throw Error('Enter your answer before self-checking.');
  return {...s,phase:'selfcheck',draft:raw,visible:0,maxSupport:3};
}
export function finishCourseSelfCheck(s,matches,now=Date.now()){
  if(!validSession(s)||s.phase!=='selfcheck'||typeof matches!=='boolean')throw Error('Self-check unavailable.');
  return observe(s,s.draft,matches?'self-correct':'self-practice','manual',now);
}
export function advanceCourse(s,prior=[]){
  if(!validSession(s)||s.phase!=='feedback')throw Error('Finish this attempt before continuing.');
  const index=s.index+1,last=s.observations.at(-1);
  // One fresh independently solved target is enough for this short repair.
  // Unseen remaining variants are released, never recorded as skips or success.
  const complete=s.policy===EXAM_SCOPE_POLICY&&last&&execution(last)&&independentEvidence(last)&&s.queue.every(id=>COURSE_ITEMS[id].skill===last.skill);
  const queue=complete?s.queue.slice(0,index):s.queue;
  const next={...s,queue,index,visible:0,maxSupport:0,draft:'',phase:index===queue.length?'done':'question'};
  if(next.phase==='question')next.visible=next.maxSupport=initialSupport(next,prior);
  if(!validSession(next))throw Error('Invalid continuation.');
  return next;
}
export function endCourse(c,now=Date.now()){
  if(!validCourse(c)||!c.session)return c;
  const s=c.session;
  // Ending a displayed but unfinished question records exposure, not a failure.
  const observed=['question','selfcheck'].includes(s.phase)?observe(s,s.draft,'skipped','skip',now).observations:s.observations;
  const next={...c,history:[...c.history,...observed],session:null};
  if(!validCourse(next))throw Error('Invalid course archive.');
  return next;
}
export function saveCourseSession(c,s){
  if(!validCourse(c)||!validSession(s)||!c.session)throw Error('Incompatible course session.');
  const current=c.session,last=s.observations.at(-1);
  const finishedRepair=current.policy===EXAM_SCOPE_POLICY&&s.policy===current.policy&&current.phase==='feedback'&&s.phase==='done'&&s.index===current.index+1&&s.queue.length===s.index&&s.queue.length<current.queue.length&&s.queue.every((id,i)=>id===current.queue[i])&&JSON.stringify(s.observations)===JSON.stringify(current.observations)&&last&&execution(last)&&independentEvidence(last)&&current.queue.every(id=>COURSE_ITEMS[id].skill===last.skill);
  if(current.queue.join('|')!==s.queue.join('|')&&!finishedRepair)throw Error('Incompatible course session.');
  const next={...c,session:s};if(!validCourse(next))throw Error('Invalid course progress.');return next;
}


// The exam-focused UI uses these entry points. Legacy APIs above remain readable
// for earlier saved sessions and the separate original algebra application.
const examObservations=obs=>obs.filter(o=>isRemediationSkill(o.skill));
function examDiagnosticQueue(obs,reserved=new Set()){
  const pending=new Set(diagnosticQueue(obs,reserved));
  return EXAM_DIAGNOSTIC_SKILL_IDS.flatMap(skill=>{
    const q=ITEMS.find(q=>q.skill===skill&&pending.has(q.id));return q?[q.id]:[];
  });
}
export function savedExamSession(c,kind,skill=null){
  const sessions=[...(c.session&&c.session.phase!=='done'?[c.session]:[]),...pausedSessions(c)].filter(s=>s.policy===EXAM_SCOPE_POLICY);
  if(kind==='recommended')return sessions.find(s=>s===c.session)||sessions.find(s=>s.kind==='recommended'||s.kind==='diagnostic')||sessions[0]||null;
  return sessions.find(s=>s.kind===kind&&s.skill===skill)||null;
}
export function planExamQueue(obs,kind='recommended',skill=null,now=Date.now(),reserved=new Set()){
  if(!modes.includes(kind)||(kind==='skill')!==(skill!==null)||skill!==null&&!isRemediationSkill(skill))throw Error('This skill is outside the Sciences Po preparation scope.');
  const relevant=examObservations(obs);
  if(kind==='diagnostic')return examDiagnosticQueue(relevant,reserved).slice(0,EXAM_REMEDIATION_LIMIT);
  const due=reviewEntries(relevant,reserved).filter(q=>isRemediationSkill(q.skill)&&q.at<=now&&(!skill||q.skill===skill));
  if(kind==='review')return due.map(q=>q.id).slice(0,EXAM_REMEDIATION_LIMIT);
  const freshFor=id=>unused(relevant,q=>q.skill===id&&execution(q)&&!q.delayed,reserved).slice(0,EXAM_REMEDIATION_LIMIT).map(q=>q.id);
  if(kind==='skill')return freshFor(skill).length?freshFor(skill):due.map(q=>q.id).slice(0,EXAM_REMEDIATION_LIMIT);
  // Repair only an observed difficulty. Unknown prerequisites are not failures,
  // and a correct whole answer does not create an obligatory drill sequence.
  const needs=COURSE_SKILLS.filter(k=>isRemediationSkill(k.id)&&skillEvidence(k.id,relevant).needsPractice&&freshFor(k.id).length)
    .sort((a,b)=>(lastOf(relevant,o=>o.skill===b.id&&assessed(o))?.at??0)-(lastOf(relevant,o=>o.skill===a.id&&assessed(o))?.at??0));
  const target=needs[0];
  if(target){
    const prerequisite=target.prerequisites.find(id=>isRemediationSkill(id)&&skillEvidence(id,relevant).needsPractice&&freshFor(id).length);
    return freshFor(prerequisite??target.id);
  }
  return due.map(q=>q.id).slice(0,EXAM_REMEDIATION_LIMIT);
}
export function examCourseSummary(c,bridge=null,now=Date.now()){
  const obs=examObservations(courseObservations(c,bridge)),reserved=reservedItems(c);
  const skills=EXAM_SKILL_IDS.map(skill=>skillEvidence(skill,obs));
  const entries=reviewEntries(obs,reserved).filter(e=>isRemediationSkill(e.skill));
  const saved=savedExamSession(c,'recommended');
  return {skills,total:skills.length,topics:EXAM_SCOPE_TOPICS.map(topic=>({id:topic.id,title:topic.title,skills:skills.filter(s=>topic.skills.includes(s.skill))})),
    active:!!c.session&&c.session.phase!=='done'&&c.session.policy===EXAM_SCOPE_POLICY,
    paused:pausedSessions(c).filter(s=>s.policy===EXAM_SCOPE_POLICY).length,
    diagnostic:examDiagnosticQueue(obs,reserved).length,
    due:entries.filter(e=>e.at<=now).length,nextDue:entries.find(e=>e.at>now)?.at??null,
    unassessed:skills.filter(s=>!s.assessed).length,repair:skills.filter(s=>s.needsPractice).length,
    recall:skills.filter(s=>s.recalled).length,independent:skills.filter(s=>s.independent).length,
    retained:skills.filter(s=>s.retained).length,method:skills.filter(s=>s.method).length,
    hasPractice:!!saved||planExamQueue(obs,'recommended',null,now,reserved).length>0};
}
export function openExamCourse(c,kind,skill=null,bridge=null,now=Date.now()){
  if(!validCourse(c))throw Error('Course progress is incompatible.');
  if(!modes.includes(kind)||(kind==='skill')!==(skill!==null)||skill!==null&&!isRemediationSkill(skill))throw Error('This skill is outside the Sciences Po preparation scope.');
  const target=savedExamSession(c,kind,skill);
  if(target===c.session&&target)return c;
  const paused=pausedSessions(c).filter(s=>s!==target);
  let history=c.history;
  if(c.session?.phase==='done')history=[...history,...c.session.observations];
  else if(c.session)paused.push(c.session);
  const base={...c,history,session:target??null,paused};
  if(!validCourse(base))throw Error('Incompatible saved practice.');
  if(target)return base;
  const prior=archivedObservations(base,bridge),queue=planExamQueue(prior,kind,skill,now,reservedItems(base));
  if(!queue.length)return null;
  const session={version:1,policy:EXAM_SCOPE_POLICY,kind,skill,queue,index:0,phase:'question',visible:0,maxSupport:0,draft:'',observations:[]};
  session.visible=session.maxSupport=initialSupport(session,prior);
  const result={...base,session};
  if(!validCourse(result))throw Error('Invalid exam-focused practice session.');
  return result;
}
